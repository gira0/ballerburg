// Playable match on the browser page (P8.5e, P8.3p). Glue between the match and the page:
//   match.ts, sim/    the real-time match: orders of the player go in, events come out
//   castleLayout.ts   the game's own castles (P8.5ef). Without castle_layouts.json each side gets a small
//                     placeholder castle around its anchor from the start table (castles.ts, P8.5ea)
//   campaign/         a mission or free-play mode chosen in the menu (newLevelGame): its castles, start values and goals
// Without a chosen level the starting values (MATCH_START) and the computer's level are chosen here, not read from
// the game.
// No game bytes in this file: tables and terrain come from the caller.

import { clampAim, matchGravity, worldToCell, type Aim, type Flight, POWER_MAX, POWER_MIN, START_CELL } from './aim.js';
import { CELL, FLAG_HIT_BIT, FLAG_OUT_OF_WORLD, collide, type CollisionTables, type ShotRecord } from './collision.js';
import { freePlace, palaceCell, type CastlePlan, type MatchCastles } from './castleLayout.js';
import { VIEW_CENTRE, type CastleAnchors } from './castles.js';
import type { LevelPlan } from './campaign/setup.js';
import { Lcg } from './computerOpponent.js';
import { headingStep, stepHeading } from './cpuAim.js';
import { BUILDING_COSTS } from './economy.js';
import { pageHeading, type SteerOrder } from './flightControls.js';
import { PALACE_TYPE, losers, newMatch, orderInMatch, tickMatch, type Match } from './match.js';
import { type ShotTables, type Vec3 } from './shotPhysics.js';
import { SHAPE_TRANSPORTER, type AirHit } from './sim/airTargets.js';
import { movePredicted, straightBall } from './sim/balls.js';
import { freePlayRules } from './sim/cpuState.js';
import { MAX_TAX, START_TAX, allowed, levelNow } from './sim/economy.js';
import { fireRefusal, price, type Order, type Refusal } from './sim/orders.js';
import {
  TYPE_FARM, WEAPON_STATE, NO_ELEVATION, barrel, cellCentre, muzzle, weaponCentre, type CastleSetup, type LandedHit, type SimCastle, type SimCell,
  type SimEvent, type SimWeapon,
} from './sim/state.js';
import { researchName } from './sim/researchMenu.js';
import { ELEVATION_RANGE, WEAPON_COST, of } from './sim/tables.js';
import { TICK_SECONDS } from './sounds.js';
import { turnEnd } from './turns.js';
import { windAt, windTable, type WindSetting } from './sim/wind.js';
import { TYPE_ZEPPELIN, bombOf } from './sim/zeppelin.js';
import { spellInfo } from './spells.js';

/** Solo chapter: no turns, the match runs in real time (turns.ts). */
export const PLAY_CHAPTER = 8;
export const PLAY_LEVEL = 1;
export const HUMAN = 0;
export const CPU = 1;
/**
 * Starting values of each castle in a match without a level: gold, income factor and weapon limit of a Schnellspiel
 * (notes/P4.13-mode-start-sets.md). The people are a placeholder: a Schnellspiel starts without any.
 */
export const MATCH_START = { gold: 1500, income: 15, weaponCap: 8, people: 30, tax: START_TAX } as const;
/** The menu's first setting: Windstärke and Windänderung 0. */
const NO_WIND: WindSetting = { strength: 0, change: 0 };
/** Placeholder: the computer's level (1..10). */
export const CPU_LEVEL = 5;
/** Placeholder: the CPU castle anchor, mirrored on the start cell of the human. */
export const CPU_ANCHOR: readonly [number, number] = [88, 80];
export const HUMAN_ANCHOR: readonly [number, number] = START_CELL;

/** Weapon names of the game (notes/P4.6l, P4.15). */
export const WEAPON_NAMES: Readonly<Record<number, string>> = {
  0x22: 'Katapult', 0x23: 'Feuerkatapult', 0x24: 'Langer Fritz', 0x25: 'Heiße Gina', 0x26: 'Trebuchet', 0x2b: 'Ballista',
  0x2c: 'Feuerballista', 0x2d: 'Arcaballista', 0x2e: 'Kanone', 0x2f: 'Doppelkanone', 0x30: 'Raketenwerfer II',
  0x31: 'Dicke Luise', 0x32: 'Höllenorgel', 0x33: 'Raketenwerfer',
  [TYPE_ZEPPELIN]: 'Zeppelin',
};

/** Building names of the manual (docs/spec/economy.md). The twelve wall types are shapes of two sizes. */
export const BUILDING_NAMES: Readonly<Record<number, string>> = {
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((t) => [t, 'Mauer'])),
  ...Object.fromEntries([6, 7, 8, 9, 10, 11].map((t) => [t, 'Große Mauer'])),
  12: 'Turm', 13: 'Großer Turm', 15: 'Burgtor', 17: 'Superwaffe', 18: 'Bauernhaus', 19: 'Schänke', 20: 'Steinmetz',
  21: 'Munitionsfabrik', 22: 'Waffenschmiede', 24: 'Schatzkammer', 25: 'Windmühle', 26: 'Universalgenie',
  27: 'Magierturm', 28: 'Götterstatue', 29: 'Palast', 0x1f: 'Plattform', 0x20: 'Plattform',
};

/** Names of the game for what nobody can buy (P4.22b): a tower that was cut, and the gold transporter. */
const UNSOLD_NAMES: Readonly<Record<number, string>> = { 14: 'Riesiger Turm', 0x35: 'Geldballon' };

export const pieceName = (type: number): string =>
  BUILDING_NAMES[type] ?? WEAPON_NAMES[type] ?? UNSOLD_NAMES[type] ?? `Type 0x${type.toString(16)}`;

/** Castle without a layout file: palace, three farms (a computer castle needs them to fire), walls and three weapons. */
const PLACEHOLDER_PIECES: CastlePlan['pieces'] = [
  [PALACE_TYPE, 12, 8], [TYPE_FARM, 4, 4], [TYPE_FARM, 4, 9], [TYPE_FARM, 4, 14], [0, 17, 7], [0, 17, 12],
  [12, 20, 10], [0x2f, 20, 10], [0x26, 20, 4], [0x24, 20, 14],
];

/** The orders of a network match: they go to the relay and reach the match a moment later (net/lanPlayer.ts). */
export interface RemoteOrders {
  /** Sends an order, or says why the match would refuse it. */
  order(o: Order): Refusal | undefined;
  /** Turns a weapon to the aim and fires once it points there. */
  fire(slot: number, aim: Aim): Refusal | undefined;
  /** The player's castle as it will be once the orders on their way have arrived. */
  castle(): SimCastle;
  /** What the page calls another castle. */
  name(side: number): string;
}

export interface Game {
  readonly terrain: CollisionTables;
  /** View cells of the two palaces: from the game's start table when known, else the placeholders. */
  readonly anchors: CastleAnchors;
  /** The game's own castles (P8.5ef), or undefined with the placeholder castles. */
  readonly castles?: MatchCastles;
  readonly shots: ShotTables;
  /** Gravity of this match, 33..40 (aim.ts matchGravity). */
  readonly gravity: number;
  readonly match: Match;
  /** The side at the screen, whose orders the calls below give. Only a HotSeat match changes it. */
  me: number;
  /** Network match: where the player's orders go. */
  remote?: RemoteOrders;
  /** Names of the two people of a HotSeat match, by side. */
  readonly names?: readonly string[];
  /** HotSeat: the box between two turns is open. The clock stands still and no order is taken until takeTurn(). */
  handover: boolean;
  /** Weapon slots of the player that fire as soon as they point where they should. */
  readonly waiting: Set<number>;
  /** Shots fired per castle. */
  fired: number[];
  /** Text lines of what happened since the last freshEvents. */
  lines: string[];
  /** Called for every launch, and for every ball of a shot that comes down (the page's sounds, soundPlayer.ts). */
  onShot?: (shot: FiredShot) => void;
  /** Called for every event of the match, after onShot (the page's speech, speechPlayer.ts, and its 3D picture, battleStage.ts). */
  onEvent?: (e: SimEvent) => void;
  /** Called at the end of every tick. */
  onTick?: () => void;
  /** Whether the page shows the view from the chosen weapon; a page without other views leaves it out. */
  weaponView?: () => boolean;
  /** Called when the player presses fire at night, where nobody can shoot. */
  onNightShot?: () => void;
  /** Called when the turn has passed to `me` (HotSeat). */
  onTurn?: () => void;
}

/** A plan of the placeholder castle whose palace has its centre in a view cell. */
export function placeholderPlan([col, row]: readonly [number, number]): CastlePlan {
  // Castle type 0: x grows and z falls with the grid. The palace's centre is grid point (14, 10).
  return { start: { col: col - VIEW_CENTRE - 3, row: VIEW_CENTRE - 3 - row, type: 0 }, pieces: PLACEHOLDER_PIECES };
}

const setupFor = (plan: CastlePlan, side: number, level: number, kind: number): CastleSetup =>
  ({ ...plan, ...MATCH_START, ...freePlayRules(side, true), level, kind });

/** A new match on the given terrain. `castles` are the game's own layouts; bare anchors give placeholder castles. */
export function newGame(
  terrain: CollisionTables, shots: ShotTables, seed = 1,
  castles: CastleAnchors | MatchCastles = { human: HUMAN_ANCHOR, cpu: CPU_ANCHOR },
  wind: WindSetting = NO_WIND,
): Game {
  const real = 'anchors' in castles ? castles : undefined;
  const anchors = 'anchors' in castles ? castles.anchors : castles;
  const gravity = matchGravity(new Lcg(seed).next());
  return {
    terrain,
    anchors,
    ...(real && { castles: real }),
    shots,
    gravity,
    match: newMatch({
      chapter: PLAY_CHAPTER,
      level: PLAY_LEVEL,
      terrain,
      shots,
      gravity,
      wind: windTable(seed, wind),
      seed,
      castles: [
        setupFor(real?.human ?? placeholderPlan(anchors.human), HUMAN, 0, 0),
        setupFor(real?.cpu ?? placeholderPlan(anchors.cpu), CPU, CPU_LEVEL, 1),
      ],
    }),
    me: HUMAN,
    handover: false,
    waiting: new Set(),
    fired: [0, 0],
    lines: [],
  };
}

/** A match on a level chosen in the menu; `names` are the two people of a HotSeat match. The human is castle 0; the anchor of the CPU is the first enemy's palace. */
export function newLevelGame(
  terrain: CollisionTables, shots: ShotTables, seed: number, plan: LevelPlan, names?: readonly string[],
): Game {
  const { goals } = plan.rules;
  // The wind of the first stage blows for the whole match (0x40deaa).
  const { human, team, wind } = goals.records[0]!;
  const enemy = plan.castles.find((c) => team[c.side!] !== team[human]) ?? plan.castles[1]!;
  return {
    terrain,
    anchors: { human: palaceCell(plan.castles[0]!), cpu: palaceCell(enemy) },
    shots,
    gravity: plan.gravity,
    match: newMatch({
      chapter: goals.chapter, level: goals.level, terrain, shots, gravity: plan.gravity, castles: plan.castles, seed,
      wind: windTable(seed, wind),
      ...((plan.choice.kind === 'free' || plan.choice.kind === 'hotseat') && { mode: plan.choice.mode }), rules: plan.rules,
    }),
    me: HUMAN,
    ...(names && { names }),
    // A HotSeat match opens with the box of the first player (0x40e048).
    handover: names !== undefined,
    waiting: new Set(),
    fired: plan.castles.map(() => 0),
    lines: [],
  };
}

export const isOver = (g: Game): boolean => g.match.sim.over;
export const castleOf = (g: Game, side: number): SimCastle => g.match.sim.castles[side]!;

/** Standing cells of a side. */
export function cellsOf(g: Game, side: number): SimCell[] {
  return castleOf(g, side).cells.filter((c) => c !== undefined);
}

export const palaceOf = (g: Game, side: number): SimCell | undefined => cellsOf(g, side).find((c) => c.type === PALACE_TYPE);

/** View cell that holds the centre of a castle cell. */
export const viewCellOf = (cell: SimCell): [number, number] => worldToCell(...cellCentre(cell));

// ---- weapons ----

export interface WeaponView {
  slot: number;
  type: number;
  name: string;
  /** View cell of the weapon. */
  cell: [number, number];
  /** Why it cannot fire now, or undefined. */
  refusal: Refusal | undefined;
  /** Ticks until it is loaded. */
  reload: number;
}

/** The player's weapons in slot order. */
export function weaponsOf(g: Game, side = g.me): WeaponView[] {
  const castle = castleOf(g, side);
  return castle.weapons.flatMap((w, slot) => (w === undefined ? [] : [{
    slot,
    type: w.type,
    name: pieceName(w.type),
    cell: worldToCell(...weaponCentre(castle, w)),
    refusal: g.waiting.has(slot) ? 'turning' as const : fireRefusal(g.match.sim, side, slot),
    reload: w.state === WEAPON_STATE.reloading ? w.countdown : 0,
  }]));
}

/** The page's aim in the weapon's own steps. A weapon turns freely, but its elevation has narrow limits. */
function stepsOf(castle: SimCastle, w: SimWeapon, aim: Aim): { heading: number; elevation: number; power: number } {
  const a = clampAim(aim);
  const [low, high] = of(ELEVATION_RANGE, w.type);
  return {
    heading: headingStep(a.heading, castle.start.type),
    elevation: Math.min(high, Math.max(low, Math.round(a.elevation / 11))),
    power: a.power,
  };
}

/** Heading (1/4096 turns) and elevation steps a weapon will turn to for the page's aim. */
export function weaponSteps(g: Game, slot: number, aim: Aim, side = g.me): { heading: number; elevation: number } | undefined {
  const castle = castleOf(g, side), w = castle.weapons[slot];
  if (!w || w.flight) return undefined;
  const { heading, elevation } = stepsOf(castle, w, aim);
  return { heading: stepHeading(heading, castle.start.type), elevation };
}

/** Aim that a weapon really takes for the page's aim: whole steps, elevation within its limits. */
export function weaponAim(g: Game, slot: number, aim: Aim, side = g.me): Aim {
  const castle = castleOf(g, side);
  const w = castle.weapons[slot];
  if (w === undefined || w.flight) return clampAim(aim);
  const { heading, elevation, power } = stepsOf(castle, w, aim);
  return { heading: stepHeading(heading, castle.start.type), elevation: elevation * 11, power };
}

/** Where a weapon points at the moment. */
export function currentAim(g: Game, slot: number, side = g.me): Aim | undefined {
  const castle = castleOf(g, side);
  const w = castle.weapons[slot];
  if (w?.flight) return { heading: pageHeading(w.flight.heading), elevation: 0, power: POWER_MIN };
  return w && { ...barrel(castle, w), power: w.power };
}

/** The weapons in the order of the game's weapon list, newest first (0x237f493): the panel's rows and keys 1 to 8. */
export function weaponList(g: Game, side = g.me): WeaponView[] {
  const bySlot = new Map(weaponsOf(g, side).map((w) => [w.slot, w]));
  return castleOf(g, side).weaponOrder.flatMap((slot) => bySlot.get(slot) ?? []);
}

/**
 * The aim of the weapon's last shot. The Home key takes it as it stands (0x4104a9). The button "Zurücksetzen" keeps the
 * present elevation when the last shot's is empty, as before the first shot (0x45d2b0). Undefined for a zeppelin.
 */
export function lastShotAim(g: Game, slot: number, by: 'key' | 'button', side = g.me): Aim | undefined {
  const castle = castleOf(g, side);
  const w = castle.weapons[slot];
  if (w === undefined || w.flight) return undefined;
  const { heading, elevation, power } = w.lastShot;
  const keep = by === 'button' && elevation === NO_ELEVATION;
  return { ...barrel(castle, { ...w, heading, elevation: keep ? w.wantElevation : elevation }), power };
}

/** Path of a shot over the level: what the page draws and the sounds use. */
export type ShotPath = Pick<Flight, 'cells' | 'ticks' | 'end' | 'flagged'>;

/** A path with the ball's world position after every tick, the muzzle first. */
export interface TrackedPath extends ShotPath { readonly track: readonly Vec3[] }

/**
 * Path of a weapon's shot without the random turn of its balls, and without the buildings in its way. A zeppelin's bomb
 * falls from where it is; undefined when it has none.
 */
export function preview(g: Game, side: number, slot: number, aim?: Aim): TrackedPath | undefined {
  const castle = castleOf(g, side);
  const w = castle.weapons[slot];
  if (w === undefined || (w.flight && !w.flight.loaded)) return undefined;
  const aimed = aim ? { ...w, ...stepsOf(castle, w, aim) } : w;
  const ball = w.flight ? bombOf(w.flight, g.shots)
    : straightBall(g.shots, { type: w.type, from: muzzle(castle, aimed), ...barrel(castle, aimed), power: aimed.power });
  const cells = [worldToCell(ball.pos[0], ball.pos[2])];
  const track: Vec3[] = [ball.pos];
  const add = (at: Vec3): void => {
    track.push(at);
    const [col, row] = worldToCell(at[0], at[2]);
    const last = cells.at(-1)!;
    if (last[0] !== col || last[1] !== row) cells.push([col, row]);
  };
  const rec: ShotRecord = { prev: ball.pos, cur: ball.pos, hit: [0, 0, 0], flag: 0 };
  for (let ticks = 1; ; ticks++) {
    rec.prev = movePredicted(g.shots, ball, windAt(g.match.sim, g.match.sim.clock + ticks), g.gravity);
    rec.cur = ball.pos;
    const flag = collide(rec, g.terrain, 1);
    if ((flag & FLAG_OUT_OF_WORLD) !== 0) return { cells, track, ticks, end: 'left-view', flagged: false };
    add(flag === 0 ? ball.pos : rec.hit);
    if (flag !== 0) return { cells, track, ticks, end: 'hit', flagged: (flag & FLAG_HIT_BIT) !== 0 };
  }
}

/** Aim that brings a weapon's shot down nearest to a view cell, by trying powers (for scripted play). */
export function aimAt(g: Game, slot: number, target: readonly [number, number], side = g.me): Aim {
  return aimAtPoint(g, slot, target.map((v) => (v - VIEW_CENTRE + 0.5) * CELL) as [number, number], side);
}

/** Aim that brings a weapon's shot down nearest to a world point (x, z), at the weapon's highest elevation. */
export function aimAtPoint(g: Game, slot: number, to: readonly [number, number], side = g.me): Aim {
  const castle = castleOf(g, side);
  const w = castle.weapons[slot];
  if (w === undefined) throw new RangeError(`no weapon in slot ${slot}`);
  if (w.flight) return currentAim(g, slot, side)!; // it takes a course instead (flightControls.ts)
  const [x, z] = weaponCentre(castle, w);
  const heading = (Math.round((Math.atan2(to[0] - x, to[1] - z) / (2 * Math.PI)) * 4096) + 4096) % 4096;
  const elevation = of(ELEVATION_RANGE, w.type)[1] * 11;
  let best = { heading, elevation, power: POWER_MIN };
  let bestMiss = Infinity;
  const attempt = (power: number): void => {
    const aim = { heading, elevation, power };
    const path = preview(g, side, slot, aim)!;
    const end = path.track.at(-1)!;
    const miss = path.end === 'left-view' ? Infinity : Math.hypot(end[0] - to[0], end[2] - to[1]);
    if (miss < bestMiss) [best, bestMiss] = [aim, miss];
  };
  for (let power = 4; power <= POWER_MAX; power += 4) attempt(power);
  const near = best.power;
  for (const step of [-3, -2, -1, 1, 2, 3]) attempt(Math.min(POWER_MAX, Math.max(POWER_MIN, near + step)));
  return best;
}

// ---- orders of the player ----

/** `silent`: the game's menu ignores this refusal without a word or a sound. */
export interface OrderResult { ok: boolean; reason?: string; silent?: boolean }

/** What the page calls a castle: You, Ally, CPU; numbered when there are several. In HotSeat both have their names. */
export function sideName(g: Game, side: number): string {
  if (g.names) return g.names[side]!;
  if (g.remote) return side === g.me ? 'You' : g.remote.name(side);
  if (side === HUMAN) return 'You';
  const { castles } = g.match.sim;
  const kindOfSide = (i: number): string => (castles[i]!.team === castles[HUMAN]!.team ? 'Ally' : 'CPU');
  const same = castles.flatMap((_, i) => (i !== HUMAN && kindOfSide(i) === kindOfSide(side) ? [i] : []));
  return same.length > 1 ? `${kindOfSide(side)} ${same.indexOf(side) + 1}` : kindOfSide(side);
}

const REASONS: Readonly<Record<Refusal | 'turn', string>> = {
  over: 'The round is over.', lost: 'Your castle has fallen.', turn: 'Not your turn.', malformed: 'That order makes no sense.',
  mode: 'This level does not allow it.', 'unknown type': 'That cannot be bought.', limit: 'The castle is full.',
  'no place': 'No free place in the castle.', gold: 'Not enough gold.', missing: 'It is gone.', busy: 'It is being worked on.',
  intact: 'It is not damaged.', reloading: 'The weapon is reloading.', turning: 'The weapon is turning.',
  power: 'The power must be 1 to 255.', known: 'That is known already.', rain: 'Gunpowder does not fire in the rain.',
  flying: 'The zeppelin is still on its way.', 'no bomb': 'The zeppelin has no bomb on board.',
  night: 'Not at night.',
  'no tower': 'You need a Magierturm.', resting: 'Your magician is resting.', researching: 'Your magician is researching.',
  unlearnt: 'Your magician has not learnt that spell.', 'wrong queen': 'Only another queen grants that spell.',
  'bad target': 'Choose an enemy castle.', 'too early': 'It is too early to attack.', 'too late': 'The time for that is over in this match.',
  'not ready': 'Another research has to come first.', 'nothing to cancel': 'No research is running.',
  'not offered': 'The magician cannot learn that now.', 'nothing to learn': 'There is nothing left to learn.',
};

export const reasonText = (refusal: Refusal | 'turn'): string => REASONS[refusal];

const result = (refusal: Refusal | 'turn' | undefined): OrderResult =>
  (refusal === undefined ? { ok: true } : { ok: false, reason: REASONS[refusal] });

/** An order of the side at the screen. While the turn passes nobody gives any. */
function order(g: Game, o: Order): Refusal | 'turn' | undefined {
  if (g.remote) return g.remote.order(o);
  return g.handover ? 'turn' : orderInMatch(g.match, g.me, o);
}

/** The player's castle, with what orders on their way through the network will change. */
const comingCastle = (g: Game): SimCastle => g.remote?.castle() ?? castleOf(g, g.me);

/** Everything the player can buy, in a match what its level allows: buildings and weapons with their price. */
export function buildChoices(g?: Game): { type: number; cost: number; name: string }[] {
  const buildings = BUILDING_COSTS.filter((b) => price(b.type) !== undefined)
    .map((b) => ({ type: b.type, cost: b.cost, name: b.model.replace(/_z0\.7do$|\.7do$/, '') }));
  const weapons = Object.entries(WEAPON_NAMES).map(([type, name]) => ({ type: Number(type), cost: of(WEAPON_COST, Number(type)), name }));
  const all = [...buildings, ...weapons];
  if (g === undefined) return all;
  return g.match.sim.inputs.rules.action ? [] : all.filter((b) => allowed(g.match.sim, castleOf(g, g.me), b.type));
}

/** The player buys a building or weapon; it takes the free place nearest to the palace. A zeppelin needs none (0x40fa28). */
export function buy(g: Game, type: number): OrderResult {
  if (isOver(g)) return result('over');
  if (price(type) === undefined) return result('unknown type');
  const place = type === TYPE_ZEPPELIN ? [0, 0] as const : freePlace(comingCastle(g), type);
  if (place === undefined) return result('no place');
  return result(order(g, { k: 'build', type, b: place[0], c: place[1] }));
}

/** Any other order of the player. */
export const orderFor = (g: Game, o: Order): OrderResult => result(order(g, o));

/** Sets the player's tax: 0..80 percent in steps of 5. */
export const setTax = (g: Game, tax: number): OrderResult => result(order(g, { k: 'tax', tax }));

/** Raises or lowers the player's tax, within its limits. */
export function changeTax(g: Game, by: number): { result: OrderResult; tax: number } {
  const tax = Math.min(MAX_TAX, Math.max(0, comingCastle(g).tax + by));
  return { result: setTax(g, tax), tax };
}

/** Sends 1000 gold to another castle. It needs a Schatzkammer. */
export const giveGold = (g: Game, to: number): OrderResult => result(order(g, { k: 'give', to }));
/** The player puts a building or weapon with its grid corner at (b, c), with quarter turns. */
export function place(g: Game, type: number, b: number, c: number, turn = 0): OrderResult {
  return result(order(g, { k: 'build', type, b, c, turn }));
}

/** The player repairs a building as far as the gold goes. */
export const repairCell = (g: Game, cell: number): OrderResult => result(order(g, { k: 'repair', cell }));

/** What the Steinmetz repairs by himself: damage from 100 - `threshold` percent on, down to `keep` hundreds of gold. */
export const setAutoRepair = (g: Game, threshold: number, keep: number): OrderResult =>
  result(order(g, { k: 'autoRepair', threshold, keep }));

/** The player tears down a building, with the weapons on it. */
export function tearDownCell(g: Game, cell: number): OrderResult {
  const refusal = order(g, { k: 'demolish', cell });
  // A building that is being worked on stays, and the menu handler 0x45d5e0 says nothing (P8.3va).
  return refusal === 'busy' ? { ...result(refusal), silent: true } : result(refusal);
}

/** The player tears down a weapon; what it stands on stays, except its own platform. */
export function dismissWeapon(g: Game, slot: number): OrderResult {
  g.waiting.delete(slot);
  return result(order(g, { k: 'dismiss', slot }));
}

/** The player's zeppelin takes a course (flightControls.ts). */
export const steerZeppelin = (g: Game, o: SteerOrder): OrderResult => result(order(g, o));

/**
 * The weapon starts to turn as soon as the player changes its aim: the aim buttons write the wanted aim at once
 * (0x45c8be) and 0x423f10 turns the weapon a step per tick. A weapon that waits to fire keeps the aim it was fired
 * with, and a zeppelin is steered instead. A match on the network sends the aim with the shot (lanPlayer.ts).
 */
export function aimWeapon(g: Game, slot: number, aim: Aim): void {
  const castle = castleOf(g, g.me), w = castle.weapons[slot];
  if (g.remote || isOver(g) || g.waiting.has(slot) || w === undefined || w.flight) return;
  order(g, { k: 'aim', slot, ...stepsOf(castle, w, aim) });
}

/**
 * The player's weapon turns to the aim and fires once it points there. Refused while it reloads. A zeppelin takes a bomb
 * on board, or drops it.
 */
export function fireWeapon(g: Game, slot: number, aim: Aim): OrderResult {
  if (g.remote) return result(g.remote.fire(slot, aim));
  const castle = castleOf(g, g.me);
  const w = castle.weapons[slot];
  if (w === undefined) return result('missing');
  if (w.flight) return result(order(g, { k: 'fire', slot }));
  const refusal = order(g, { k: 'aim', slot, ...stepsOf(castle, w, aim) });
  if (refusal !== undefined) return result(refusal);
  const blocked = fireRefusal(g.match.sim, g.me, slot);
  if (blocked === 'night') g.onNightShot?.();
  if (blocked !== undefined && blocked !== 'turning') return result(blocked);
  g.waiting.add(slot);
  fireWaiting(g);
  return { ok: true };
}

function fireWaiting(g: Game): void {
  if (g.names && g.match.turn.current !== g.me) return; // the turn has just ended
  for (const slot of g.waiting) {
    const refusal = fireRefusal(g.match.sim, g.me, slot);
    if (refusal === 'turning') continue;
    g.waiting.delete(slot);
    if (refusal === undefined) order(g, { k: 'fire', slot });
    else {
      if (refusal === 'night') g.onNightShot?.();
      g.lines.push(`Your weapon did not fire: ${REASONS[refusal]}`);
    }
  }
}

// ---- the clock ----

export interface HitReport { target: number; damage: number; removed: boolean }

export interface FiredShot {
  weapon: number;
  /** Launch: the predicted path. Impact: the path the ball took. */
  flight: ShotPath;
  /** 'impact' for a ball that came down. Without a stage it is a whole shot, launch and impact (the page's free shot). */
  stage?: 'launch' | 'impact';
  /** Number of the shot: the launch and all its impacts share it. */
  id?: number;
  /** Who fired it. */
  side?: number;
  report: HitReport | null;
  /** The castle cell the shot struck: the last cell of its path, and the building's type. */
  struck?: { cell: [number, number]; type: number };
}

/**
 * Text of a hit and its blast with the total damage, seen from `side`; undefined without damage. `by` fired the shot.
 * A blast looks at the buildings of one castle only.
 */
export function hitText(
  hits: readonly LandedHit[], by: number | undefined, side: number, name: (side: number) => string,
): string | undefined {
  if (hits.length === 0) return undefined;
  const removed = hits.filter((h) => h.removed).length;
  const lost = removed === 0 ? '' : removed === 1 ? ', cell destroyed' : `, ${removed} cells destroyed`;
  const { target } = hits[0]!;
  const own = by === target ? 'own ' : '';
  const castle = target === side ? `your ${own}castle` : `${name(target)}'s ${own}castle`;
  return `hit ${castle} for ${hits.reduce((sum, h) => sum + h.damage, 0)}${lost}`;
}

/** What a shot did to something that flies, seen by the player `side`. */
export function airText(air: AirHit, side: number, name: (side: number) => string): string {
  const whose = air.owner === side ? 'your' : `${name(air.owner)}'s`;
  const effect = air.removed ? ' and shot it down' : air.damage > 0 ? ` for ${air.damage}` : ' without effect';
  return `hit ${whose} ${air.shape === SHAPE_TRANSPORTER ? 'gold transporter' : 'zeppelin'}${effect}`;
}

/**
 * Text of one event of the match for the log; undefined for events the log leaves out. `me` is the player whose own news
 * count, `reader` the one the hits speak to: nobody (-1) when two people read the same log.
 */
export function describeEvent(
  e: SimEvent, who: (side: number) => string = (side) => (side === HUMAN ? 'You' : 'CPU'), me = HUMAN, reader = me,
): string | undefined {
  switch (e.kind) {
    case 'landed':
      if (e.air) return `${who(e.side)} ${airText(e.air, reader, who)}.`;
      return `${who(e.side)} ${hitText(e.hit ? [e.hit, ...e.blast] : e.blast, e.side, reader, who) ?? 'shot missed'}.`;
    case 'explosion': {
      const text = hitText(e.blast, undefined, reader, who);
      return text && `An explosion ${text}.`;
    }
    case 'built':
      return e.side === me ? `${pieceName(e.type)} is ready.` : undefined;
    case 'researched':
      return e.side === me ? `${researchName(e.id)}: research done.` : undefined;
    case 'magic':
      if (e.what === 'cast') return `${who(e.side)} cast ${spellInfo(e.spell).name}.`;
      return e.what === 'learnt' && e.side === me ? `Your magician has learnt ${spellInfo(e.spell).name}.` : undefined;
    case 'lost':
      return e.side === reader ? undefined : `${who(e.side)} is beaten.`;
    case 'stage':
      return `Stage ${e.stage + 1} begins: you have new goals.`;
    case 'over':
      return 'Round over.';
    default:
      return undefined;
  }
}

/** Tells the page's listeners (sounds, speech, 3D picture) about one event of the match. Changes nothing in the sim. */
export function announce(g: Game, e: SimEvent): void {
  if (e.kind === 'launch') {
    g.fired[e.side] = (g.fired[e.side] ?? 0) + 1;
    const flight = g.onShot && preview(g, e.side, e.slot);
    if (flight) g.onShot!({ weapon: e.type, flight, stage: 'launch', id: e.shot, side: e.side, report: null });
  } else if (e.kind === 'landed') {
    const { hit } = e;
    const cells = e.trail.map(([col, row]): [number, number] => [col, row]);
    g.onShot?.({
      weapon: e.type,
      flight: { cells, ticks: e.ticks, end: e.end === 'left' ? 'left-view' : 'hit', flagged: e.flagged },
      stage: 'impact',
      id: e.shot,
      side: e.side,
      report: hit ? { target: hit.target, damage: hit.damage, removed: hit.removed } : null,
      ...(hit && { struck: { cell: cells.at(-1)!, type: hit.type } }),
    });
  }
  g.onEvent?.(e);
}

/** The person on turn has pressed Start in the box: the clock goes on (HotSeat). */
export function takeTurn(g: Game): void {
  g.handover = false;
}

/** HotSeat: hands the screen to the side on turn, once its turn has begun. */
function passTurn(g: Game): void {
  const { sim, turn } = g.match;
  if (g.names === undefined || sim.over || turn.current === g.me) return;
  g.me = turn.current;
  g.handover = true;
  // A weapon that had not finished turning does not fire in the other player's turn.
  g.waiting.clear();
  g.onTurn?.();
}

/** Runs the match for some ticks, up to a change of turn. The page calls it as time passes (sounds.ts TICK_SECONDS). */
export function tickGame(g: Game, ticks = 1): void {
  const { sim } = g.match;
  for (let i = 0; i < ticks && !sim.over && !g.handover; i++) {
    tickMatch(g.match);
    fireWaiting(g);
    for (const e of sim.events.splice(0)) {
      const line = describeEvent(e, (side) => sideName(g, side), g.me, g.names ? -1 : g.me);
      if (line !== undefined) g.lines.push(line);
      announce(g, e);
    }
    g.onTick?.();
    passTurn(g);
  }
}

/** Log lines since the last call. */
export const freshEvents = (g: Game): string[] => g.lines.splice(0);

export interface Status {
  /** Game ticks since the start. */
  tick: number;
  over: boolean;
  /** Text of the round result, empty while the round goes on. */
  result: string;
  cash: number;
  tax: number;
  people: number;
  /** Stage of the level, from 0. */
  stage: number;
  /** Values per castle, the player's first. */
  names: string[];
  /** HotSeat: whose turn it is and the seconds left of it. */
  turn?: { name: string; seconds: number };
  palaceHp: number[];
  cellsAlive: number[];
  weapons: number[];
  fired: number[];
}

function resultText(g: Game): string {
  if (!isOver(g)) return '';
  const lost = losers(g.match);
  // The game judges the side on turn alone: the other one is not told that it has won (P7.7).
  if (g.names) return `${g.names[g.me]} has ${lost.includes(g.me) ? 'lost' : 'won'}.`;
  if (g.remote) {
    const { castles } = g.match.sim;
    if (castles.every((c) => c.lost)) return 'No castle is left: a draw.';
    if (!lost.includes(g.me)) return 'Your castle is standing: you win.';
    return castles.some((c) => !c.lost && c.team === castles[g.me]!.team) ? 'Your castle fell, but your team wins.' : 'Your castle fell: you lose.';
  }
  if (levelNow(g.match.sim)) return lost.includes(HUMAN) ? 'You have lost.' : 'You have won.';
  if (lost.includes(HUMAN) && lost.includes(CPU)) return 'Both castles fell: a draw.';
  return lost.includes(CPU) ? 'Your castle is standing: you win.' : 'Your castle fell: the CPU wins.';
}

export function status(g: Game): Status {
  const each = <T>(value: (side: number) => T): T[] => g.match.sim.castles.map((_, side) => value(side));
  const { wealth, tax } = castleOf(g, g.me);
  return {
    tick: g.match.sim.clock,
    over: isOver(g),
    result: resultText(g),
    cash: wealth.gold + wealth.account,
    tax,
    people: wealth.people,
    stage: g.match.sim.stage,
    names: each((s) => sideName(g, s)),
    ...(g.names && { turn: { name: g.names[g.me]!, seconds: Math.ceil((turnEnd(g.match.turn.turn) - g.match.sim.clock) * TICK_SECONDS) } }),
    palaceHp: each((s) => palaceOf(g, s)?.durability ?? 0),
    cellsAlive: each((s) => cellsOf(g, s).length),
    weapons: each((s) => castleOf(g, s).weapons.filter((w) => w !== undefined).length),
    fired: [...g.fired],
  };
}
