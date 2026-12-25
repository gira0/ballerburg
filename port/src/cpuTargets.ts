// What the computer opponent shoots at (P8.3qb; notes/P8.3qa-cpu-in-match.md), ported from Ballerburg.exe:
//   chooseOpponent  0x41f780  the castle it attacks
//   walkTargets     0x41f9d0  scores one of that castle's cells per tick and keeps the best twelve
//   rateTarget      0x4204e0  score of a cell, 0 to 250
//   assignTargets   0x41fde0  which weapon shoots at which of the twelve
//   forgetTarget    0x422560  a cell is gone
//   compassTo       0x480c7e  direction between two castles
// port/test/cpuTargets.test.ts replays decisions of the original functions (tools_src/cpu_target_vectors.py).
import { FULL_DURABILITY } from './damage.js';
import { direction } from './direction.js';
import { FOOTPRINT, GRID_COLS, GRID_ROWS, cellAfter, cellRecord, nextUnused, type CastleCell } from './removal.js';
import { T, countType, type CpuCastle, type CpuWorld } from './cpuPlannerState.js';
import { ITEM_COST } from './cpuPlannerTables.js';
import {
  ASSIGN_ORDER, BURN, FIRE_WEAPONS, TARGET_WEIGHT, WEAPONS_PER_TARGET, WEAPON_VALUE_DIVISOR,
} from './cpuTargetTables.js';

/**
 * A target in one word: castle in bits 14 and 15, bit 8 set for a cell (clear for a weapon), cell or slot in the low
 * byte. A low byte of 0xff is no target.
 */
export type TargetRef = number;
export const NO_TARGET: TargetRef = 0xff;
const CELL_BIT = 0x100;
export const cellRef = (owner: number, cell: number): TargetRef => (owner << 14) | CELL_BIT | cell;
export const ownerOf = (ref: TargetRef): number => ref >> 14;
export const indexOf = (ref: TargetRef): number => ref & 0xff;
export const isTarget = (ref: TargetRef): boolean => indexOf(ref) !== NO_TARGET;
export const isCellRef = (ref: TargetRef): boolean => (ref & CELL_BIT) !== 0;

export interface TargetEntry {
  ref: TargetRef;
  score: number;
  /** Weapons that shoot at it. */
  count: number;
}

export const LIST_LENGTH = 12;
const nothing = (): TargetEntry => ({ ref: NO_TARGET, score: 0, count: 0 });

/** The best targets of one computer castle (0x23800d4) and the cell it looks at next (0x237f499, 0xff: start over). */
export interface TargetMemory { list: TargetEntry[]; cursor: number }
export const newTargetMemory = (): TargetMemory => ({ list: Array.from({ length: LIST_LENGTH }, nothing), cursor: 0xff });

/** The part of a weapon that the target choice reads and writes. */
export interface AimingWeapon {
  readonly type: number;
  /** Target now (+0x14) and at the last shot (+0x16). */
  target: TargetRef;
  lastTarget: TargetRef;
  /** Where its target was when it got it (+0x18, +0x1a); undefined before the first. */
  aimedAt?: readonly [number, number] | undefined;
  /** Only for a zeppelin: it flies to its goal, and takes no new one on its way home. */
  readonly flight?: { goal: readonly [number, number]; readonly returning: boolean };
}

/** What a removed weapon left in its record: its type and the slot after it in the list, or 0xff. */
export interface OldWeapon { readonly type: number; readonly next: number }

export interface TargetCastle extends CpuCastle {
  readonly targets: TargetMemory;
  readonly weapons: readonly (AimingWeapon | undefined)[];
  /** Slots in list order, newest first. */
  readonly weaponOrder: readonly number[];
  /** By slot. */
  readonly oldWeapons: readonly (OldWeapon | undefined)[];
}
export interface TargetWorld extends CpuWorld {
  readonly castles: readonly TargetCastle[];
  /** Middle of a cell, also of a removed one, in world units, for the goal of a zeppelin. */
  readonly centre?: (owner: number, cell: number) => readonly [number, number] | undefined;
}

/** Rules of the level record for one computer castle (0x2399880). */
export interface TargetRules {
  /** Bit per castle it may attack (+0x44) and per castle that counts as an enemy for its walls (+0x48). */
  attack: number;
  enemies: number;
  /** Minutes between two choices of the opponent from level 6 on (+0x105); 0 for 240. */
  chooseMinutes: number;
  repairMinutes: number;
  /** Campaign chapters 1 to 4: the person's castle (+0x01) and the building types it must keep, bit type - 0x12 (+0x11a). */
  mission?: { human: number; keep: number };
  /** Action mode: weapons decide, buildings hardly count. */
  action: boolean;
}

const cdiv = (a: number, b: number): number => Math.trunc(a / b);
const seconds = (w: TargetWorld): number => w.tick >> 4;
const DEFAULT_CHOOSE_SECONDS = 14400;
const FIRST_CHOICE_SECONDS = 4;
/** From this level on a castle stays with its opponent for a while. */
const STEADY_LEVEL = 6;

/** What the choice of the opponent needs to know of each castle: its strength (0x23807c2), team and defeat. */
export interface Rival { strength: number; team: number; defeated: boolean }

/** The strongest castle it may attack; of equals the last. Also updates `enemies` (0x41f780). */
export function chooseOpponent(w: TargetWorld, p: number, rules: TargetRules, rivals: readonly Rival[]): void {
  const me = w.castles[p]!;
  me.enemies = rules.enemies;
  for (const [q, rival] of rivals.entries()) if (rival.defeated) me.enemies &= 0xf - (1 << q);
  const period = rules.chooseMinutes * 60 || DEFAULT_CHOOSE_SECONDS;
  if (me.level >= STEADY_LEVEL && me.opponent !== p && seconds(w) % period >= FIRST_CHOICE_SECONDS
    && !rivals[me.opponent]!.defeated) return;
  let best = 0;
  for (const [q, rival] of rivals.entries()) {
    const strength = (rival.strength + 10 * w.castles[q]!.level) & 0xffff;
    if (strength < best || rival.team === rivals[p]!.team || ((rules.attack >> q) & 1) === 0) continue;
    best = strength;
    me.opponent = q;
  }
}

// ---- the list ----

function drop(list: TargetEntry[], i: number): void {
  list.splice(i, 1);
  list.push(nothing());
}

/** Puts a cell with its new score into the list (0x4222c0). A cell with the same score as before stays where it is. */
function enter(list: TargetEntry[], owner: number, cell: number, score: number): void {
  for (let i = 0; i < LIST_LENGTH; i++) {
    // The game compares the cell number alone, so a cell of the former opponent with this number goes too.
    if (indexOf(list[i]!.ref) !== cell) continue;
    if (list[i]!.score === score) return;
    drop(list, i);
  }
  const place = list.findIndex((e) => e.score < score);
  if (place < 0) return;
  list.splice(place, 0, { ref: cellRef(owner, cell), score, count: 0 });
  list.pop();
}

/**
 * A cell was removed: no computer castle keeps it as a target (0x422560). `head` is the first cell of the list just
 * before the removal. When that is the cell itself, a cursor on it stays there.
 */
export function forgetTarget(memories: readonly (TargetMemory | undefined)[], owner: number, cell: number, head: number): void {
  for (const [p, memory] of memories.entries()) {
    if (memory === undefined || p === owner) continue;
    for (let i = 0; i < LIST_LENGTH; i++) if (memory.list[i]!.ref === cellRef(owner, cell)) drop(memory.list, i);
    if (memory.cursor === cell) memory.cursor = head;
  }
}

// ---- the score ----

/** How far a fortification shelters the cells behind it. */
const shelter = (type: number): number => (type < 6 ? 2 : type < 13 ? 3 : type < 15 ? 4 : 0);

/** Is the tile (db, dc) away in direction 0..7? 0 is toward smaller c, 2 toward larger b, odd ones the exact diagonal. */
function liesToward(front: number, db: number, dc: number): boolean {
  switch (front) {
    case 0: return dc < 0 && db === 0;
    case 1: return dc < 0 && db === -dc;
    case 2: return db > 0 && dc === 0;
    case 3: return dc > 0 && db === dc;
    case 4: return dc > 0 && db === 0;
    case 5: return dc > 0 && db === -dc;
    case 6: return db < 0 && dc === 0;
    default: return dc < 0 && db === dc;
  }
}

/** Largest footprint of a building that walls can shelter. */
const SHELTERED_SIZE = 3;
const NEIGHBOUR_RINGS = 4;

/**
 * Worth of the buildings around a cell, or undefined when fortifications shelter all of its tiles. Rows are looked at
 * until one is open, and the neighbours count again for every tile, so a sheltered row adds to the score.
 */
function surroundings(target: TargetCastle, cell: CastleCell, front: number, kind: number, sign: number): number | undefined {
  const { castle } = target;
  const own = castle.cellGrid[cell.b * GRID_COLS + cell.c];
  const size = FOOTPRINT[cell.type]!;
  let sum = 0;
  let sheltered = false;
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      sheltered = false;
      for (let b = cell.b + row - 4; b <= cell.b + row + 4; b++) {
        for (let c = cell.c + col - 4; c <= cell.c + col + 4; c++) {
          if (b < 0 || b >= GRID_ROWS || c < 0 || c >= GRID_COLS) continue;
          const index = castle.cellGrid[b * GRID_COLS + c]!;
          if (index === own || index >= 0xfe) continue;
          const { type } = castle.cells[index]!;
          // Distances count from the cell's corner, not from the tile.
          const db = b - cell.b, dc = c - cell.c;
          const ring = Math.max(Math.abs(db), Math.abs(dc));
          if (ring < NEIGHBOUR_RINGS && type > T.CRATER - 1) sum += sign * cdiv(TARGET_WEIGHT[type]![kind]!, ring <= 2 ? 10 : 30);
          if (ring <= shelter(type) && liesToward(front, db, dc)) sheltered = true;
        }
      }
    }
    if (!sheltered) break;
  }
  return sheltered ? undefined : sum;
}

const percent = (cell: CastleCell): number => cdiv(cell.durability * 100, FULL_DURABILITY[cell.type]!);

const NO_SLOT = 0xff;

/** The slot after this one in the list of a castle's weapons, or 0xff. */
function slotAfter({ weaponOrder, oldWeapons }: TargetCastle, slot: number): number {
  const at = weaponOrder.indexOf(slot);
  return at < 0 ? oldWeapons[slot]?.next ?? nextUnused(slot) : weaponOrder[at + 1] ?? NO_SLOT;
}

/**
 * Price of the weapons of `target`. The game starts at the target's newest weapon and then follows the attacker's list
 * (0x421036), so it counts some twice or not at all, and removed ones as well.
 */
function weaponValue(target: TargetCastle, me: TargetCastle): number {
  let sum = 0;
  for (let slot = target.weaponOrder[0] ?? NO_SLOT; slot !== NO_SLOT; slot = slotAfter(me, slot)) {
    sum += ITEM_COST[target.castle.weapons[slot]?.type ?? target.oldWeapons[slot]?.type ?? 0]!;
  }
  return sum;
}

/** Last cell type that can be a target; above it are weapons. */
const LAST_TARGET_TYPE = 0x22;
const MASON_REPAIRING = 3;
const MAUERAUSBAU_ID = 0x5e;

/** Extra worth of some buildings by the state of their castle. */
function special(w: TargetWorld, target: TargetCastle, cell: CastleCell, score: number, rules: TargetRules): number {
  const { castle } = target;
  switch (cell.type) {
    case T.FARM: return score + 3 * Math.max(0, countType(castle, T.FARM, true) - 2);
    case T.TREASURY: {
      const n = countType(castle, T.TREASURY, true);
      return n > 0 ? score + cdiv(cdiv(target.cash - 2000, n), 100) : score;
    }
    case T.MASON: return countType(castle, T.MASON, true) === 1 ? score + 2 : score;
    case T.INVENTOR: return target.researching === MAUERAUSBAU_ID ? score + 50 : target.researching !== 0 ? score + 20 : score;
    case T.PALACE: {
      const left = percent(cell);
      const farms = countType(castle, T.FARM, false);
      const worth = score + (left <= 25 ? 35 : left <= 50 ? 20 : 0) + 5 * Math.max(0, 5 - farms);
      const cannotRepair = seconds(w) > rules.repairMinutes * 60 || countType(castle, T.MASON, false) === 0;
      return cannotRepair ? worth * 2 : worth;
    }
    default: return score;
  }
}

/** Scores cell `index` of castle `q` for castle `p` and enters it in the list (0x4204e0). */
export function rateTarget(w: TargetWorld, p: number, q: number, index: number, rules: TargetRules): void {
  const me = w.castles[p]!, target = w.castles[q]!;
  const cell = cellRecord(target.castle, index);
  const { type } = cell;
  if (type > LAST_TARGET_TYPE) return;
  const kind = me.personality;
  let sign = type === T.STATUE ? -1 : 1;
  let score = TARGET_WEIGHT[type]![kind]!;
  if (cell.flags >> 14 === MASON_REPAIRING) score = cdiv(score * 3, 2);
  if (type > T.CRATER - 1 && FOOTPRINT[type]! <= SHELTERED_SIZE) {
    const front = (((me.directions >> (4 * q)) & 0xf) - 2 * target.rotation) & 7;
    const around = surroundings(target, cell, front, kind, sign);
    if (around === undefined) return;
    score += around;
  }
  if (rules.mission?.human === q && type >= T.FARM && ((rules.mission.keep >> (type - T.FARM)) & 1) !== 0) {
    score *= 2;
    sign = 1;
  }
  if ((percent(cell) & 0xff) <= 66) score = cdiv(score * 150, 100);
  score = special(w, target, cell, score, rules);
  if (rules.action) score = cdiv(score, 100);
  const weapon = target.castle.weapons[target.castle.weaponGrid[cell.b * GRID_COLS + cell.c]!];
  if (weapon !== undefined) {
    const palace = me.castle.cells[me.palaceCell];
    const palaceLoss = 100 - (palace === undefined ? 0 : percent(palace));
    score += TARGET_WEIGHT[weapon.type]![kind]! * cdiv(palaceLoss + 100, 100);
    score += cdiv(weaponValue(target, me), 10 * WEAPON_VALUE_DIVISOR[kind]!);
  }
  enter(me.targets.list, q, index, Math.min(250, Math.max(0, score * sign)));
}

const FIRST_TICK = 10;

/** One step of the walk over the opponent's cells, every tick (0x41f9d0). */
export function walkTargets(w: TargetWorld, p: number, rules: TargetRules): void {
  const { opponent, targets } = w.castles[p]!;
  if (w.tick < FIRST_TICK || opponent === p) return;
  const { castle } = w.castles[opponent]!;
  const { cellOrder } = castle;
  const rate = (cell: number): void => rateTarget(w, p, opponent, cell, rules);
  if (targets.cursor === 0xff) {
    for (const cell of [...cellOrder]) rate(cell);
    targets.cursor = cellOrder[0] ?? 0xff;
  } else {
    // The cursor can name a cell that is gone, or that this opponent never had. The game rates what its record says.
    rate(targets.cursor);
    targets.cursor = cellAfter(castle, targets.cursor);
  }
  if (ownerOf(targets.list[0]!.ref) !== opponent) drop(targets.list, 0);
  if (!cellOrder.includes(indexOf(targets.list[0]!.ref))) drop(targets.list, 0);
}

// ---- weapons to targets ----

/** Place in the list of the target a weapon shot at last, or -1 (0x422720). */
function lastPlace(list: readonly TargetEntry[], weapon: AimingWeapon): number {
  return isTarget(weapon.lastTarget) ? list.findIndex((e) => e.ref === weapon.lastTarget) : -1;
}

/** The first target that can take one more weapon of this type, or -1 (0x4227a0). */
function openPlace(w: TargetWorld, list: readonly TargetEntry[], kind: number, type: number): number {
  const most = WEAPONS_PER_TARGET[kind]!;
  const step = cdiv((most - 1) << 16, LIST_LENGTH - 1);
  const burns = FIRE_WEAPONS.includes(type);
  return list.findIndex((entry, i) => {
    if (((most << 16) + 0x8000 - step * i) >> 16 <= entry.count) return false;
    if (!burns) return true;
    const cell = isTarget(entry.ref) ? w.castles[ownerOf(entry.ref)]?.castle.cells[indexOf(entry.ref)] : undefined;
    return cell !== undefined && BURN[cell.type]! > 0;
  });
}

export const BALLISTAS: readonly number[] = [0x2b, 0x2c];
const ZEPPELIN = 0x34;

/**
 * Gives every weapon its target, type by type. A weapon stays with the target of its last shot unless a better one is
 * open, because a new target means aiming from the start. Ballistas only shoot at zeppelins.
 */
export function assignTargets(w: TargetWorld, p: number, rules: TargetRules): void {
  const { targets: { list }, weapons, weaponOrder, personality: kind, opponent } = w.castles[p]!;
  for (const entry of list) entry.count = 0;
  const take = (weapon: AimingWeapon, place: number): void => {
    list[place]!.count += 1;
    if (weapon.type !== ZEPPELIN) weapon.target = list[place]!.ref;
    // The game looks the cell up in the present opponent's castle, whatever castle the list names (0x4202d0).
    const at = w.centre?.(opponent, indexOf(list[place]!.ref));
    if (weapon.flight === undefined) weapon.aimedAt = at;
    else if (at !== undefined) weapon.flight.goal = at;
  };
  for (const type of ASSIGN_ORDER) {
    const mine = weaponOrder.map((slot) => weapons[slot]!).filter((weapon) => weapon.type === type && !weapon.flight?.returning);
    const free = mine.filter((weapon) => lastPlace(list, weapon) < 0);
    for (const weapon of mine) {
      const last = lastPlace(list, weapon);
      if (last < 0) continue;
      const open = openPlace(w, list, kind, type);
      if (open !== -1 && open < last) take(weapon, open);
      else if (open === last) list[last]!.count += 1;
      else free.push(weapon);
    }
    for (const weapon of free) {
      const open = openPlace(w, list, kind, type);
      if (open !== -1) take(weapon, open);
    }
  }
  for (const slot of weaponOrder) {
    const weapon = weapons[slot]!;
    if (!BALLISTAS.includes(weapon.type)) continue;
    weapon.target = NO_TARGET;
    for (const [q, other] of w.castles.entries()) {
      if (((rules.attack >> q) & 1) === 0) continue;
      for (const s of other.weaponOrder) if (other.weapons[s]!.type === ZEPPELIN) weapon.target = (q << 14) | s;
    }
  }
}

/**
 * Direction 0..7 in which castle `p` lies seen from castle `q`, from their world boxes (0x480c7e): 0 is toward +z, 2 toward
 * +x. It is the entry for `q` in the `directions` of `p`.
 */
export function compassTo(p: CpuCastle['box'], q: CpuCastle['box']): number {
  const dx = (p[0] + p[1] - q[0] - q[1]) >> 8;
  const dz = (p[2] + p[3] - q[2] - q[3]) >> 8;
  return ((direction(dx, dz) + 0x500) >> 9) & 7;
}
