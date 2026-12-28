// Removal cascade of castle cells and weapons (P8.3lcb; notes/P8.3lcb-removal-cascade-port.md).
//   removeCell    0x405c20  a building and every weapon on its footprint; leaves a ruin
//   removeWeapon  0x406220  a weapon and, when it is 3 x 3, the platform cell below it (without a ruin)
//   damageCell    0x4059dc..0x405bd9, 0x403c6a..0x403d38  durability, removal and the below-half rule
// Checked against the original functions run in an emulator (tools_src/removal_port_vectors.py), not in play.
// Neighbouring wall pieces pick a new shape (walls.ts); gold and people go with a building (removalLosses.ts).
// Not ported (the caller sees the removed cells in the report): speech, models, the object map, the UI selection.

import { Lcg } from './computerOpponent.js';
import { applyDamage, isBelowHalfDurability } from './damage.js';
import { loseWithBuilding, NO_WEALTH, type LossEvent, type Wealth } from './removalLosses.js';
import { reshapeWalls } from './walls.js';

/** Castle grid: 32 rows (`b`) of 24 columns (`c`), one byte per tile (0x2380104 cells, 0x2380404 weapons). */
export const GRID_ROWS = 32;
export const GRID_COLS = 24;
export const GRID_EMPTY = 0xff;
/** Weapon grid values below this are weapon slots; `RUIN_BASE + i` is ruin i. */
export const RUIN_BASE = 0x0d;
export const RUIN_SLOTS = 30;

/** Footprint edge per type 0..0x35, signed bytes at 0x536480. */
export const FOOTPRINT_TABLE_VA = 0x536480;
export const FOOTPRINT: readonly number[] = [
  1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 1, 3, 2, 2, 2, 2, 2, 2, 2, 4, 2, 4, 2, 4, 4, 3, 3, 4,
  3, 3, 3, 3, 3, 3, 3, 3, 3, 1, 1, 3, 1, 1, 1, 3, 3, 1, 4, 4,
];

/** Counter group per cell type 0..0x21, bytes at 0x536520. */
export const COUNTER_GROUP_TABLE_VA = 0x536520;
export const COUNTER_GROUP: readonly number[] = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 17, 17, 15, 5, 6, 7, 8, 9, 17, 10, 11, 12, 13, 14, 16, 17, 17, 17, 17,
];
export const COUNTER_GROUPS = 18;

/** Walls (0..11), towers (12, 13) and type 14: their removal changes the walls next to them (0x406162). */
const LAST_WALL_NEIGHBOUR = 0x0e;
const TYPE_CRATER = 0x10;
const TYPE_SUPERWEAPON = 0x11;
const TYPE_POWDER_MILL = 0x15;
const TYPE_STATUE = 0x1c;
const LAST_COUNTED_TYPE = 0x1d;
const FIRST_PLATFORM_TYPE = 0x1f;
const TYPE_ZEPPELIN = 0x34;
const TYPE_TRANSPORTER = 0x35;

/** Statue: five draws of 10 durability among the cell types of the mask, and a timer of 4 (0x405ce4..0x405e0b). */
const STATUE_DRAWS = 5;
const STATUE_DAMAGE = 10;
const STATUE_TYPE_MASK = 0xf7c0000;
export const STATUE_TIMER = 4;

export interface CastleCell {
  type: number;
  b: number;
  c: number;
  /** Second word of the record; the top two bits are 01 while the cell is under construction. */
  flags: number;
  durability: number;
  /** Byte +5 is 1: its owner is tearing it down (0x4070c0). Nothing is lost with it then. */
  demolished?: boolean;
}

/** Record of a removed cell: type 0 (0x4133bd), the rest as it was. */
export interface OldCell {
  readonly cell: CastleCell;
  /** The cell after it in the list, or 0xff. */
  readonly next: number;
  /** First cell of the list just before the removal, maybe the cell itself. */
  readonly head: number;
}

export interface CastleWeapon {
  type: number;
  b: number;
  c: number;
  /** Its owner is tearing it down. */
  demolished?: boolean;
}

export interface Ruin {
  type: number;
  b: number;
  c: number;
  /** `flags` of the removed cell. */
  flags: number;
}

/** The castle of one player. Counters are bytes and wrap like the game's. */
export interface Castle {
  /** Cell records by index (0..199). */
  readonly cells: (CastleCell | undefined)[];
  /** Live cell indices in the game's list order (head 0x237f48c). The Statue draws from it. */
  cellOrder: number[];
  /** Weapon records by slot (0..12). */
  readonly weapons: (CastleWeapon | undefined)[];
  readonly ruins: (Ruin | undefined)[];
  /** Live ruin indices, newest first. */
  ruinOrder: number[];
  /** Free ruin indices, next one first. */
  ruinFree: number[];
  /** Indices of removed cells and weapons; the last one is the next to be used (lists 0x237f48d, 0x237f494). */
  readonly freedCells: number[];
  readonly freedWeapons: number[];
  /** What removed cells left in their records, by index. A computer castle can still read it (cellRecord). */
  readonly oldCells: (OldCell | undefined)[];
  readonly cellGrid: Uint8Array;
  readonly weaponGrid: Uint8Array;
  /** 0x237f48e: buildings finished or under construction, without types 0x10, 0x11 and above 0x1d. */
  liveBuildings: number;
  /** 0x237f495: weapons finished or under construction; the Superwaffe building (0x11) counts here too. */
  liveWeapons: number;
  /** 0x237f4a7: a transporter (type 0x35) is under way. */
  transporter: boolean;
  /** Cells per counter group: finished (0x237f4b6 + 2 * group) and under construction (+ 1). */
  readonly finished: Uint8Array;
  readonly building: Uint8Array;
  /** 0x2380a1a: effect timer, shared with two spells. */
  timer: number;
  /** Gold and people. */
  readonly wealth: Wealth;
}

/** Action record (64 bytes in the game): an order or a shot waiting for its time. */
export interface CastleAction {
  /** 0 building order, 1 weapon order, others change no counter. */
  state: number;
  /** Owner in bits 0..2, bit 3 for construction orders; bit 6 protects the record. */
  key: number;
  /** Cell index or weapon slot. */
  index: number;
  type: number;
  owner: number;
}

export interface CastleWorld {
  readonly castles: readonly Castle[];
  actions: CastleAction[];
  /**
   * 0x2378c70: the player whose castle a destroyed Statue damages. It is the player of the last processed shot
   * action, not the Statue's owner (open: P4.19e). Values outside 0..3 switch the Statue's effect off.
   */
  statuePlayer: number;
  /** 0x2378c54: the game clock in ticks. The Statue seeds its random draws with it. */
  clock: number;
  /** 0x23b4300 & 7: the player who causes the removal. */
  attacker: number;
  /**
   * Word 0x2399944 of the level record: with 1 in its top two bits, the rest is a player whose lost people the
   * attacker loses as well. Undefined when the level has no such rule.
   */
  sharedLossPlayer?: number;
  /** Used entries (0..255) of the table 0x2397920 of people walking about. */
  figures: number;
  /** 0x53c3b8: the game's random state. A Statue seeds it with the clock; people who leave draw from it too. */
  rng: Lcg;
}

/** What a removal did, in the game's order. */
export type RemovalEvent =
  | { kind: 'cell'; owner: number; cell: number; type: number; demolished?: true }
  /** `left` is the owner's weapon counter before the removal. With `demolished` the owner tore it down. */
  | { kind: 'weapon'; owner: number; slot: number; type: number; left: number; demolished?: true }
  | { kind: 'ruin'; owner: number; ruin: number; type: number }
  /** A lightning bolt strikes a cell (0x4496a0): the picture of Blitz, Gewitter and a falling Statue. */
  | { kind: 'bolt'; owner: number; type: number; b: number; c: number }
  | LossEvent
  /** The cell explodes on the next tick (sim.ts queueExplosion): types 0x10 and 0x15 only. */
  | { kind: 'effect'; owner: number; cell: number; type: number; b: number; c: number };

export function emptyCastle(): Castle {
  return {
    cells: [],
    cellOrder: [],
    weapons: [],
    ruins: [],
    ruinOrder: [],
    ruinFree: Array.from({ length: RUIN_SLOTS }, (_, i) => i),
    freedCells: [],
    freedWeapons: [],
    oldCells: [],
    cellGrid: new Uint8Array(GRID_ROWS * GRID_COLS).fill(GRID_EMPTY),
    weaponGrid: new Uint8Array(GRID_ROWS * GRID_COLS).fill(GRID_EMPTY),
    liveBuildings: 0,
    liveWeapons: 0,
    transporter: false,
    finished: new Uint8Array(COUNTER_GROUPS),
    building: new Uint8Array(COUNTER_GROUPS),
    timer: 0,
    wealth: NO_WEALTH(),
  };
}

/** Index for a new cell or weapon: the one that was freed last, else the first unused one. Undefined when all are taken. */
export function takeIndex(list: readonly unknown[], freed: number[], size: number): number | undefined {
  const last = freed.pop();
  if (last !== undefined) return last;
  for (let i = 0; i < size; i++) if (list[i] === undefined) return i;
  return undefined;
}

const dec = (v: number): number => (v - 1) & 0xff;

export function footprint(type: number): number {
  return FOOTPRINT[type] ?? 0;
}

/** Grid offsets of the tiles a type covers from corner (b, c), row by row. */
export function footprintTiles(type: number, b: number, c: number): number[] {
  const n = footprint(type);
  const tiles: number[] = [];
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) tiles.push((b + row) * GRID_COLS + c + col);
  return tiles;
}

/** Types that count in `liveBuildings`. */
function isCountedBuilding(type: number): boolean {
  return type <= LAST_COUNTED_TYPE && type !== TYPE_CRATER && type !== TYPE_SUPERWEAPON;
}

export function isUnderConstruction(cell: CastleCell): boolean {
  return (cell.flags & 0xc000) === 0x4000;
}

function castleOf(w: CastleWorld, owner: number): Castle {
  const castle = w.castles[owner];
  if (castle === undefined) throw new RangeError(`no castle ${owner}`);
  return castle;
}

/**
 * Cancel the action records of one cell (key `owner | 8`) or weapon (key `owner`), 0x4077d0. As in the game, a
 * cancelled order lowers the live count although the removal lowers it again, and removing cell k also cancels a
 * weapon order for slot k, because weapon orders carry `owner | 8` as well.
 */
export function cancelActions(w: CastleWorld, key: number, index: number): void {
  w.actions = w.actions.filter((a) => {
    if ((a.key & 0x3f) !== key || a.index !== index || (a.key & 0x40) !== 0) return true;
    const castle = castleOf(w, a.owner);
    if (a.state === 0 && isCountedBuilding(a.type)) castle.liveBuildings = dec(castle.liveBuildings);
    if (a.state === 1) {
      if (a.type === TYPE_TRANSPORTER) castle.transporter = false;
      else castle.liveWeapons = dec(castle.liveWeapons);
    }
    return false;
  });
}

/** Take a ruin off the grid (0x4136c0); its index is the next one to be used. */
export function clearRuin(castle: Castle, index: number): void {
  const ruin = castle.ruins[index];
  if (ruin === undefined) return;
  for (const t of footprintTiles(ruin.type, ruin.b, ruin.c)) castle.weaponGrid[t] = GRID_EMPTY;
  castle.ruins[index] = undefined;
  castle.ruinOrder = castle.ruinOrder.filter((i) => i !== index);
  castle.ruinFree.unshift(index);
}

/** Leave a ruin (0x4135e0, 0x413920). With 30 ruins standing the oldest one makes room. */
function addRuin(castle: Castle, cell: CastleCell): number {
  if (castle.ruinFree.length === 0) clearRuin(castle, castle.ruinOrder.at(-1)!);
  const index = castle.ruinFree.shift()!;
  const { type, b, c, flags } = cell;
  castle.ruins[index] = { type, b, c, flags };
  castle.ruinOrder.unshift(index);
  for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = RUIN_BASE + index;
  return index;
}

/** The `r`-th finished or unfinished cell of a type in the Statue's mask, going round the list (0x418c20). */
export function statuePick(castle: Castle, r: number): number | undefined {
  const inMask = (type: number): boolean => type < 32 && ((STATUE_TYPE_MASK >>> type) & 1) !== 0;
  // The game returns "none" when no such building is finished, but counts unfinished ones in the walk.
  if (!COUNTER_GROUP.some((g, type) => inMask(type) && castle.finished[g] !== 0)) return undefined;
  const picks = castle.cellOrder.filter((i) => inMask(castle.cells[i]!.type));
  return picks[r % picks.length];
}

/** End of the list of cells or weapons. */
const NO_INDEX = 0xff;
const UNUSED_CELL: CastleCell = { type: 0, b: 0, c: 0, flags: 0, durability: 0 };

/** The record with this index, also when no cell has it now. */
export const cellRecord = (castle: Castle, index: number): CastleCell =>
  castle.cells[index] ?? castle.oldCells[index]?.cell ?? UNUSED_CELL;

/**
 * Index after a record never used. The game links them upwards and hands them out from the top (0x4127fd, 0x412954);
 * the port hands them out from 0, so the direction is turned round as well.
 */
export const nextUnused = (index: number): number => (index > 0 ? index - 1 : NO_INDEX);

/** The cell after this one in the list, or 0xff. A removed cell still names the one that followed it. */
export function cellAfter(castle: Castle, index: number): number {
  if (castle.cells[index] !== undefined) return castle.cellOrder[castle.cellOrder.indexOf(index) + 1] ?? NO_INDEX;
  return castle.oldCells[index]?.next ?? nextUnused(index);
}

export const boltOn = (owner: number, { type, b, c }: CastleCell): RemovalEvent => ({ kind: 'bolt', owner, type, b, c });

function statueEffect(w: CastleWorld, events: RemovalEvent[]): void {
  const victim = w.statuePlayer;
  if (victim < 0 || victim > 3) return;
  const castle = castleOf(w, victim);
  castle.timer = STATUE_TIMER;
  w.rng = new Lcg(w.clock);
  for (let i = 0; i < STATUE_DRAWS; i++) {
    if (castle.liveBuildings === 0) continue;
    const index = statuePick(castle, w.rng.below(castle.liveBuildings));
    if (index === undefined) continue;
    const cell = castle.cells[index]!;
    events.push(boltOn(victim, cell));
    if (cell.durability > STATUE_DAMAGE) cell.durability -= STATUE_DAMAGE;
    else removeCell(w, victim, index, true, events);
  }
}

/**
 * Remove a cell (0x405c20). `normal` is the game's mode 0: the Statue's effect runs and a ruin stays, except for
 * type 0x10. With `normal` false (mode 1, a platform that goes with its weapon) neither happens.
 */
export function removeCell(
  w: CastleWorld, owner: number, index: number, normal = true, events: RemovalEvent[] = [],
): RemovalEvent[] {
  const castle = castleOf(w, owner);
  const cell = castle.cells[index];
  if (cell === undefined) throw new RangeError(`castle ${owner} has no cell ${index}`);
  const { type } = cell;
  const counter = isUnderConstruction(cell) ? castle.building : castle.finished;
  const group = COUNTER_GROUP[type]!;
  counter[group] = dec(counter[group]!);
  if (normal && type === TYPE_STATUE) statueEffect(w, events);
  if (normal && (type === TYPE_CRATER || type === TYPE_POWDER_MILL)) {
    events.push({ kind: 'effect', owner, cell: index, type, b: cell.b, c: cell.c });
  }
  cancelActions(w, owner | 8, index);
  for (const t of footprintTiles(type, cell.b, cell.c)) {
    const slot = castle.weaponGrid[t]!;
    castle.cellGrid[t] = GRID_EMPTY;
    if (slot < RUIN_BASE) removeWeapon(w, owner, slot, events);
  }
  loseWithBuilding(w, owner, cell, events);
  castle.oldCells[index] = {
    cell: { ...cell, type: 0 }, next: castle.cellOrder[castle.cellOrder.indexOf(index) + 1] ?? NO_INDEX, head: castle.cellOrder[0]!,
  };
  castle.cells[index] = undefined;
  castle.freedCells.push(index);
  castle.cellOrder = castle.cellOrder.filter((i) => i !== index);
  if (isCountedBuilding(type)) castle.liveBuildings = dec(castle.liveBuildings);
  else if (type === TYPE_SUPERWEAPON) castle.liveWeapons = dec(castle.liveWeapons);
  events.push({ kind: 'cell', owner, cell: index, type, ...(cell.demolished && { demolished: true }) });
  if (type <= LAST_WALL_NEIGHBOUR) reshapeWalls(castle, cell.b, cell.c);
  if (normal && type !== TYPE_CRATER) events.push({ kind: 'ruin', owner, ruin: addRuin(castle, cell), type });
  return events;
}

/**
 * Remove a weapon (0x406220). A 3 x 3 weapon takes the cell under its corner with it (its platform). Zeppelin and
 * transporter stand on no tile.
 */
export function removeWeapon(
  w: CastleWorld, owner: number, slot: number, events: RemovalEvent[] = [],
): RemovalEvent[] {
  const castle = castleOf(w, owner);
  const weapon = castle.weapons[slot];
  if (weapon === undefined) throw new RangeError(`castle ${owner} has no weapon ${slot}`);
  const { type, b, c } = weapon;
  const left = castle.liveWeapons;
  cancelActions(w, owner, slot);
  const flying = type === TYPE_ZEPPELIN || type === TYPE_TRANSPORTER;
  if (!flying) for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = GRID_EMPTY;
  castle.weapons[slot] = undefined;
  castle.freedWeapons.push(slot);
  if (type === TYPE_TRANSPORTER) castle.transporter = false;
  else castle.liveWeapons = dec(castle.liveWeapons);
  events.push({ kind: 'weapon', owner, slot, type, left, ...(weapon.demolished && { demolished: true }) });
  if (!flying && footprint(type) === 3) {
    const below = castle.cellGrid[b * GRID_COLS + c]!;
    if (below < 0xfe) removeCell(w, owner, below, false, events);
  }
  return events;
}

/**
 * Damage a cell. It is removed when the damage is not below its durability. Otherwise, once its durability is
 * below half of the full value, it loses the weapons on it; a platform (types 0x1f..0x21) goes as a whole.
 * Area hits with zero damage must not get here (see applyAreaHit in damage.ts). Blasts and fires go by the `type` the
 * cell was ordered as, which differs from the present one after Mauerausbau.
 */
export function damageCell(w: CastleWorld, owner: number, index: number, damage: number, type?: number): RemovalEvent[] {
  const castle = castleOf(w, owner);
  const cell = castle.cells[index];
  if (cell === undefined) throw new RangeError(`castle ${owner} has no cell ${index}`);
  const hit = applyDamage(cell.durability, damage);
  if (hit.removed) return removeCell(w, owner, index);
  cell.durability = hit.durability;
  const kind = type ?? cell.type;
  if (!isBelowHalfDurability(cell.durability, kind)) return [];
  if (kind >= FIRST_PLATFORM_TYPE) return removeCell(w, owner, index);
  const events: RemovalEvent[] = [];
  for (const t of footprintTiles(kind, cell.b, cell.c)) {
    const slot = castle.weaponGrid[t]!;
    if (slot < RUIN_BASE) removeWeapon(w, owner, slot, events);
  }
  return events;
}
