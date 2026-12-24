// The computer castles of a match (P8.3qa; notes/P8.3qa-cpu-in-match.md): when each decision is due (0x415449..0x415677),
// and what it changes. The decisions themselves are in cpuPlanner.ts and cpuTargets.ts and know nothing of a match; they
// see its castles through CastleView. Orders go the same way as a person's (orders.ts), but are paid from the pots.

import type { CastleStart } from '../castles.js';
import { aimBallista, aimError, aimShot, drawError, rangeEntry, type ErrorDraw } from '../cpuAim.js';
import {
  dueSteps, incomeGates, planTurn, repairCastle, upkeep, type CpuOrder,
} from '../cpuPlanner.js';
import type { CpuCastle } from '../cpuPlannerState.js';
import {
  NO_TARGET, assignTargets, chooseOpponent, compassTo, indexOf, isCellRef, isTarget, ownerOf, walkTargets,
  type Rival, type TargetCastle, type TargetMemory, type TargetRules, type TargetWorld,
} from '../cpuTargets.js';
import { fullDurability } from '../damage.js';
import { buildingCost } from '../economy.js';
import { applyIncome } from '../income.js';
import { CALM, isqrt } from '../shotPhysics.js';
import { fogAim } from '../spells.js';
import { castleBox, type CastleRules } from './cpuState.js';
import { POT, countsAsBuilding, countsAsWeapon, giveOrder, orderRepair, pending } from './orders.js';
import {
  TYPE_FARM, TYPE_PALACE, WEAPON_STATE, cellCentre, count, muzzle, weaponCentre, type Sim, type SimCastle, type SimWeapon,
} from './state.js';
import { ELEVATION_RANGE, WEAPON_COST, of } from './tables.js';
import { windAt } from './wind.js';
import { flightAhead, flightHeight, type Flight } from './zeppelin.js';

/** A computer castle fires every 16 ticks, once it has three farms (0x415449). */
const FIRE_MASK = 15;
const FARMS_TO_FIRE = 3;

/** A castle of the match as the decisions see it. What they change goes straight into the match. */
class CastleView implements TargetCastle {
  readonly castle: SimCastle;
  readonly level: number;
  readonly personality: number;
  readonly researchKind: number;
  readonly pots: CpuCastle['pots'];
  readonly palaceCell: number;
  readonly rotation: number;
  readonly origin: readonly [number, number];
  readonly box: CpuCastle['box'];
  // The magician of a computer castle is P8.3rb. The rules allow no spells yet, so nothing reads or writes these.
  spells = 0;
  spell = 0;
  learnTime = 0;
  charge = 0;
  readonly spellsRunning = 0;

  constructor(private readonly sim: Sim, private readonly owner: number) {
    const castle = sim.castles[owner]!;
    const { col, row, type }: CastleStart = castle.start;
    this.castle = castle;
    this.level = castle.level;
    this.personality = castle.kind;
    this.researchKind = castle.rules.bigWeapon;
    this.pots = potsOf(castle);
    this.palaceCell = castle.cells.findIndex((cell) => cell?.type === TYPE_PALACE);
    this.rotation = type;
    this.origin = [col, row];
    this.box = castleBox(castle.start);
  }

  get cash(): number { return this.castle.wealth.gold; }
  set cash(gold: number) { this.castle.wealth.gold = gold; }
  get orderedBuildings(): number { return pending(this.sim, this.owner, countsAsBuilding); }
  get orderedWeapons(): number { return pending(this.sim, this.owner, countsAsWeapon); }
  get weaponCap(): number { return this.castle.weaponCap; }
  get population(): number { return this.castle.wealth.people; }
  get taxRate(): number { return this.castle.tax; }
  set taxRate(percent: number) { this.castle.tax = percent; }
  get alarm(): number { return this.castle.cpu.alarm; }
  set alarm(level: number) { this.castle.cpu.alarm = level; }
  get researched(): number { return this.castle.research; }
  get researching(): number { return this.castle.researching; }
  get economyStage(): number { return this.castle.cpu.economyStage; }
  set economyStage(stage: number) { this.castle.cpu.economyStage = stage; }
  get enemies(): number { return this.castle.cpu.enemies; }
  set enemies(mask: number) { this.castle.cpu.enemies = mask; }
  get opponent(): number { return this.castle.cpu.opponent; }
  set opponent(owner: number) { this.castle.cpu.opponent = owner; }
  get directions(): number { return this.castle.cpu.directions; }
  get marks(): Uint8Array { return this.castle.cpu.marks; }
  get targets(): TargetMemory { return this.castle.cpu.targets; }
  get weapons(): readonly (SimWeapon | undefined)[] { return this.castle.weapons; }
  get weaponOrder(): readonly number[] { return this.castle.weaponOrder; }
}

/** The four pots by name; `wealth.pots` has them in the order of the income split. */
function potsOf({ wealth: { pots } }: SimCastle): CpuCastle['pots'] {
  return {
    get weapons() { return pots[POT.weapons]; },
    set weapons(gold) { pots[POT.weapons] = gold; },
    get walls() { return pots[POT.walls]; },
    set walls(gold) { pots[POT.walls] = gold; },
    get research() { return pots[POT.research]; },
    set research(gold) { pots[POT.research] = gold; },
    get economy() { return pots[POT.economy]; },
    set economy(gold) { pots[POT.economy] = gold; },
  };
}

const viewOf = (sim: Sim): TargetWorld => ({
  castles: sim.castles.map((_, owner) => new CastleView(sim, owner)),
  tick: sim.clock,
  // Night is not part of the match yet (P8.3qc), and the computer does not see the fires.
  night: false,
  fires: [],
  weaponsDecide: sim.inputs.rules.action,
  rand: () => sim.rng.next(),
  centre: (owner, index) => {
    const cell = sim.castles[owner]?.cells[index];
    return cell && cellCentre(cell);
  },
});
const rulesOf = (sim: Sim, castle: SimCastle): CastleRules & TargetRules => ({ ...castle.rules, action: sim.inputs.rules.action });

// ---- gold ----

/** Splits the gold a computer castle has not assigned into its pots (0x418fc0). */
export function shareIncome(sim: Sim, owner: number): void {
  const castle = sim.castles[owner]!;
  const { wealth } = castle;
  const gates = incomeGates(new CastleView(sim, owner), castle.rules);
  const next = applyIncome({ base: wealth.unassigned, cash: wealth.gold, pots: wealth.pots }, castle.kind, gates);
  wealth.unassigned = next.base;
  wealth.gold = next.cash;
  // The views keep this array, so it is changed in place.
  for (const [i, gold] of next.pots.entries()) wealth.pots[i as 0 | 1 | 2 | 3] = gold;
}

/**
 * How strong a castle looks to the others, after 0x417770: the state of its buildings, weapons, gold and people. The game
 * adds a little for research, damage and hits of the past, which the match does not count. It only matters with three or
 * more castles.
 */
function strengthOf(castle: SimCastle): number {
  const buildings = castle.cells.reduce((sum, cell) => sum + (cell === undefined ? 0
    : Math.trunc(((buildingCost(cell.type) ?? 0) * cell.durability) / fullDurability(cell.type))), 0);
  const weapons = castle.weapons.reduce((sum, w) => sum + (w === undefined ? 0 : of(WEAPON_COST, w.type)), 0);
  const { gold, people } = castle.wealth;
  return isqrt(Math.max(0, gold)) + Math.trunc(buildings / 100) + Math.trunc(weapons / 100) + people;
}

const rivalsOf = (sim: Sim): Rival[] => sim.castles.map((castle) => ({
  strength: strengthOf(castle), team: castle.team, defeated: castle.lost,
}));

// ---- orders ----

function carryOut(sim: Sim, owner: number, order: CpuOrder | undefined): void {
  switch (order?.kind) {
    case 'place':
      giveOrder(sim, owner, { k: 'build', type: order.type, b: order.b, c: order.c, turn: order.facing });
      break;
    case 'research':
      giveOrder(sim, owner, { k: 'research', id: order.id });
      break;
    case 'spell':
      // Refused until the match knows this order (P8.3rb).
      giveOrder(sim, owner, { k: 'cast', spell: order.id, target: order.target });
      break;
    case 'repair':
      // The planner has taken the gold already.
      orderRepair(sim, owner, order.cell, order.points);
      break;
  }
}

// ---- shooting ----

export function rangeOf(sim: Sim, type: number) {
  let entry = sim.ranges.get(type);
  if (entry === undefined) sim.ranges.set(type, (entry = rangeEntry(sim.inputs.shots, type, sim.inputs.gravity)));
  return entry;
}

/** World point a weapon aims at. A cell that fell since the last assignment is none; the game shoots at its old place. */
export function targetPoint(sim: Sim, w: SimWeapon): [number, number] | undefined {
  if (!isTarget(w.target) || !isCellRef(w.target)) return undefined;
  const cell = sim.castles[ownerOf(w.target)]?.cells[indexOf(w.target)];
  return cell && cellCentre(cell);
}

/** Fog makes a computer castle aim worse, and it does not look at the wind then (0x422960). */
function aimErrorOf(sim: Sim, castle: SimCastle): ErrorDraw {
  return drawError(aimError(castle.level, sim.magic.weather.fogCount > 0 ? 1 : 0), () => sim.rng.next());
}

function aimComputer(sim: Sim, castle: SimCastle, w: SimWeapon, target: readonly [number, number]): void {
  const owner = ownerOf(w.target);
  const last = w.track.target;
  if (w.target === w.lastTarget && last !== undefined && (last[0] !== target[0] || last[1] !== target[1])) {
    // Another building has the number of the old target now, so the weapon may get a new one.
    w.lastTarget |= NO_TARGET;
  }
  const sight = fogAim(sim.magic.weather, castle.level);
  const shot = aimShot(w.track, {
    from: weaponCentre(castle, w),
    target,
    rise: sim.castles[owner]!.ground - castle.ground,
    range: rangeOf(sim, w.type),
    error: aimErrorOf(sim, castle),
    wind: sight.seesWind ? windAt(sim, sim.clock) : CALM,
    mode: castle.start.type,
    sameCastle: ownerOf(w.lastTarget) === owner,
  });
  w.power = shot.power;
  w.wantHeading = shot.step;
}

const BALLISTAS: readonly number[] = [0x2b, 0x2c];
/** How far ahead of a zeppelin a ballista aims, in ticks. */
const LEAD = 16;

/** The zeppelin that a ballista aims at, unless it has fallen since the last assignment. */
const flightAt = (sim: Sim, ref: number): Flight | undefined =>
  (isTarget(ref) ? sim.castles[ownerOf(ref)]?.weapons[indexOf(ref)]?.flight : undefined);

/** Exported for the test against the original. */
export function aimAtFlight(sim: Sim, castle: SimCastle, w: SimWeapon, flight: Flight): void {
  const { pos, prev } = flight;
  const sight = fogAim(sim.magic.weather, castle.level);
  const error = aimErrorOf(sim, castle);
  let target = pos;
  if (pos[0] !== prev[0] || pos[2] !== prev[2]) {
    const [x, z] = flightAhead(flight, LEAD);
    target = [x, flightHeight(sim.inputs.terrain, x, z), z];
  }
  const [x, z] = weaponCentre(castle, w);
  const shot = aimBallista({
    from: [x, muzzle(castle, w)[1], z], target, drift: rangeOf(sim, w.type).drift, limits: of(ELEVATION_RANGE, w.type), error,
    wind: sight.seesWind ? windAt(sim, sim.clock) : CALM, mode: castle.start.type,
  });
  w.power = shot.power;
  w.wantHeading = shot.step;
  w.wantElevation = shot.elevation;
}

/**
 * All loaded weapons with a target aim anew and try to fire (0x41553d..0x415629). The aim has a new random error each time,
 * and a weapon fires only when it already points there: a weak computer castle therefore also fires less often. A ballista
 * follows its zeppelin while it reloads. A zeppelin loads its bomb at home and drops it over its target.
 */
function fireComputer(sim: Sim, owner: number): void {
  const castle = sim.castles[owner]!;
  if (count(castle, TYPE_FARM, true) < FARMS_TO_FIRE) return;
  for (const slot of [...castle.weaponOrder]) {
    const w = castle.weapons[slot]!;
    if (BALLISTAS.includes(w.type)) {
      const flight = flightAt(sim, w.target);
      if (flight === undefined) continue;
      aimAtFlight(sim, castle, w, flight);
      if (w.state === WEAPON_STATE.ready) giveOrder(sim, owner, { k: 'fire', slot });
      continue;
    }
    if (w.state !== WEAPON_STATE.ready) continue;
    if (w.flight) {
      // The game looks for a target in this word of every weapon. In a zeppelin it is a height, so one in 256 has none.
      if (isTarget(w.target)) giveOrder(sim, owner, { k: 'fire', slot });
      continue;
    }
    const target = targetPoint(sim, w);
    if (target === undefined) continue;
    aimComputer(sim, castle, w, target);
    giveOrder(sim, owner, { k: 'fire', slot });
  }
}

// ---- the clock ----

/** What a computer castle does in one tick. */
export function tickComputer(sim: Sim, owner: number): void {
  const castle = sim.castles[owner]!;
  const { action } = sim.inputs.rules;
  const w = viewOf(sim);
  const rules = rulesOf(sim, castle);
  const due = dueSteps(sim.clock, castle.side, castle.level);
  walkTargets(w, owner, rules);
  if (due.plan) {
    assignTargets(w, owner, rules);
    if (!action) carryOut(sim, owner, planTurn(w, owner, rules));
    upkeep(w, owner);
  }
  if ((sim.clock & FIRE_MASK) === 0) fireComputer(sim, owner);
  if (due.repair) {
    if (!action) carryOut(sim, owner, repairCastle(w, owner, rules));
    chooseOpponent(w, owner, rules, rivalsOf(sim));
    shareIncome(sim, owner);
  }
}

/** Tells every castle which way leads away from the others (0x480c7e). */
export function setDirections(castles: readonly SimCastle[]): void {
  const boxes = castles.map((castle) => castleBox(castle.start));
  for (const [p, castle] of castles.entries()) {
    castle.cpu.directions = boxes.reduce((word, box, q) => (q === p ? word : word | (compassTo(boxes[p]!, box) << (4 * q))), 0);
  }
}
