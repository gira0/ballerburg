// One tick of a real-time match (P8.3p; notes/P8.3p-real-time-match-core.md): the action pump 0x4079a0 with its
// handlers, then the frame pass 0x414010 (reload and turning, income, round check, computer castles), then the clock.
// The page calls tickSim about 16.1 times a second (62 ms, P8.3ja). Same seed and same orders give the same state (hash.ts).
//
// What a computer castle does is in cpu.ts, research in research.ts, spells in magic.ts, people and level rules in
// economy.ts, who has won in round.ts.

import { worldToCell } from '../aim.js';
import { FLAG_HIT, FLAG_HIT_BIT, FLAG_OUT_OF_WORLD, collide, type ShotRecord } from '../collision.js';
import { Lcg } from '../computerOpponent.js';
import { buildTicks, orderConstruction, stepConstruction } from '../construction.js';
import { impactCorrection, rangeEntry, rememberShot } from '../cpuAim.js';
import { forgetTarget, ownerOf } from '../cpuTargets.js';
import { areaDamageForType, fullDurability } from '../damage.js';
import {
  COUNTER_GROUP, GRID_COLS, footprint, removeCell, removeWeapon, type RemovalEvent,
} from '../removal.js';
import { SAFE_GOLD } from '../removalLosses.js';
import { cdiv, type Vec3 } from '../shotPhysics.js';
import { reshapeWalls } from '../walls.js';
import { autoRepair } from './autoRepair.js';
import { endOfTick, firstDay, startOfTick } from './daytime.js';
import { rangeOf, setDirections, shareIncome, targetPoint, tickComputer } from './cpu.js';
import { applyLevel, applyStartCounters, farmFinished, tickGift, tickPeople } from './economy.js';
import { hitType, launchBalls, moveBall, movePredicted, shedBalls, straightBall } from './balls.js';
import { FIRE_KIND, startFire, tickFires } from './fires.js';
import { applyImpact, strikeBuildings, struckAir, struckCell, type ImpactResult } from './impacts.js';
import { magicSeconds, newMagic, runSpellRecord, shieldHit, type SpellRecord } from './magic.js';
import { KEY_PROTECTED, repairPace, settlePiece, settleResearch } from './orders.js';
import { STATE, pump } from './queue.js';
import { endResearch, stopResearch, tickResearch, upgradePieces, upgradeStart } from './research.js';
import { checkRound, palaceFell, superweaponFinished } from './round.js';
import {
  CELL_REPAIRING, LAST_BLOCK, TYPE_FARM, TYPE_PALACE, TYPE_POWDER_MILL, TYPE_SUPERWEAPON, TYPE_TREASURY, WEAPON_STATE, addCell, addWeapon,
  addZeppelin,
  barrel, cellCentre, count, enqueue, isComputer, muzzle, newSim, squareAt, startAutoRepair, weaponCentre,
  type BallRecord, type CastleSetup, type ImpactRecord, type LaunchRecord, type OrderRecord, type Sim, type SimAction,
  type SimCastle, type SimInputs, type SimWeapon,
} from './state.js';
import { RELOAD, isWeapon, of } from './tables.js';
import { tickTally } from './tally.js';
import { endTruce } from './truce.js';
import { windAt, windSeen } from './wind.js';
import {
  TYPE_BOMB, TYPE_ZEPPELIN, bombAway, bombOnBoard, launchFlight, steer, tickFlight, type Flight,
} from './zeppelin.js';

/** Income, people and the round check run every 32 ticks (0x414eae). */
const SLOW_MASK = 31;
/** Hit types of the explosions of a crater and a powder mill (0x405f43, 0x405e98). */
const HIT_CRATER = 0x14, HIT_POWDER_MILL = 0x16;
/** Most gold a castle can hold (0x415167). */
const MAX_GOLD = 100000;
/** A zeppelin's bomb does not start on a building. */
const NO_CELL = -1;

export function createSim(setups: readonly CastleSetup[], inputs: SimInputs, seed: number): Sim {
  const sim = newSim(setups, inputs, seed, (type) => rangeEntry(inputs.shots, type, inputs.gravity));
  setDirections(sim.castles);
  const match: Sim = Object.assign(sim, { magic: newMagic(sim, setups) });
  applyLevel(match);
  const first = inputs.rules.goals?.records[0];
  if (first) applyStartCounters(match, first);
  match.day = firstDay(match);
  for (const [owner, castle] of match.castles.entries()) {
    castle.autoRepair = startAutoRepair(inputs.rules.action, isComputer(castle));
    upgradeStart(match, owner);
  }
  return match;
}

function castleOf(sim: Sim, owner: number): SimCastle {
  return sim.castles[owner]!;
}

// ---- building, repair, removal ----

/** Passes the game's removal events on and refills the pots of a computer castle that lost gold (0x4189ce). */
function reportRemoval(sim: Sim, events: readonly RemovalEvent[], fire = false): void {
  for (const what of events) {
    if (what.kind === 'weapon') {
      const castle = castleOf(sim, what.owner);
      castle.oldWeapons[what.slot] = { type: what.type, next: castle.weaponOrder[castle.weaponOrder.indexOf(what.slot) + 1] ?? 0xff };
      castle.weaponOrder = castle.weaponOrder.filter((slot) => slot !== what.slot);
    }
    if (what.kind === 'cell') {
      forgetTarget(sim.castles.map((c) => c.cpu.targets), what.owner, what.cell, castleOf(sim, what.owner).oldCells[what.cell]!.head);
    }
    if (what.kind === 'gold' && what.reshare) shareIncome(sim, what.owner);
    if (what.kind === 'effect') queueExplosion(sim, what);
    sim.events.push({ kind: 'removal', what, by: sim.attacker, ...(fire && { fire }) });
    if (what.kind === 'cell' && what.type === TYPE_PALACE) palaceFell(sim, what.owner);
  }
}

function startOrder(sim: Sim, a: OrderRecord): void {
  const castle = castleOf(sim, a.owner);
  switch (a.state) {
    case STATE.build:
      settlePiece(castle, a.type);
      a.index = addCell(castle, a.type, a.b, a.c, a.turn, orderConstruction(a.type, sim.clock - 1).construction);
      if (a.type === TYPE_SUPERWEAPON) sim.events.push({ kind: 'started', side: a.owner, type: a.type });
      break;
    case STATE.weapon: {
      settlePiece(castle, a.type);
      if (a.type === TYPE_ZEPPELIN) {
        a.index = addZeppelin(castle, sim.inputs.terrain);
        break;
      }
      const below = castle.cells[castle.cellGrid[a.b * GRID_COLS + a.c]!];
      if (below === undefined) {
        // The tower fell between the order and now. The game does not test this; here the gold is lost with it.
        castle.weaponGrid[a.b * GRID_COLS + a.c] = 0xff;
        break;
      }
      a.index = addWeapon(castle, a.type, a.b, a.c, () => rangeOf(sim, a.type).power);
      break;
    }
    case STATE.steer:
    case STATE.load: {
      const flight = castle.weapons[a.index]?.flight;
      if (a.state === STATE.steer) sim.attacker = a.owner; // 0x40a23d
      if (flight && a.state === STATE.load) bombOnBoard(flight);
      else if (flight) steer(flight, a.b, a.c !== 0);
      break;
    }
    case STATE.repair:
      a.count = 1;
      break;
    case STATE.research:
      settleResearch(castle, a.type);
      castle.researching = a.type;
      break;
    case STATE.upgrade:
      upgradePieces(sim, a);
      break;
    case STATE.cancelResearch:
      stopResearch(sim, a);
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
  if (a.state === STATE.research) tickResearch(sim, a);
  const cell = castleOf(sim, a.owner).cells[a.index];
  if (cell === undefined) return;
  if (a.state === STATE.build) {
    stepConstruction(cell, sim.clock, castleOf(sim, a.owner).research);
  } else if (a.state === STATE.repair) {
    a.count += 1;
    // By the type at the time of the order: a wall that Mauerausbau made better meanwhile loses its gain again (0x40a0f0).
    if (a.count >= repairPace(a.type)) {
      a.count = 0;
      cell.durability = Math.min(fullDurability(a.type), cell.durability + 1);
    }
  }
}

function endOrder(sim: Sim, a: OrderRecord): void {
  const castle = castleOf(sim, a.owner);
  const cell = castle.cells[a.index];
  if (a.state === STATE.research) {
    endResearch(sim, a);
  } else if (a.state === STATE.repair && cell !== undefined) {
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
    if (cell.type === TYPE_FARM) farmFinished(sim, castle);
    sim.events.push({ kind: 'built', side: a.owner, type: cell.type });
    if (cell.type === TYPE_SUPERWEAPON) superweaponFinished(sim, a.owner);
  }
}

// ---- shots ----

function ballRecord(a: Pick<BallRecord, 'owner' | 'index' | 'shot' | 'under'>, ball: BallRecord['ball'], start: number, key = a.owner): BallRecord {
  const { owner, index, shot, under } = a;
  return { state: STATE.ball, owner, key, index, type: ball.type, start, end: start + 1, ball, shot, under, trail: [] };
}

/** Launch order of a zeppelin (0x407a80): on the next tick its bomb falls, or a new one is on board. */
function launchBomb(sim: Sim, a: LaunchRecord, flight: Flight): void {
  const { owner, index, type, shot } = a;
  const bomb = launchFlight(flight, sim.inputs.shots);
  const start = sim.clock + 1;
  if (bomb === undefined) {
    enqueue(sim, { state: STATE.load, owner, key: owner, index, type, start, end: start, b: 0, c: 0, turn: 0, count: 0 });
    return;
  }
  endTruce(sim);
  enqueue(sim, ballRecord({ owner, index, shot, under: NO_CELL }, bomb, start));
  sim.events.push({ kind: 'launch', side: owner, type, slot: index, shot });
}

/** Launch (0x407a80): the balls join the queue, each with its own random turn. */
function launchShot(sim: Sim, a: LaunchRecord): void {
  const flight = castleOf(sim, a.owner).weapons[a.index]?.flight;
  if (flight) {
    launchBomb(sim, a, flight);
    return;
  }
  sim.rng = new Lcg(sim.clock);
  const { type, from, heading, elevation, power } = a;
  const { research, weapons, cellGrid } = castleOf(sim, a.owner);
  const w = weapons[a.index]!;
  const under = cellGrid[w.b * GRID_COLS + w.c]!;
  for (const { wait, ball } of launchBalls(sim.inputs.shots, { type, from, heading, elevation, power }, research, sim.rng, w.type)) {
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
  if (a.type === TYPE_BOMB) {
    if (w?.flight) bombAway(castle, w.flight);
  } else if (w !== undefined) {
    // The game runs this for the balls a rocket sheds as well.
    w.state = WEAPON_STATE.reloading;
    w.countdown = reloadTicks(sim, castle, w.type);
    w.lastShot = { heading: w.heading, elevation: w.elevation, power: w.power };
    rememberShot(w.track, { power: w.power, step: w.heading }, w.track.target, windSeen(sim));
    w.lastTarget = w.target;
  }
  a.key |= KEY_PROTECTED;
  if (a.trail.length === 0) a.trail = [worldToCell(a.ball.pos[0], a.ball.pos[2])];
  sim.events.push({ kind: 'ball', side: a.owner, type: a.type, shot: a.shot, at: a.ball.pos });
}

/** Damage of a hit. What falls with it explodes on the next tick. */
function strike(sim: Sim, flag: number, at: Vec3, { ball }: BallRecord): ImpactResult {
  const removals: RemovalEvent[] = [];
  const impact = applyImpact(sim, flag, at, hitType(ball), removals);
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
  if (struckAir(flag)) return true;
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
  const removals: RemovalEvent[] = [];
  const { blast } = applyImpact(sim, a.flag, a.at, a.type, removals);
  sim.events.push({ kind: 'explosion', type: a.type, at: a.at, blast, by: sim.attacker });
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
      if (step) strikeBuildings(sim, rec, step, a.type === TYPE_BOMB ? { owner: a.owner, slot: a.index } : { owner: a.owner, cell: a.under });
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
    kind: 'landed', side: a.owner, type: a.type, slot: a.index, shot: a.shot, trail: a.trail, ticks: sim.clock - a.start,
    end: shielded ? 'shield' : impact.air ? 'air' : impact.hit ? 'castle' : left ? 'left' : 'ground',
    flagged: !shielded && (flag & FLAG_HIT_BIT) !== 0, at, ...impact,
  });
}

/** The end of a ball (0x40abb0): a computer castle corrects the weapon's aim from it (0x4256b0). */
function endBall(sim: Sim, a: BallRecord): void {
  const castle = castleOf(sim, a.owner);
  const w = castle.weapons[a.index];
  if (w === undefined || castle.firstLevel === 0) return;
  // The target it has now, which another assignment may have changed since the shot.
  const target = targetPoint(sim, w);
  if (target === undefined) return;
  // The game does not use the ball itself: it flies the shot again without the random turns, from the middle of the weapon.
  const { terrain, shots, gravity } = sim.inputs;
  const [x, z] = weaponCentre(castle, w);
  const ball = straightBall(shots, { type: w.type, from: [x, muzzle(castle, w)[1], z], ...barrel(castle, w), power: w.power });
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
  Object.assign(w.track, impactCorrection([x, z], target, castleOf(sim, ownerOf(w.target)).ground, { point, left }));
}

// ---- frame pass 0x414010 ----

/** Reload and turning of one weapon (0x4143aa..0x4143cb, 0x423f10). */
function tickWeapon(sim: Sim, castle: SimCastle, w: SimWeapon): void {
  if (w.flight) {
    tickFlight(sim, castle, w, w.flight);
    return;
  }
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

function payIncome(sim: Sim, castle: SimCastle, owner: number): void {
  if (sim.inputs.rules.action || castle.lost || count(castle, TYPE_PALACE) === 0) return;
  const income = incomeOf(castle);
  sim.tally.castles[owner]!.income += income;
  if (castle.wealth.usesPots) castle.wealth.unassigned += income;
  else castle.wealth.gold += income;
}

/** Without a finished Schatzkammer a castle keeps 2000 gold (0x4150ac, 0x415203); 100000 is the most. */
function clampGold(sim: Sim, owner: number): void {
  const castle = castleOf(sim, owner);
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
  if (kept > 0) shareIncome(sim, owner);
}

/** Advances the match by one tick; `onTurn` is the side on turn in a HotSeat match. Does nothing once the round is over. */
export function tickSim(sim: Sim, onTurn?: number): void {
  if (sim.over) return;
  startOfTick(sim);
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
  reportRemoval(sim, burnt, true);
  for (const castle of sim.castles) for (const w of castle.weapons) if (w) tickWeapon(sim, castle, w);
  magicSeconds(sim);
  const slow = sim.clock & SLOW_MASK;
  if (slow === 0) {
    for (const [owner, castle] of sim.castles.entries()) payIncome(sim, castle, owner);
    checkRound(sim, onTurn);
  }
  for (const [owner, castle] of sim.castles.entries()) {
    tickPeople(sim, castle);
    tickGift(sim, castle);
    if (!sim.inputs.rules.action) clampGold(sim, owner);
    if (isComputer(castle) && !castle.lost && !sim.over) tickComputer(sim, owner);
  }
  autoRepair(sim);
  tickTally(sim);
  sim.clock += 1;
  endOfTick(sim);
}
