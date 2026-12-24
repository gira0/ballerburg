// One tick of a real-time match (P8.3p; notes/P8.3p-real-time-match-core.md): the action pump 0x4079a0 with its
// handlers, then the frame pass 0x414010 (reload and turning, income, round check, computer castles), then the clock.
// The page calls tickSim about 15.3 times a second. Same seed and same orders give the same state (hash.ts).
//
// Not the game's yet: there is no growth of the people, and a computer castle only fires: it aims at the palace and
// neither builds, repairs nor researches.

import { worldToCell } from '../aim.js';
import { FLAG_HIT, FLAG_HIT_BIT, FLAG_OUT_OF_WORLD, collide, type ShotRecord } from '../collision.js';
import { Lcg } from '../computerOpponent.js';
import { buildTicks, orderConstruction, stepConstruction } from '../construction.js';
import { aimError, aimShot, drawError, impactCorrection, rangeEntry, rememberShot } from '../cpuAim.js';
import { areaDamageForType, fullDurability } from '../damage.js';
import { applyIncome, NO_GATES } from '../income.js';
import {
  COUNTER_GROUP, GRID_COLS, footprint, removeCell, removeWeapon, type RemovalEvent,
} from '../removal.js';
import { PEOPLE_PER_FARM, SAFE_GOLD } from '../removalLosses.js';
import { CALM, cdiv, type Vec3 } from '../shotPhysics.js';
import { fogAim } from '../spells.js';
import { TICK_SHIFT } from '../turns.js';
import { reshapeWalls } from '../walls.js';
import { hitType, launchBalls, moveBall, movePredicted, shedBalls, straightBall } from './balls.js';
import { FIRE_KIND, startFire, tickFires } from './fires.js';
import { applyImpact, strikeBuildings, struckCell, type ImpactResult } from './impacts.js';
import { magicSeconds, newMagic, runSpellRecord, shieldHit, type SpellRecord } from './magic.js';
import { KEY_PROTECTED, giveOrder, repairPace } from './orders.js';
import { STATE, pump } from './queue.js';
import {
  CELL_REPAIRING, LAST_BLOCK, TYPE_FARM, TYPE_PALACE, TYPE_POWDER_MILL, TYPE_SUPERWEAPON, TYPE_TREASURY, WEAPON_STATE, addCell, addWeapon,
  barrel, cellCentre, count, enqueue, isComputer, muzzle, newSim, squareAt, weaponCentre,
  type BallRecord, type CastleSetup, type ImpactRecord, type LaunchRecord, type OrderRecord, type Sim, type SimAction,
  type SimCastle, type SimInputs, type SimWeapon,
} from './state.js';
import { PLAN_PERIOD, RELOAD, isWeapon, of } from './tables.js';
import { windAt } from './wind.js';

/** Income, people and the round check run every 32 ticks (0x414eae). */
const SLOW_MASK = 31;
/** A computer castle fires every 16 ticks, once it has three farms (0x415449). */
const FIRE_MASK = 15;
const CPU_FARMS = 3;
/** Hit types of the explosions of a crater and a powder mill (0x405f43, 0x405e98). */
const HIT_CRATER = 0x14, HIT_POWDER_MILL = 0x16;
/** Most gold a castle can hold (0x415167). */
const MAX_GOLD = 100000;

export function createSim(setups: readonly CastleSetup[], inputs: SimInputs, seed: number): Sim {
  const sim = newSim(setups, inputs, seed, (type) => rangeEntry(inputs.shots, type, inputs.gravity));
  return Object.assign(sim, { magic: newMagic(sim, setups) });
}

function castleOf(sim: Sim, owner: number): SimCastle {
  return sim.castles[owner]!;
}

// ---- building, repair, removal ----

/** Passes the game's removal events on and refills the pots of a computer castle that lost gold (0x4189ce). */
function reportRemoval(sim: Sim, events: readonly RemovalEvent[]): void {
  for (const what of events) {
    if (what.kind === 'weapon') {
      const castle = castleOf(sim, what.owner);
      castle.weaponOrder = castle.weaponOrder.filter((slot) => castle.weapons[slot] !== undefined);
    }
    if (what.kind === 'gold' && what.reshare) shareIncome(castleOf(sim, what.owner));
    if (what.kind === 'effect') queueExplosion(sim, what);
    sim.events.push({ kind: 'removal', what });
  }
}

function startOrder(sim: Sim, a: OrderRecord): void {
  const castle = castleOf(sim, a.owner);
  switch (a.state) {
    case STATE.build:
      a.index = addCell(castle, a.type, a.b, a.c, a.turn, orderConstruction(a.type, sim.clock - 1).construction);
      break;
    case STATE.weapon: {
      const below = castle.cells[castle.cellGrid[a.b * GRID_COLS + a.c]!];
      if (below === undefined) {
        // The tower fell between the order and now. The game does not test this; here the gold is lost with it.
        castle.weaponGrid[a.b * GRID_COLS + a.c] = 0xff;
        break;
      }
      a.index = addWeapon(castle, a.type, a.b, a.c, () => rangeOf(sim, a.type).power);
      break;
    }
    case STATE.repair:
      a.count = 1;
      break;
    case STATE.remove:
      sim.attacker = a.owner;
      if (isWeapon(a.type)) {
        if (castle.weapons[a.index]?.demolished) reportRemoval(sim, removeWeapon(sim, a.owner, a.index));
      } else if (castle.cells[a.index]?.demolished) {
        reportRemoval(sim, removeCell(sim, a.owner, a.index, false));
      }
      break;
  }
}

function tickOrder(sim: Sim, a: OrderRecord): void {
  const cell = castleOf(sim, a.owner).cells[a.index];
  if (cell === undefined) return;
  if (a.state === STATE.build) {
    stepConstruction(cell, sim.clock, castleOf(sim, a.owner).research);
  } else if (a.state === STATE.repair) {
    a.count += 1;
    if (a.count >= repairPace(cell.type)) {
      a.count = 0;
      cell.durability = Math.min(fullDurability(cell.type), cell.durability + 1);
    }
  }
}

function endOrder(sim: Sim, a: OrderRecord): void {
  const castle = castleOf(sim, a.owner);
  const cell = castle.cells[a.index];
  if (a.state === STATE.repair && cell !== undefined) {
    cell.flags &= ~CELL_REPAIRING;
    sim.events.push({ kind: 'repaired', side: a.owner, cell: a.index });
  } else if (a.state === STATE.weapon && a.index !== 0xff) {
    sim.events.push({ kind: 'built', side: a.owner, type: a.type });
  } else if (a.state === STATE.build && cell !== undefined) {
    if (buildTicks(a.type) > 0) {
      const group = COUNTER_GROUP[a.type]!;
      castle.building[group]! -= 1;
      castle.finished[group]! += 1;
      cell.flags &= ~CELL_REPAIRING;
    }
    if (cell.type <= LAST_BLOCK) reshapeWalls(castle, cell.b, cell.c);
    if (cell.type === TYPE_FARM) {
      castle.wealth.peopleRoom = count(castle, TYPE_FARM) * PEOPLE_PER_FARM;
      castle.wealth.people += PEOPLE_PER_FARM;
    }
    sim.events.push({ kind: 'built', side: a.owner, type: cell.type });
    // The finished Superwaffe wins the round for its builder (P5.8b).
    if (cell.type === TYPE_SUPERWEAPON) for (const [i, other] of sim.castles.entries()) if (i !== a.owner) lose(sim, other, i);
  }
}

// ---- shots ----

function ballRecord(a: Pick<BallRecord, 'owner' | 'index' | 'shot' | 'under'>, ball: BallRecord['ball'], start: number, key = a.owner): BallRecord {
  const { owner, index, shot, under } = a;
  return { state: STATE.ball, owner, key, index, type: ball.type, start, end: start + 1, ball, shot, under, trail: [] };
}

/** Launch (0x407a80): the balls join the queue, each with its own random turn. */
function launchShot(sim: Sim, a: LaunchRecord): void {
  sim.rng = new Lcg(sim.clock);
  const { type, from, heading, elevation, power } = a;
  const { research, weapons, cellGrid } = castleOf(sim, a.owner);
  const w = weapons[a.index]!;
  const under = cellGrid[w.b * GRID_COLS + w.c]!;
  for (const { wait, ball } of launchBalls(sim.inputs.shots, { type, from, heading, elevation, power }, research, sim.rng)) {
    enqueue(sim, ballRecord({ ...a, under }, ball, sim.clock + wait));
  }
  sim.events.push({ kind: 'launch', side: a.owner, type, slot: a.index, shot: a.shot });
}

/** Reload ticks after a shot (0x4252c0). In Action a person's weapons reload slower the more of them stand. */
export function reloadTicks(sim: Sim, castle: SimCastle, type: number): number {
  const ticks = of(RELOAD, type) * 16;
  if (!sim.inputs.rules.action || isComputer(castle)) return ticks;
  return Math.trunc((ticks * (castle.liveWeapons + 1)) / 7);
}

/** A ball leaves the muzzle (0x40a2c0): the reload starts over with every ball. */
function startBall(sim: Sim, a: BallRecord): void {
  const castle = castleOf(sim, a.owner);
  const w = castle.weapons[a.index];
  // The game runs this for the balls a rocket sheds as well.
  if (w !== undefined) {
    w.state = WEAPON_STATE.reloading;
    w.countdown = reloadTicks(sim, castle, w.type);
    const target = targetPoint(sim, w);
    if (w.target !== undefined && target !== undefined) {
      rememberShot(w.track, { power: w.power, step: w.heading }, target, windAt(sim, sim.clock));
      w.lastOwner = w.target.owner;
    }
  }
  a.key |= KEY_PROTECTED;
  if (a.trail.length === 0) a.trail = [worldToCell(a.ball.pos[0], a.ball.pos[2])];
  sim.events.push({ kind: 'ball', side: a.owner, type: a.type, shot: a.shot, at: a.ball.pos });
}

/** Damage of a hit. What falls with it explodes on the next tick. */
function strike(sim: Sim, flag: number, at: Vec3, { owner, ball }: BallRecord): ImpactResult {
  const removals: RemovalEvent[] = [];
  const impact = applyImpact(sim, flag, at, hitType(ball), removals, owner);
  reportRemoval(sim, removals);
  return impact;
}

function queueImpact(sim: Sim, type: number, at: Vec3, flag: number): void {
  const start = sim.clock + 1;
  // Key and index of the game's record: no owner's order can cancel it.
  enqueue(sim, { state: STATE.impact, owner: 0, key: 0x14, index: 0xff, type, start, end: start, at, flag });
}

/** A fallen powder mill (0x15) or crater (0x10) explodes on the next tick (0x405e33, 0x405f00). */
function queueExplosion(sim: Sim, { owner, type, b, c }: Extract<RemovalEvent, { kind: 'effect' }>): void {
  const { start, ground } = castleOf(sim, owner);
  const [x, z] = cellCentre(squareAt(start, footprint(type), b, c));
  const at: Vec3 = [x, ground, z];
  queueImpact(sim, type === TYPE_POWDER_MILL ? HIT_POWDER_MILL : HIT_CRATER, at, FLAG_HIT | (owner << 16));
}

/** Whether a fire starts where a shot hit (0x40acaf): on the ground always, on a building only if its type can burn. */
function burns(sim: Sim, flag: number): boolean {
  const struck = struckCell(flag);
  // The shot may have torn the building down by now. The record of a cell that is gone counts as type 0, a wall.
  if (struck) return areaDamageForType(sim.castles[struck.owner]!.cells[struck.cell]?.type ?? 0) > 0;
  return (flag & FLAG_HIT) !== 0;
}

/** A fire or an explosion, one tick after its cause (0x40ac20). */
function startImpact(sim: Sim, a: ImpactRecord): void {
  const kind = FIRE_KIND[a.type];
  if (kind !== undefined) {
    if (burns(sim, a.flag)) startFire(sim, a.at[0], a.at[2], kind);
    return;
  }
  if (a.attacker !== undefined) sim.attacker = a.attacker;
  const removals: RemovalEvent[] = [];
  const { blast } = applyImpact(sim, a.flag, a.at, a.type, removals, a.attacker);
  sim.events.push({ kind: 'explosion', at: a.at, blast });
  reportRemoval(sim, removals);
}

/** One tick of a ball (0x40a450). */
function tickBall(sim: Sim, a: BallRecord): void {
  const { ball } = a;
  const { terrain, shots, gravity } = sim.inputs;
  sim.statuePlayer = a.owner;
  sim.attacker = a.owner;
  const before = moveBall(ball, windAt(sim, sim.clock), gravity);
  const rec: ShotRecord = { prev: before, cur: ball.pos, hit: [0, 0, 0], flag: 0 };
  let impact: ImpactResult = { blast: [] };
  let shielded: Vec3 | undefined;
  const flag = collide(rec, terrain, 0, {
    scan: (step) => {
      const to = rec.flag === FLAG_OUT_OF_WORLD ? undefined : rec.flag !== 0 ? rec.hit : step?.to ?? ball.pos;
      shielded = to && shieldHit(sim, a.owner, ball.type, step?.from ?? before, to);
      return shielded ? -1 : 0;
    },
    onStep: (_, step) => {
      if (step) strikeBuildings(sim, rec, step, { owner: a.owner, cell: a.under });
      if (rec.flag !== 0) impact = strike(sim, rec.flag, rec.hit, a);
    },
  });
  // A ball that starts its tick on the ground ends there and damages nothing, but it still burns.
  if (flag !== 0 && !shielded && FIRE_KIND[hitType(ball)] !== undefined) queueImpact(sim, hitType(ball), rec.hit, flag);
  const left = !shielded && (flag & FLAG_OUT_OF_WORLD) !== 0;
  const at = shielded ?? (left ? before : flag === 0 ? ball.pos : rec.hit);
  const view = worldToCell(at[0], at[2]);
  const last = a.trail.at(-1);
  if (last === undefined || last[0] !== view[0] || last[1] !== view[1]) a.trail.push(view);
  if (flag === 0) {
    const shed = shedBalls(shots, ball, (seed) => (sim.rng = new Lcg(seed)));
    for (const next of shed) {
      const record = ballRecord(a, next, sim.clock + 1, a.key);
      record.trail = [...a.trail];
      enqueue(sim, record);
    }
    // A rocket that shed its balls is gone: its end stays on this tick.
    if (shed.length === 0) a.end = sim.clock + 1;
    return;
  }
  a.end = sim.clock;
  sim.events.push({
    kind: 'landed', side: a.owner, type: a.type, shot: a.shot, trail: a.trail, ticks: sim.clock - a.start,
    end: shielded ? 'shield' : impact.hit ? 'castle' : left ? 'left' : 'ground',
    flagged: !shielded && (flag & FLAG_HIT_BIT) !== 0, at, ...impact,
  });
}

/** The end of a ball (0x40abb0): a computer castle corrects the weapon's aim from it (0x4256b0). */
function endBall(sim: Sim, a: BallRecord): void {
  const castle = castleOf(sim, a.owner);
  const w = castle.weapons[a.index];
  if (w === undefined || w.track.target === undefined || w.lastOwner === undefined) return;
  // The game does not use the ball itself: it flies the shot again without the random turns.
  const { terrain, shots, gravity } = sim.inputs;
  const ball = straightBall(shots, { type: w.type, from: muzzle(castle, w), ...barrel(castle, w), power: w.power });
  const rec: ShotRecord = { prev: ball.pos, cur: ball.pos, hit: [0, 0, 0], flag: 0 };
  let flag = 0;
  for (let tick = sim.clock + 1; flag === 0; tick++) {
    rec.prev = movePredicted(shots, ball, windAt(sim, tick), gravity);
    rec.cur = ball.pos;
    flag = collide(rec, terrain, 1);
  }
  const left = (flag & FLAG_OUT_OF_WORLD) !== 0;
  const middle = (i: 0 | 1 | 2): number => cdiv(rec.prev[i] + rec.cur[i], 2);
  const point: Vec3 = left ? rec.prev : [middle(0), middle(1), middle(2)];
  Object.assign(w.track, impactCorrection(weaponCentre(castle, w), w.track.target, castleOf(sim, w.lastOwner).ground, { point, left }));
}

// ---- computer castles ----

function rangeOf(sim: Sim, type: number) {
  let entry = sim.ranges.get(type);
  if (entry === undefined) sim.ranges.set(type, (entry = rangeEntry(sim.inputs.shots, type, sim.inputs.gravity)));
  return entry;
}

function targetPoint(sim: Sim, w: SimWeapon): [number, number] | undefined {
  const cell = w.target && castleOf(sim, w.target.owner).cells[w.target.cell];
  return cell && cellCentre(cell);
}

/**
 * Placeholder for the game's choice of targets (P4.7, P4.20): the palace of the first enemy, in Action the cell under
 * its first weapon.
 */
function chooseTarget(sim: Sim, owner: number): SimWeapon['target'] {
  const enemy = sim.castles.findIndex((c, i) => i !== owner && !c.lost);
  if (enemy < 0) return undefined;
  const castle = castleOf(sim, enemy);
  const palace = castle.cells.findIndex((c) => c?.type === TYPE_PALACE);
  const first = castle.weapons[castle.weaponOrder[0] ?? -1];
  const cell = (sim.inputs.rules.action || palace < 0) && first
    ? castle.cellGrid[first.b * GRID_COLS + first.c]! : palace;
  return castle.cells[cell] === undefined ? undefined : { owner: enemy, cell };
}

function aimComputer(sim: Sim, owner: number, w: SimWeapon): void {
  const castle = castleOf(sim, owner);
  w.target = chooseTarget(sim, owner);
  const target = targetPoint(sim, w);
  if (w.target === undefined || target === undefined) return;
  const sight = fogAim(sim.magic.weather, castle.level);
  const shot = aimShot(w.track, {
    from: weaponCentre(castle, w),
    target,
    rise: castleOf(sim, w.target.owner).ground - castle.ground,
    range: rangeOf(sim, w.type),
    // Fog makes a computer castle aim a level worse, without a look at the wind (0x422960).
    error: drawError(aimError(sight.level), () => sim.rng.next()),
    wind: sight.seesWind ? windAt(sim, sim.clock) : CALM,
    mode: castle.start.type,
    sameCastle: w.lastOwner === w.target.owner,
  });
  w.power = shot.power;
  w.wantHeading = shot.step;
}

/**
 * Every 16 ticks all loaded weapons aim anew and try to fire (0x41553d..0x415629). The aim has a new random error each
 * time, and a weapon fires only when it already points there: a weak computer castle therefore also fires less often.
 */
function fireComputer(sim: Sim, owner: number): void {
  const castle = castleOf(sim, owner);
  if (count(castle, TYPE_FARM, true) < CPU_FARMS) return;
  for (const slot of [...castle.weaponOrder]) {
    const w = castle.weapons[slot]!;
    if (w.state !== WEAPON_STATE.ready) continue;
    aimComputer(sim, owner, w);
    if (w.target !== undefined) giveOrder(sim, owner, { k: 'fire', slot });
  }
}

/** Splits the gold a computer castle has not assigned into its pots (0x418fc0). */
function shareIncome(castle: SimCastle): void {
  const { wealth } = castle;
  const next = applyIncome({ base: wealth.unassigned, cash: wealth.gold, pots: wealth.pots }, castle.kind, NO_GATES);
  wealth.unassigned = next.base;
  wealth.gold = next.cash;
  wealth.pots = [...next.pots];
}

// ---- frame pass 0x414010 ----

/** Reload and turning of one weapon (0x4143aa..0x4143cb, 0x423f10). */
function tickWeapon(w: SimWeapon): void {
  if (w.state === WEAPON_STATE.reloading) {
    const before = w.countdown;
    if (before > 0) w.countdown -= 1;
    if (before <= 1) {
      w.state = WEAPON_STATE.ready;
      w.countdown = 0;
    }
  }
  w.elevation += Math.sign(w.wantElevation - w.elevation);
  const way = w.wantHeading - w.heading;
  // The shorter way round; half a turn (360 steps) counts as short.
  if (way !== 0) w.heading = (w.heading + (Math.abs(way) < 0x169 ? Math.sign(way) : -Math.sign(way)) + 720) % 720;
}

/** Gold a castle earns every 32 ticks (0x414f0b..0x414f7b). */
export function incomeOf(castle: SimCastle): number {
  return (castle.income >> 1) + Math.trunc((castle.wealth.people * castle.income * castle.tax) / 800);
}

function payIncome(sim: Sim, castle: SimCastle): void {
  if (sim.inputs.rules.action || castle.lost || count(castle, TYPE_PALACE) === 0) return;
  if (castle.wealth.usesPots) castle.wealth.unassigned += incomeOf(castle);
  else castle.wealth.gold += incomeOf(castle);
}

/** Without a finished Schatzkammer a castle keeps 2000 gold (0x4150ac, 0x415203); 100000 is the most. */
function clampGold(castle: SimCastle): void {
  const { wealth } = castle;
  const safe = count(castle, TYPE_TREASURY) === 0;
  if (!wealth.usesPots) {
    wealth.gold = Math.min(Math.max(0, wealth.gold), safe ? SAFE_GOLD : MAX_GOLD);
    return;
  }
  const total = wealth.gold + wealth.unassigned;
  const kept = safe && total >= SAFE_GOLD ? SAFE_GOLD : total < 0 ? 0 : total > MAX_GOLD ? MAX_GOLD : undefined;
  if (kept === undefined) return;
  wealth.unassigned = kept;
  wealth.gold = 0;
  wealth.pots = [0, 0, 0, 0];
  if (kept > 0) shareIncome(castle);
}

function lose(sim: Sim, castle: SimCastle, side: number): void {
  if (castle.lost) return;
  castle.lost = true;
  sim.events.push({ kind: 'lost', side });
}

/** Round check (0x4163f0): no palace, in Action no weapon, or out of time. */
function checkRound(sim: Sim): void {
  const units = sim.clock >> TICK_SHIFT;
  for (const [i, castle] of sim.castles.entries()) {
    const beaten = sim.inputs.rules.action ? castle.liveWeapons === 0 : count(castle, TYPE_PALACE) === 0;
    if (beaten || (castle.limitMinutes > 0 && units > castle.limitMinutes * 60)) lose(sim, castle, i);
  }
  const losers = sim.castles.flatMap((c, i) => (c.lost ? [i] : []));
  if (losers.length === 0 || sim.castles.length - losers.length > 1) return;
  sim.over = true;
  sim.events.push({ kind: 'over', losers });
}

/** Advances the match by one tick. Does nothing once the round is over. */
export function tickSim(sim: Sim): void {
  if (sim.over) return;
  const report = (events: readonly RemovalEvent[]): void => reportRemoval(sim, events);
  pump<SimAction>(sim, sim.clock, {
    start: (a) => {
      if (a.state === STATE.spell) runSpellRecord(sim, a as SpellRecord, 'start', report);
      else if (a.state === STATE.launch) launchShot(sim, a as LaunchRecord);
      else if (a.state === STATE.ball) startBall(sim, a as BallRecord);
      else if (a.state === STATE.impact) startImpact(sim, a as ImpactRecord);
      else startOrder(sim, a as OrderRecord);
    },
    tick: (a) => {
      if (a.state === STATE.spell) runSpellRecord(sim, a as SpellRecord, 'tick', report);
      else if (a.state === STATE.ball) tickBall(sim, a as BallRecord);
      else if (a.state !== STATE.launch) tickOrder(sim, a as OrderRecord);
    },
    end: (a) => {
      if (a.state === STATE.spell) runSpellRecord(sim, a as SpellRecord, 'end', report);
      else if (a.state === STATE.ball) endBall(sim, a as BallRecord);
      else if (a.state !== STATE.launch) endOrder(sim, a as OrderRecord);
    },
  });
  const burnt: RemovalEvent[] = [];
  tickFires(sim, burnt);
  reportRemoval(sim, burnt);
  for (const castle of sim.castles) for (const w of castle.weapons) if (w) tickWeapon(w);
  magicSeconds(sim);
  const slow = sim.clock & SLOW_MASK;
  if (slow === 0) {
    for (const castle of sim.castles) payIncome(sim, castle);
    checkRound(sim);
  }
  for (const [owner, castle] of sim.castles.entries()) {
    const { wealth } = castle;
    if (slow === 1) wealth.people = Math.max(0, Math.min(wealth.people, wealth.peopleRoom));
    if (!sim.inputs.rules.action) clampGold(castle);
    if (!isComputer(castle) || castle.lost || sim.over) continue;
    if ((sim.clock & FIRE_MASK) === 0) fireComputer(sim, owner);
    if (sim.clock % (PLAN_PERIOD[castle.level]! << TICK_SHIFT) === 2 * owner) shareIncome(castle);
  }
  sim.clock += 1;
}
