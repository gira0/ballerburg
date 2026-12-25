// State of a real-time match (P8.3p; notes/P8.3p-real-time-match-core.md): castles on their own grids, the action
// queue, the clock and the random numbers. Everything in SimState decides later ticks and is part of the hash
// (hash.ts); SimInputs never changes during a match; `events` and `trail` are only for the page.

import { castleGridToWorld, CASTLE_CELL, type CastleStart } from '../castles.js';
import { surfaceAt, type CollisionTables } from '../collision.js';
import { Lcg } from '../computerOpponent.js';
import type { LevelRecord } from '../campaign/levelRecord.js';
import type { Construction } from '../construction.js';
import { HEADING_STEPS, newTrack, type AimTrack, type RangeEntry } from '../cpuAim.js';
import { fullDurability } from '../damage.js';
import { direction } from '../direction.js';
import {
  COUNTER_GROUP, GRID_COLS, FOOTPRINT, GRID_EMPTY, GRID_ROWS, RUIN_BASE, cellRecord, clearRuin, emptyCastle, footprint, footprintTiles, takeIndex,
  type Castle, type CastleCell, type CastleWeapon, type CastleWorld, type RemovalEvent,
} from '../removal.js';
import { PEOPLE_PER_FARM } from '../removalLosses.js';
import { NO_TARGET, type OldWeapon, type TargetRef } from '../cpuTargets.js';
import { SINE, cdiv, type ShotTables, type Vec3, type Wind } from '../shotPhysics.js';
import { reshapeWalls } from '../walls.js';
import type { AirHit } from './airTargets.js';
import type { Ball } from './balls.js';
import { freePlayRules, markFortification, newCpuMemory, type CastleRules, type CpuMemory } from './cpuState.js';
import type { Daytime } from './daytime.js';
import type { Fire } from './fires.js';
import { enterMap } from './impacts.js';
import type { Magic, SpellRecord } from './magic.js';
import { newTally, type Tally } from './tally.js';
import { insert, STATE, type QueueRecord } from './queue.js';
import { TYPE_ZEPPELIN, newFlight, type Flight } from './zeppelin.js';
import {
  BLOCK_TOP, ELEVATION_RANGE, MUZZLE, TYPE_ROCKET, TYPE_ROCKET_SPLIT, isWeapon, of,
} from './tables.js';

export const TYPE_PALACE = 0x1d;
export const TYPE_FARM = 0x12;
export const TYPE_POWDER_MILL = 0x15;
export const TYPE_TREASURY = 0x18;
export const TYPE_SUPERWEAPON = 0x11;
/** Walls, towers and gate: the types a small weapon can stand on. */
export const LAST_BLOCK = 0x0e;
/** Platform the game puts under a 3 x 3 weapon (0x406730): one kind for types 0x22..0x25, another for the rest. */
const PLATFORM_CATAPULT = 0x1f;
const PLATFORM_LARGE = 0x20;
/** Tile that a pending order keeps free (0x406730). */
export const TILE_RESERVED = 0xfe;

/** Bits 14 and 15 of a weapon's countdown word. */
export const WEAPON_STATE = { ready: 0, building: 1, reloading: 2, firing: 3 } as const;

/** Top two bits of a cell's second word (CastleCell.flags). */
export const CELL_BUILDING = 0x4000;
export const CELL_REPAIRING = 0xc000;

export interface SimCell extends CastleCell {
  /** World square of the footprint: lower corner and edge. */
  readonly x: number;
  readonly z: number;
  readonly size: number;
  /**
   * Type and turn on the map: what shots, blasts and fires go by. As ordered; a new wall shape does not change it, but
   * Mauerausbau does (research.ts).
   */
  shape: { type: number; turn: number };
  /** Set while the cell is being built (construction.ts). */
  construction?: Construction;
}

export interface SimWeapon extends CastleWeapon {
  /** WEAPON_STATE. */
  state: number;
  /** Reload ticks left. */
  countdown: number;
  /** Half degrees 0..719 from the castle's side, clockwise seen from above (cpuAim.ts stepHeading). */
  heading: number;
  wantHeading: number;
  /** Steps of 11/4096 turns. */
  elevation: number;
  wantElevation: number;
  /** 0..255. */
  power: number;
  /**
   * Aim and power of the last ball this weapon sent off (0x237ff10, 0x237ff0d; 0x425543), for the aim-back key and
   * button. A new weapon holds its first heading and power, with elevation 5, which is an empty field in the game.
   */
  lastShot: { heading: number; elevation: number; power: number };
  demolished: boolean;
  /** Memory of a computer castle's aim between shots. */
  track: AimTrack;
  /** What a computer castle aims at with it, and what its last shot aimed at (cpuTargets.ts). */
  target: TargetRef;
  lastTarget: TargetRef;
  /** Place of the target when the weapon got it (cpuTargets.ts). */
  aimedAt?: readonly [number, number] | undefined;
  /** Only for a zeppelin: it stands on no tile (zeppelin.ts). */
  flight?: Flight;
}

/** What a player sets for the automatic repair (0x237f434..0x237f441). */
export interface AutoRepair {
  /** Two bits per building type, 16 types to a word: 0 never, 3 first. */
  priority: [number, number, number];
  /** Repairs from 100 minus this percentage of damage on. */
  threshold: number;
  /** Hundreds of gold that stay untouched. */
  keep: number;
}

/** Nothing is repaired: a HotSeat match, where every castle has only its own turn. */
export const noAutoRepair = (): AutoRepair => ({ priority: [0, 0, 0], threshold: 100, keep: 5 });

/** Settings a match starts with (0x4a0510): everything alike, except for some types. */
export function startAutoRepair(action: boolean, computer = false): AutoRepair {
  return action
    ? { priority: [0x15555555, 0x40000000, 1], threshold: 100, keep: 0 }
    : { priority: [0x55555555, 0x44551554, 1], threshold: 100, keep: computer ? 0 : 5 };
}

/** A gold transporter: where it is and where it goes (x, z), the castle it goes to, and the damage it has taken. */
export interface Gift { to: number; x: number; z: number; goalX: number; goalZ: number; damage: number }

export interface SimCastle extends Castle {
  readonly cells: (SimCell | undefined)[];
  readonly weapons: (SimWeapon | undefined)[];
  /** Live weapon slots, newest first (list head 0x237f493). */
  weaponOrder: number[];
  /** What removed weapons left in their slots (cpuTargets.ts weaponValue). */
  readonly oldWeapons: (OldWeapon | undefined)[];
  readonly start: CastleStart;
  /** Height that shots must be below on each square of the map before its buildings are tested (impacts.ts). */
  readonly tops: Record<number, number>;
  /** Buildings in the order of that map, newest first (impacts.ts enterMap). */
  mapOrder: number[];
  /** Ground height of the castle, y down (word +2 at 0x237f478). */
  readonly ground: number;
  /** 0 for a person, else the level 1..10 of the computer (0x237f498). Falls to 0 with the palace (round.ts palaceFell). */
  level: number;
  /** `level` at the start, which the level record keeps (0x2399882). */
  readonly firstLevel: number;
  /** Player kind 0..2 (0x237f487): row of the income and shot gold tables. */
  readonly kind: number;
  /** Finished research, bits of 0x237f42c, and the id of the running one or 0 (0x237f4b1). */
  research: number;
  researching: number;
  /** What the level allows the castle. A person's build orders are not checked against it. */
  /** What it may buy and do; a level record replaces it (economy.ts applyLevel). */
  rules: CastleRules;
  /** What a computer castle remembers. */
  readonly cpu: CpuMemory;
  /** Most weapons the castle may have (0x237f497). */
  weaponCap: number;
  /** Slot in the level record (0..3). The list of castles leaves empty slots out and has the human first. */
  readonly side: number;
  /** Castles of one team are allies (0x2380a1c). */
  team: number;
  /** Income factor of the level record (0x2399930); spells change it for a while. */
  income: number;
  /** Tax in percent (0x237f4b0). */
  tax: number;
  /** Growth of the people (0x237f4aa, economy.ts). */
  growth: number;
  /** What the Steinmetz repairs by himself (autoRepair.ts); off until createSim sets the start values. */
  autoRepair: AutoRepair;
  /** The gold transporter on its way to another castle. */
  gift?: Gift;
  /** Minutes until the castle loses, 0 for none (turns.ts). */
  readonly limitMinutes: number;
  lost: boolean;
}

export interface OrderRecord extends QueueRecord {
  /** Grid corner and quarter turns of a build or weapon order. For a zeppelin's way: heading, and whether it flies. */
  b: number;
  c: number;
  turn: number;
  /** Repair: ticks since the last durability point. Cancelling a research: 1 when half the price comes back. */
  count: number;
}
export interface LaunchRecord extends QueueRecord { from: Vec3; heading: number; elevation: number; power: number; shot: number }
export interface BallRecord extends QueueRecord {
  ball: Ball;
  /** Number of the shot; its balls share it. */
  shot: number;
  /** Cell below the weapon that fired: the ball passes it. */
  readonly under: number;
  /** For the page only: view cells passed so far. Not part of the hash. */
  trail: [number, number][];
}
/**
 * What happens on the tick after its cause: a fire starts, a fallen building of type 0x10 or 0x15 explodes, or the ice of an
 * Eishauch comes down.
 */
export interface ImpactRecord extends QueueRecord {
  readonly at: Vec3;
  /** What was hit (collision.ts, FLAG_BUILDING in impacts.ts). */
  readonly flag: number;
}
export type SimAction = OrderRecord | LaunchRecord | BallRecord | ImpactRecord | SpellRecord;

export interface SimRules {
  /** Action mode: shots are free, there is no income and no building, and a castle without weapons loses. */
  readonly action: boolean;
  /** Most buildings per castle (0x2399978). */
  readonly buildingLimit: number;
  /** A person draws the spells in two steps (chapters 5 and from 7 on; spells.ts researchPool). */
  readonly stagedSpells?: boolean;
  /** The level that is played: its records, one per stage, decide who wins (round.ts). */
  readonly goals?: { readonly chapter: number; readonly level: number; readonly records: readonly LevelRecord[] };
}

export interface SimInputs {
  readonly terrain: CollisionTables;
  readonly shots: ShotTables;
  readonly rules: SimRules;
  /** 33..40 (aim.ts matchGravity). */
  readonly gravity: number;
  /** Wind of the match (wind.ts windTable); calm without it. */
  readonly wind?: readonly Wind[];
}

export interface LandedHit {
  target: number; type: number; x: number; z: number; size: number; damage: number; removed: boolean;
  /** Durability before the damage. */
  before?: number;
}

export type SimEvent =
  /** The Superwaffe is begun: everybody who has a pub hears of it. */
  | { kind: 'started'; side: number; type: number }
  | { kind: 'built'; side: number; type: number }
  | { kind: 'launch'; side: number; type: number; slot: number; shot: number }
  | { kind: 'ball'; side: number; type: number; shot: number; at: Vec3 }
  | {
    kind: 'landed'; side: number; type: number; slot: number; shot: number; trail: readonly (readonly [number, number])[];
    ticks: number; end: 'ground' | 'castle' | 'left' | 'shield' | 'air'; flagged: boolean; at: Vec3; hit?: LandedHit; air?: AirHit;
    blast: readonly LandedHit[];
  }
  /** Explosion of a fallen building, or falling ice; `type` as the hit types of impacts.ts. `by` gets the credit. */
  | { kind: 'explosion'; type: number; at: Vec3; blast: readonly LandedHit[]; by?: number }
  | { kind: 'repaired'; side: number; cell: number }
  | { kind: 'researched'; side: number; id: number }
  /** `by` is the player who caused it last; `fire` when a fire did. */
  | { kind: 'removal'; what: RemovalEvent; by: number; fire?: true }
  | { kind: 'lost'; side: number }
  /** A spell was learnt or cast, or started or ended. */
  | { kind: 'magic'; side: number; spell: number; what: 'learnt' | 'cast' | 'start' | 'end'; target?: number }
  /** Rain puts out the ordinary fires. */
  | { kind: 'extinguish' }
  /** The human's team reached the next stage of the level. */
  | { kind: 'stage'; stage: number }
  | { kind: 'over'; losers: number[] };

export interface Sim extends CastleWorld {
  readonly castles: readonly SimCastle[];
  readonly inputs: SimInputs;
  /** Time of day (daytime.ts). */
  day: Daytime;
  /** Burning fires, newest first (list head 0x534e9e). */
  fires: Fire[];
  /** Magicians, running spell effects and weather (magic.ts). */
  magic: Magic;
  /** Number of the next shot. */
  nextShot: number;
  over: boolean;
  /** Stage of the level that is played (0x2378c77). */
  stage: number;
  /** Minutes in which computer castles do not attack; 0 once somebody has (0x2399984, truce.ts). */
  truce: number;
  /** Gold owed between the slots of the level, [from][to] in hundreds, negative while owed (0x23998a4). */
  owed: number[][];
  /** What happened, oldest first. The reader may empty it. */
  events: SimEvent[];
  /** Counters for the score. They decide nothing in the match and are not part of the hash. */
  readonly tally: Tally;
  /** Range tables per weapon type: a function of the inputs, computed once. */
  readonly ranges: Map<number, RangeEntry>;
}

export interface CastleSetup {
  readonly start: CastleStart;
  /** Buildings and weapons as [type, b, c, quarter turns] on the castle's 32 x 24 grid. */
  readonly pieces: readonly (readonly [type: number, b: number, c: number, turn?: number])[];
  readonly level: number;
  readonly kind: number;
  readonly gold: number;
  readonly income: number;
  readonly tax: number;
  readonly people: number;
  readonly weaponCap: number;
  readonly research?: number;
  /** Defaults to the rules of a Taktik match (cpuState.ts). */
  readonly rules?: CastleRules;
  readonly limitMinutes?: number;
  /** The queen the castle serves, 0..3 (spells.ts Queen). */
  readonly queen?: number;
  /** Castles of one team are allies; by default every castle is its own team. A level record decides instead. */
  readonly team?: number;
  /** Spells the level allows (0x239995c); by default all of a free match. */
  readonly spells?: number;
  /** Seconds at the start in which the castle can neither fire nor cast. */
  readonly magicDelay?: number;
  /** Slot in the level record; without one the castle's place in the list. */
  readonly side?: number;
  /** Numbers its cells and weapons as the game does at the start of a level: from the last index down. Otherwise from 0 up. */
  readonly lastIndexFirst?: boolean;
}

// ---- places ----

/** World square of a footprint whose grid corner is (b, c). */
export function squareAt(start: CastleStart, size: number, b: number, c: number): { x: number; z: number; size: number } {
  // The castle type turns the grid, so the lower world corner is not always the grid corner.
  const [x0, z0] = castleGridToWorld(start, b, c);
  const [x1, z1] = castleGridToWorld(start, b + size, c + size);
  return { x: Math.min(x0, x1), z: Math.min(z0, z1), size: size * CASTLE_CELL };
}

/** Cell of a castle whose footprint holds the world point (x, z). */
export function cellAtWorld(castle: SimCastle, x: number, z: number): number | undefined {
  const [ox, oz] = castleGridToWorld(castle.start, 0, 0);
  const [ux, uz] = castleGridToWorld(castle.start, 1, 0);
  const [vx, vz] = castleGridToWorld(castle.start, 0, 1);
  const dx = x - ox, dz = z - oz;
  const area = CASTLE_CELL * CASTLE_CELL;
  const b = Math.floor((dx * (ux - ox) + dz * (uz - oz)) / area);
  const c = Math.floor((dx * (vx - ox) + dz * (vz - oz)) / area);
  if (b < 0 || b >= GRID_ROWS || c < 0 || c >= GRID_COLS) return undefined;
  const index = castle.cellGrid[b * GRID_COLS + c]!;
  return castle.cells[index] === undefined ? undefined : index;
}

/** Centre (x, z) of a weapon (0x41efb0 without a heading). */
export function weaponCentre(castle: SimCastle, w: CastleWeapon & Pick<SimWeapon, 'flight'>): [number, number] {
  if (w.flight) return [w.flight.pos[0], w.flight.pos[2]];
  const half = footprint(w.type) / 2;
  return castleGridToWorld(castle.start, w.b + half, w.c + half);
}

export function cellCentre(cell: Pick<SimCell, 'x' | 'z' | 'size'>): [number, number] {
  return [cell.x + cell.size / 2, cell.z + cell.size / 2];
}

/** Entry of the target list whose second word the game reads as cell 0xff. */
const PAST_THE_CELLS = 3;

/**
 * Middle of the cell that a target names (0x41f420). A removed cell counts as one tile at its old place. A weapon that
 * lost its last target reads cell 0xff, which is past the 200 records, in the list of targets of that castle.
 */
export function recordCentre(castle: SimCastle, index: number): [number, number] {
  const cell = castle.cells[index];
  if (cell) return cellCentre(cell);
  if (index === (NO_TARGET & 0xff)) {
    const { score, count } = castle.cpu.targets.list[PAST_THE_CELLS]!;
    const word = (count << 8) | score;
    const half = (FOOTPRINT[word >> 10] ?? 0) / 2;
    return castleGridToWorld(castle.start, (word & 0x1f) + half, ((word >> 5) & 0x1f) + half);
  }
  const { b, c } = cellRecord(castle, index);
  return castleGridToWorld(castle.start, b + 1 / 2, c + 1 / 2);
}

/** Heading of a weapon in 1/4096 turns and its elevation (0x406c10). */
export function barrel(castle: SimCastle, w: SimWeapon): { heading: number; elevation: number } {
  return { heading: (castle.start.type * 1024 - ((w.heading * 91) >> 4)) & 0xfff, elevation: w.elevation * 11 };
}

/** Start point of a weapon's shot (0x41efb0, 0x406c10). */
export function muzzle(castle: SimCastle, w: SimWeapon): Vec3 {
  const [x, z] = weaponCentre(castle, w);
  const below = castle.cells[castle.cellGrid[w.b * GRID_COLS + w.c]!];
  const [height, ahead] = of(MUZZLE, w.type);
  const { heading } = barrel(castle, w);
  return [
    x + ((SINE[heading]! * ahead) >> 12),
    castle.ground - (below ? BLOCK_TOP[below.type] ?? 0 : 0) + height,
    z + ((SINE[(heading + 0x400) & 0xfff]! * ahead) >> 12),
  ];
}

// ---- pieces ----

export const isComputer = (castle: SimCastle): boolean => castle.level > 0;

/** Buildings of a type, 0x4210e0. Walls, towers and other groups share one count. */
export function count(castle: Pick<Castle, 'finished' | 'building'>, type: number, pending = false): number {
  const group = COUNTER_GROUP[type]!;
  return castle.finished[group]! + (pending ? castle.building[group]! : 0);
}

/** Platform a weapon needs of its own, or undefined when it stands on a wall or tower. */
export function platformFor(type: number): number | undefined {
  if (footprint(type) !== 3) return undefined;
  return type < 0x26 ? PLATFORM_CATAPULT : PLATFORM_LARGE;
}

function newIndex(list: readonly unknown[], freed: number[], size: number): number {
  const index = takeIndex(list, freed, size);
  if (index === undefined) throw new RangeError('castle is full');
  return index;
}

export const MAX_CELLS = 200;
export const MAX_WEAPONS = RUIN_BASE;

/** Takes the ruins off a footprint, which makes room for a new piece. */
export function clearRuins(castle: Castle, tiles: readonly number[]): void {
  for (const t of tiles) {
    const v = castle.weaponGrid[t]!;
    if (v >= RUIN_BASE && v !== GRID_EMPTY && v !== TILE_RESERVED) clearRuin(castle, v - RUIN_BASE);
  }
}

/** Puts a cell on the grid. With `construction` it is a site, else it stands with full durability. */
export function addCell(
  castle: SimCastle, type: number, b: number, c: number, turn: number, construction?: Construction,
): number {
  const index = newIndex(castle.cells, castle.freedCells, MAX_CELLS);
  const cell: SimCell = {
    type, b, c,
    flags: (construction ? CELL_BUILDING : 0) | ((turn & 3) << 12),
    durability: construction ? 0 : fullDurability(type),
    ...squareAt(castle.start, footprint(type), b, c),
    shape: { type, turn: (castle.start.type + turn) & 3 },
    ...(construction && { construction }),
  };
  castle.cells[index] = cell;
  enterMap(castle, index);
  castle.cellOrder.unshift(index);
  markFortification(castle.cpu.marks, type, b, c);
  for (const t of footprintTiles(type, b, c)) castle.cellGrid[t] = index;
  const counter = construction ? castle.building : castle.finished;
  counter[COUNTER_GROUP[type]!]! += 1;
  if (type === TYPE_SUPERWEAPON) castle.liveWeapons += 1;
  else if (type <= TYPE_PALACE && type !== 0x10) castle.liveBuildings += 1;
  return index;
}

/** Elevation step a new weapon starts with (0x408f14, as newWeaponElevation in shotPhysics.ts). */
function firstElevation(type: number): number {
  const wanted = type === TYPE_ROCKET || type === TYPE_ROCKET_SPLIT ? 70 : 38;
  const [low, high] = of(ELEVATION_RANGE, type);
  return Math.min(high, Math.max(low, wanted));
}

/** The elevation that an empty field of the game's aim word stands for (the field holds elevation - 5). */
export const NO_ELEVATION = 5;

/** Power a new weapon of a person starts with (0x408fbe): its range power, except for these. A computer castle's has none. */
const FIRST_POWER: Readonly<Record<number, number>> = { 0x22: 38, 0x23: 40, 0x2b: 127, 0x2c: 127, 0x2e: 48 };

/** Adds a zeppelin over the palace. The tile it was ordered for does not matter. */
export function addZeppelin(castle: SimCastle, terrain: CollisionTables): number {
  const slot = newIndex(castle.weapons, castle.freedWeapons, MAX_WEAPONS);
  castle.weapons[slot] = {
    type: TYPE_ZEPPELIN, b: 0, c: 0, state: WEAPON_STATE.ready, countdown: 0, heading: 0, wantHeading: 0, elevation: 0,
    wantElevation: 0, power: 0, lastShot: { heading: 0, elevation: NO_ELEVATION, power: 0 },
    demolished: false, track: newTrack(), target: NO_TARGET, lastTarget: NO_TARGET,
    flight: newFlight(castle, terrain),
  };
  castle.weaponOrder.unshift(slot);
  castle.liveWeapons += 1;
  return slot;
}

export function addWeapon(castle: SimCastle, type: number, b: number, c: number, rangePower: () => number): number {
  const slot = newIndex(castle.weapons, castle.freedWeapons, MAX_WEAPONS);
  const elevation = firstElevation(type);
  // It looks from its place at the middle of the map (0x409133..0x409181).
  const [x, z] = weaponCentre(castle, { type, b, c });
  const turned = cdiv(((castle.start.type + 1) * 1024 + direction(x, -z)) * 16, 91);
  // One full turn is taken off at most, so 720 itself can stand here.
  const heading = turned < HEADING_STEPS ? turned : turned - HEADING_STEPS;
  const power = isComputer(castle) ? 0 : FIRST_POWER[type] ?? rangePower();
  castle.weapons[slot] = {
    type, b, c, state: WEAPON_STATE.ready, countdown: 0, heading, wantHeading: heading, elevation, wantElevation: elevation,
    power, lastShot: { heading, elevation: NO_ELEVATION, power }, demolished: false, track: { ...newTrack(), step: heading },
    target: NO_TARGET, lastTarget: NO_TARGET,
  };
  castle.weaponOrder.unshift(slot);
  for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = slot;
  castle.liveWeapons += 1;
  return slot;
}

/** What a piece becomes in a castle that knows Mauerausbau (0x40868a). */
function strengthened(type: number, research: number): number {
  if ((research & KNOWS_WALLS) === 0) return type;
  return type < LARGE_WALLS ? type + LARGE_WALLS : type === TYPE_TOWER ? TYPE_LARGE_TOWER : type;
}
const KNOWS_WALLS = 2, LARGE_WALLS = 6, TYPE_TOWER = 0x0c, TYPE_LARGE_TOWER = 0x0d;

/** The game's free lists (0x412710): the last entry is taken first, so the first cell is 199 and the first weapon 12. */
const freeEntries = (size: number): number[] => Array.from({ length: size }, (_, i) => i);

function newCastle(setup: CastleSetup, owner: number, inputs: SimInputs, rangePower: (type: number) => number): SimCastle {
  const palace = setup.pieces.find(([type]) => type === TYPE_PALACE) ?? setup.pieces[0];
  const [, pb, pc] = palace ?? [0, GRID_ROWS / 2, GRID_COLS / 2];
  const [gx, gz] = castleGridToWorld(setup.start, pb + 1, pc + 1);
  const castle: SimCastle = {
    ...emptyCastle(),
    cells: [],
    weapons: [],
    weaponOrder: [],
    freedCells: setup.lastIndexFirst ? freeEntries(MAX_CELLS) : [],
    freedWeapons: setup.lastIndexFirst ? freeEntries(MAX_WEAPONS) : [],
    oldWeapons: [],
    start: setup.start,
    tops: {},
    mapOrder: [],
    ground: surfaceAt(inputs.terrain, gx, gz),
    level: setup.level,
    firstLevel: setup.level,
    kind: setup.kind,
    research: setup.research ?? 0,
    researching: 0,
    rules: { ...(setup.rules ?? freePlayRules(owner).rules) },
    cpu: newCpuMemory(owner),
    weaponCap: setup.weaponCap,
    side: setup.side ?? owner,
    team: setup.team ?? setup.side ?? owner,
    income: setup.income,
    tax: setup.tax,
    growth: 0,
    autoRepair: noAutoRepair(),
    limitMinutes: setup.limitMinutes ?? 0,
    lost: false,
  };
  for (const [type, b, c, turn = 0] of setup.pieces) if (!isWeapon(type)) addCell(castle, strengthened(type, castle.research), b, c, turn);
  for (const cell of castle.cells) if (cell && cell.type < 0x0c) reshapeWalls(castle, cell.b, cell.c, false);
  for (const [type, b, c, turn = 0] of setup.pieces) {
    if (!isWeapon(type)) continue;
    if (type === TYPE_ZEPPELIN) {
      addZeppelin(castle, inputs.terrain);
      continue;
    }
    const platform = platformFor(type);
    // The lists name the weapon only; the game's placement adds its platform.
    if (platform !== undefined) addCell(castle, platform, b, c, turn);
    addWeapon(castle, type, b, c, () => rangePower(type));
  }
  const { wealth } = castle;
  wealth.usesPots = setup.level > 0;
  if (wealth.usesPots) wealth.unassigned = setup.gold;
  else wealth.gold = setup.gold;
  wealth.peopleRoom = count(castle, TYPE_FARM) * PEOPLE_PER_FARM;
  // More than there is room for: the rest leaves on tick 1 (tickPeople).
  wealth.people = setup.people;
  return castle;
}

export function newSim(
  setups: readonly CastleSetup[], inputs: SimInputs, seed: number, rangeOf: (type: number) => RangeEntry,
): Omit<Sim, 'magic'> {
  const ranges = new Map<number, RangeEntry>();
  const rangePower = (type: number): number => {
    if (!ranges.has(type)) ranges.set(type, rangeOf(type));
    return ranges.get(type)!.power;
  };
  const castles = setups.map((s, owner) => newCastle(s, owner, inputs, rangePower));
  return {
    castles,
    actions: [],
    // The only write is a ball's tick (0x40a4f5): before the first shot a falling Statue strikes castle 0.
    statuePlayer: 0,
    clock: 0,
    attacker: 0,
    figures: 0,
    rng: new Lcg(seed),
    inputs,
    day: { clock: 0, night: false },
    fires: [],
    nextShot: 1,
    over: false,
    stage: 0,
    truce: castles[0]?.rules.spellMinutes ?? 0,
    owed: [],
    events: [],
    tally: newTally(setups.length),
    ranges,
  };
}

/** Queue an action for `owner`. Orders carry bit 3 in their key, as in the game (removal.ts cancelActions). */
export function enqueue(sim: Sim, record: SimAction): void {
  insert(sim.actions as SimAction[], record);
}

export const isBall = (a: { state: number }): a is BallRecord => a.state === STATE.ball;
