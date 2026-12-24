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
  COUNTER_GROUP, GRID_COLS, GRID_EMPTY, GRID_ROWS, RUIN_BASE, clearRuin, emptyCastle, footprint, footprintTiles,
  type Castle, type CastleCell, type CastleWeapon, type CastleWorld, type RemovalEvent,
} from '../removal.js';
import { PEOPLE_PER_FARM } from '../removalLosses.js';
import { SINE, cdiv, type ShotTables, type Vec3 } from '../shotPhysics.js';
import { reshapeWalls } from '../walls.js';
import type { Ball } from './balls.js';
import { insert, STATE, type QueueRecord } from './queue.js';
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
  /** Set while the cell is being built (construction.ts). */
  construction?: Construction;
}

export interface CellRef { owner: number; cell: number }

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
  demolished: boolean;
  /** Memory of a computer castle's aim between shots. */
  track: AimTrack;
  /** Cell a computer castle aims at, and the one of its last shot. */
  target?: CellRef;
  lastOwner?: number;
}

export interface SimCastle extends Castle {
  readonly cells: (SimCell | undefined)[];
  readonly weapons: (SimWeapon | undefined)[];
  /** Live weapon slots, newest first (list head 0x237f493). */
  weaponOrder: number[];
  readonly start: CastleStart;
  /** Ground height of the castle, y down (word +2 at 0x237f478). */
  readonly ground: number;
  /** 0 for a person, else the level 1..10 of the computer (0x237f498). */
  readonly level: number;
  /** Player kind 0..2 (0x237f487): row of the income and shot gold tables. */
  readonly kind: number;
  /** Finished research, bits of 0x237f42c. */
  research: number;
  /** Most weapons the castle may have (0x237f497). */
  weaponCap: number;
  /** Slot in the level record (0..3). The list of castles leaves empty slots out and has the human first. */
  readonly side: number;
  /** Castles of one team are allies (0x2380a1c). */
  team: number;
  /** Income factor of the level record (0x2399930). */
  income: number;
  /** Tax in percent (0x237f4b0). */
  tax: number;
  /** Growth of the people (0x237f4aa, economy.ts). */
  growth: number;
  /** Buildings (bit = id) and weapons (bit = id - 0x22) the level lets the castle buy; undefined allows all. */
  buildMask?: number;
  weaponMask?: number;
  /** The gold transporter on its way to another castle. */
  gift?: { to: number; x: number; z: number };
  /** Minutes until the castle loses, 0 for none (turns.ts). */
  readonly limitMinutes: number;
  lost: boolean;
}

export interface OrderRecord extends QueueRecord {
  /** Grid corner and quarter turns of a build or weapon order. */
  b: number;
  c: number;
  turn: number;
  /** Repair: ticks since the last durability point. */
  count: number;
}
export interface LaunchRecord extends QueueRecord { from: Vec3; heading: number; elevation: number; power: number; shot: number }
export interface BallRecord extends QueueRecord {
  ball: Ball;
  /** Number of the shot; its balls share it. */
  shot: number;
  /** For the page only: view cells passed so far. Not part of the hash. */
  trail: [number, number][];
}
export type SimAction = OrderRecord | LaunchRecord | BallRecord;

export interface SimRules {
  /** Action mode: shots are free, there is no income and no building, and a castle without weapons loses. */
  readonly action: boolean;
  /** Most buildings per castle (0x2399978). */
  readonly buildingLimit: number;
  /** The level that is played: its records, one per stage, decide who wins (round.ts). */
  readonly goals?: { readonly chapter: number; readonly level: number; readonly records: readonly LevelRecord[] };
}

export interface SimInputs {
  readonly terrain: CollisionTables;
  readonly shots: ShotTables;
  readonly rules: SimRules;
  /** 33..40 (aim.ts matchGravity). */
  readonly gravity: number;
}

export interface LandedHit { target: number; type: number; x: number; z: number; size: number; damage: number; removed: boolean }

export type SimEvent =
  | { kind: 'built'; side: number; type: number }
  | { kind: 'launch'; side: number; type: number; slot: number; shot: number }
  | { kind: 'ball'; side: number; type: number; shot: number; at: Vec3 }
  | {
    kind: 'landed'; side: number; type: number; shot: number; trail: readonly (readonly [number, number])[];
    ticks: number; end: 'ground' | 'castle' | 'left'; flagged: boolean; at: Vec3; hit?: LandedHit;
  }
  | { kind: 'repaired'; side: number; cell: number }
  | { kind: 'removal'; what: RemovalEvent }
  | { kind: 'lost'; side: number }
  /** The human's team reached the next stage of the level. */
  | { kind: 'stage'; stage: number }
  | { kind: 'over'; losers: number[] };

export interface Sim extends CastleWorld {
  readonly castles: readonly SimCastle[];
  readonly inputs: SimInputs;
  /** Number of the next shot. */
  nextShot: number;
  over: boolean;
  /** Stage of the level that is played (0x2378c77). */
  stage: number;
  /** Gold owed between the slots of the level, [from][to] in hundreds, negative while owed (0x23998a4). */
  owed: number[][];
  /** What happened, oldest first. The reader may empty it. */
  events: SimEvent[];
  /** Range tables per weapon type: a function of the inputs, computed once. */
  readonly ranges: Map<number, RangeEntry>;
}

export interface CastleSetup {
  readonly start: CastleStart;
  /** Buildings and weapons as [type, b, c] on the castle's 32 x 24 grid. */
  readonly pieces: readonly (readonly [number, number, number])[];
  readonly level: number;
  readonly kind: number;
  readonly gold: number;
  readonly income: number;
  readonly tax: number;
  readonly people: number;
  readonly weaponCap: number;
  readonly research?: number;
  readonly limitMinutes?: number;
  /** Slot in the level record; without one the castle's place in the list. */
  readonly side?: number;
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
export function weaponCentre(castle: SimCastle, w: CastleWeapon): [number, number] {
  const half = footprint(w.type) / 2;
  return castleGridToWorld(castle.start, w.b + half, w.c + half);
}

export function cellCentre(cell: SimCell): [number, number] {
  return [cell.x + cell.size / 2, cell.z + cell.size / 2];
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
export function count(castle: Castle, type: number, pending = false): number {
  const group = COUNTER_GROUP[type]!;
  return castle.finished[group]! + (pending ? castle.building[group]! : 0);
}

/** Platform a weapon needs of its own, or undefined when it stands on a wall or tower. */
export function platformFor(type: number): number | undefined {
  if (footprint(type) !== 3) return undefined;
  return type < 0x26 ? PLATFORM_CATAPULT : PLATFORM_LARGE;
}

function firstFree(list: readonly unknown[], size: number): number {
  for (let i = 0; i < size; i++) if (list[i] === undefined) return i;
  throw new RangeError('castle is full');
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
  const index = firstFree(castle.cells, MAX_CELLS);
  castle.cells[index] = {
    type, b, c,
    flags: (construction ? CELL_BUILDING : 0) | ((turn & 3) << 12),
    durability: construction ? 0 : fullDurability(type),
    ...squareAt(castle.start, footprint(type), b, c),
    ...(construction && { construction }),
  };
  castle.cellOrder.unshift(index);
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

/** Power a new weapon starts with (0x4088c0): its range power, except for these. */
const FIRST_POWER: Readonly<Record<number, number>> = { 0x22: 38, 0x23: 40, 0x2b: 127, 0x2c: 127, 0x2e: 48 };

export function addWeapon(castle: SimCastle, type: number, b: number, c: number, rangePower: () => number): number {
  const slot = firstFree(castle.weapons, MAX_WEAPONS);
  const elevation = firstElevation(type);
  // It looks from its place at the middle of the map (0x409133..0x409181).
  const [x, z] = weaponCentre(castle, { type, b, c });
  const heading = cdiv(((castle.start.type + 1) * 1024 + direction(x, -z)) * 16, 91) % HEADING_STEPS;
  castle.weapons[slot] = {
    type, b, c, state: WEAPON_STATE.ready, countdown: 0, heading, wantHeading: heading, elevation, wantElevation: elevation,
    power: FIRST_POWER[type] ?? rangePower(), demolished: false, track: newTrack(),
  };
  castle.weaponOrder.unshift(slot);
  for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = slot;
  castle.liveWeapons += 1;
  return slot;
}

function newCastle(setup: CastleSetup, index: number, inputs: SimInputs, rangePower: (type: number) => number): SimCastle {
  const palace = setup.pieces.find(([type]) => type === TYPE_PALACE) ?? setup.pieces[0];
  const [, pb, pc] = palace ?? [0, GRID_ROWS / 2, GRID_COLS / 2];
  const [gx, gz] = castleGridToWorld(setup.start, pb + 1, pc + 1);
  const castle: SimCastle = {
    ...emptyCastle(),
    cells: [],
    weapons: [],
    weaponOrder: [],
    start: setup.start,
    ground: surfaceAt(inputs.terrain, gx, gz),
    level: setup.level,
    kind: setup.kind,
    research: setup.research ?? 0,
    weaponCap: setup.weaponCap,
    side: setup.side ?? index,
    team: setup.side ?? index,
    income: setup.income,
    tax: setup.tax,
    growth: 0,
    limitMinutes: setup.limitMinutes ?? 0,
    lost: false,
  };
  for (const [type, b, c] of setup.pieces) if (!isWeapon(type)) addCell(castle, type, b, c, 0);
  for (const cell of castle.cells) if (cell && cell.type < 0x0c) reshapeWalls(castle, cell.b, cell.c, false);
  for (const [type, b, c] of setup.pieces) {
    if (!isWeapon(type)) continue;
    const platform = platformFor(type);
    // The lists name the weapon only; the game's placement adds its platform.
    if (platform !== undefined) addCell(castle, platform, b, c, 0);
    addWeapon(castle, type, b, c, () => rangePower(type));
  }
  const { wealth } = castle;
  wealth.usesPots = setup.level > 0;
  if (wealth.usesPots) wealth.unassigned = setup.gold;
  else wealth.gold = setup.gold;
  wealth.peopleRoom = count(castle, TYPE_FARM) * PEOPLE_PER_FARM;
  wealth.people = Math.min(setup.people, wealth.peopleRoom);
  return castle;
}

export function newSim(
  setups: readonly CastleSetup[], inputs: SimInputs, seed: number, rangeOf: (type: number) => RangeEntry,
): Sim {
  const ranges = new Map<number, RangeEntry>();
  const rangePower = (type: number): number => {
    if (!ranges.has(type)) ranges.set(type, rangeOf(type));
    return ranges.get(type)!.power;
  };
  return {
    castles: setups.map((s, i) => newCastle(s, i, inputs, rangePower)),
    actions: [],
    statuePlayer: -1,
    clock: 0,
    attacker: 0,
    figures: 0,
    rng: new Lcg(seed),
    inputs,
    nextShot: 1,
    over: false,
    stage: 0,
    owed: [],
    events: [],
    ranges,
  };
}

/** Queue an action for `owner`. Orders carry bit 3 in their key, as in the game (removal.ts cancelActions). */
export function enqueue(sim: Sim, record: SimAction): void {
  insert(sim.actions as SimAction[], record);
}

export const isBall = (a: { state: number }): a is BallRecord => a.state === STATE.ball;
