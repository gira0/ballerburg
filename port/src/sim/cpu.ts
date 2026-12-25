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
  BALLISTAS, NO_TARGET, assignTargets, chooseOpponent, compassTo, indexOf, isCellRef, isTarget, ownerOf, walkTargets,
  type Rival, type TargetCastle, type TargetMemory, type TargetRules, type TargetWorld,
} from '../cpuTargets.js';
import { applyIncome } from '../income.js';
import { castPlanned, magicRules, magicianView } from './cpuMagic.js';
import { castleBox, type CastleRules } from './cpuState.js';
import { POT, countsAsBuilding, countsAsWeapon, giveOrder, orderRepair, pending } from './orders.js';
import {
  TYPE_FARM, TYPE_PALACE, WEAPON_STATE, recordCentre, count, muzzle, weaponCentre, type Sim, type SimCastle, type SimWeapon,
} from './state.js';
import { strengthSeen } from './strength.js';
import { ELEVATION_RANGE, of } from './tables.js';
import { windSeen } from './wind.js';
import { flightTarget, type Flight } from './zeppelin.js';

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
  private readonly magician: ReturnType<typeof magicianView>;

  constructor(private readonly sim: Sim, private readonly owner: number) {
    const castle = sim.castles[owner]!;
    const { col, row, type }: CastleStart = castle.start;
    this.castle = castle;
    this.magician = magicianView(sim, owner);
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
  get spells(): number { return this.magician.spells; }
  get spell(): number { return this.magician.spell; }
  set spell(id: number) { this.magician.spell = id; }
  get learnTime(): number { return this.magician.learnTime; }
  set learnTime(seconds: number) { this.magician.learnTime = seconds; }
  get charge(): number { return this.magician.charge; }
  set charge(seconds: number) { this.magician.charge = seconds; }
  get spellsRunning(): number { return this.magician.spellsRunning; }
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
  get oldWeapons(): SimCastle['oldWeapons'] { return this.castle.oldWeapons; }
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
  night: sim.day.night,
  // Its magician lets it rain when the castle burns (P8.3rf).
  fires: sim.fires.map(({ x, z }) => [x, z]),
  weaponsDecide: sim.inputs.rules.action,
  rand: () => sim.rng.next(),
  centre: (owner, index) => {
    const castle = sim.castles[owner];
    return castle && recordCentre(castle, index);
  },
});
const rulesOf = (sim: Sim, castle: SimCastle, owner: number): CastleRules & TargetRules => ({
  ...castle.rules, ...magicRules(sim, owner), action: sim.inputs.rules.action,
});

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

/** The castles as 0x41f780 sees them. */
export const rivalsOf = (sim: Sim): Rival[] => sim.castles.map((castle, owner) => ({
  strength: strengthSeen(sim, owner), team: castle.team, defeated: castle.lost,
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
      castPlanned(sim, owner, order);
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

/** World point a weapon aims at. It goes on shooting at the place of a cell that fell, until the next assignment. */
export function targetPoint(sim: Sim, w: SimWeapon): [number, number] | undefined {
  if (!isTarget(w.target) || !isCellRef(w.target)) return undefined;
  const castle = sim.castles[ownerOf(w.target)];
  return castle && recordCentre(castle, indexOf(w.target));
}

/** Night and fog each make a computer castle aim worse (0x422960). */
function aimErrorOf(sim: Sim, castle: SimCastle): ErrorDraw {
  return drawError(aimError(castle.level, Number(sim.day.night) + Number(sim.magic.weather.fogCount > 0)), () => sim.rng.next());
}

function aimComputer(sim: Sim, castle: SimCastle, w: SimWeapon, target: readonly [number, number]): void {
  const owner = ownerOf(w.target);
  const same = w.target === w.lastTarget;
  const sameCastle = ownerOf(w.lastTarget) === owner;
  const error = aimErrorOf(sim, castle);
  if (same && w.track.power !== 0 && (w.aimedAt?.[0] !== target[0] || w.aimedAt[1] !== target[1])) {
    // The cell has fallen or its number belongs to another one now. The weapon keeps its aim and may get a new target.
    w.lastTarget |= NO_TARGET;
    return;
  }
  // The game keeps no place of the last shot: it looks the last target up again.
  w.track.target = same || !sameCastle ? target : recordCentre(sim.castles[owner]!, indexOf(w.lastTarget));
  const { fog } = sim.magic.weather;
  const shot = aimShot(w.track, {
    from: weaponCentre(castle, w),
    target,
    rise: sim.castles[owner]!.ground - castle.ground,
    range: rangeOf(sim, w.type),
    // Night and fog each make the aim worse, and in fog the wind does not count (0x422a75, 0x422d04).
    error,
    wind: windSeen(sim),
    fog,
    mode: castle.start.type,
    sameCastle,
  });
  w.power = shot.power;
  w.wantHeading = shot.step;
}

/** The zeppelin that a ballista aims at, unless it has fallen since the last assignment. */
const flightAt = (sim: Sim, ref: number): Flight | undefined =>
  (isTarget(ref) ? sim.castles[ownerOf(ref)]?.weapons[indexOf(ref)]?.flight : undefined);

/** Exported for the test against the original. */
export function aimAtFlight(sim: Sim, castle: SimCastle, w: SimWeapon, flight: Flight): void {
  const error = aimErrorOf(sim, castle);
  const [x, z] = weaponCentre(castle, w);
  const shot = aimBallista({
    from: [x, muzzle(castle, w)[1], z], target: flightTarget(sim.inputs.terrain, flight), drift: rangeOf(sim, w.type).drift, limits: of(ELEVATION_RANGE, w.type), error,
    wind: windSeen(sim), mode: castle.start.type,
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
  const rules = rulesOf(sim, castle, owner);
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
