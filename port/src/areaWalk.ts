// Area-hit cell walk (P8.3la; EXE 0x405670..0x405c1d; notes/P8.3la-area-walk.md).
// Given one area hit at (x, y), the walk picks the player whose castle box is near the hit, scans the 64x64
// grid cells that cover a 520-unit window around the hit, follows each grid cell's linked list of castle
// records, and applies the per-cell rules of damage.ts (area damage, owner flag, zero-damage skip).
// Only the castle-cell path (hit-id class 0x100000) is ported. Golden data (P7.5) is still missing, so the
// order and the pick are checked against the disassembly, not against the running game.
// Not ported: the effect call bodies (0x4491d0, 0x483320, 0x42c220, 0x406220), the random gate 0x411ee0/0x411ef0
// and the removal (0x405c20) and below-half branch bodies. The walk reports them; the caller decides.

import { areaDamage, AREA_DAMAGE, applyDamage, CLASS_CELL, CLASS_MASK, type DamageResult } from "./damage.js";

/** Half-width of the scan window around the hit point, world units (0x208 = 520, EXE 0x405685, 0x405699). */
export const WALK_WINDOW = 0x208;
/** Grid cell size is 1024 units: the grid index is (v + 0x8000) >> 10 (EXE 0x40582c..0x405841). */
export const WALK_GRID_SHIFT = 10;
export const WALK_GRID_ROUND = 0x8000;
/** The grid is 64 x 64 entries: index = (gy << 6) | gx (EXE 0x405876..0x405879; table at 0x23b43a0, 0x4000 bytes). */
export const WALK_GRID_SIZE = 64;
/** Squared distance limit for any effect of the hit: 0x42040 = 520^2 (EXE 0x405907..0x40590c). */
export const WALK_RADIUS2_EFFECT = 0x42040;
/** Squared distance limit for the damage path: 0x33a90 = 460^2 (EXE 0x4059ce..0x4059d6). */
export const WALK_RADIUS2_DAMAGE = 0x33a90;
/** Castle record types are below 0x22 (EXE 0x4058a2..0x4058a5). */
export const WALK_TYPE_LIMIT = 0x22;
/** The effect block runs only when the caller's mode argument equals 1 (EXE 0x405958..0x40595d). */
export const WALK_EFFECT_MODE = 1;
/** Empty grid entry (EXE 0x405883: cmp ebp,0xffffffff). */
export const WALK_EMPTY = -1;

/** Castle box of one player, four words at 0x237f47c + player * 0x160c (EXE 0x405692..0x4056c5). */
export interface PlayerBox {
  xmin: number;
  xmax: number;
  ymin: number;
  ymax: number;
}

/** One castle record of the grid (16-byte records at 0x23b83c0, EXE 0x40588c..0x4058cc). */
export interface WalkRecord {
  /** Next record index in the same grid cell, WALK_EMPTY at the end (+0, word). */
  next: number;
  /** Position of the record (+2 and +6, words). */
  x: number;
  y: number;
  /** Cell type (+8, byte). Must be below WALK_TYPE_LIMIT. */
  type: number;
  /** Last walk counter that visited this record (+0xa, word). */
  stamp: number;
  /** Hit id (+0xc, dword). Its low 16 bits are the cell index, bits 0xf00000 the class. */
  hitId: number;
}

/** The global walk counter at 0x53be4a (word). It is incremented on every walk, before the scan. */
export interface WalkState {
  counter: number;
}

export interface AreaHit {
  x: number;
  y: number;
  /** Fourth argument of the walk; the effect block runs only for WALK_EFFECT_MODE (EXE 0x405958). */
  effectMode: number;
}

export interface WalkVisit {
  /** Player index (0..3) chosen by the box test. It is the owner of the cell, not the owner in the hit id. */
  owner: number;
  /** Index of the castle record in the record array. */
  record: number;
  /** Cell index inside the owner's cell array (hit id low 16 bits). */
  cell: number;
  type: number;
  dx: number;
  dy: number;
  /** Squared distance from the hit point. */
  d2: number;
  /** Area damage after the owner-flag reduction (non-zero for every visit). */
  damage: number;
  /** True when the effect block runs for this record (mode 1, and the record is not at the hit point). */
  effect: boolean;
  /** True when the record takes area damage (d2 below WALK_RADIUS2_DAMAGE). */
  damageHit: boolean;
}

/** Player whose castle box is near the hit, or -1 (EXE 0x405692..0x4057c1; players tested in order 0..3). */
export function pickPlayer(x: number, y: number, boxes: readonly PlayerBox[]): number {
  for (let p = 0; p < boxes.length && p < 4; p++) {
    const b = boxes[p]!;
    if (
      x >= b.xmin - WALK_WINDOW &&
      x <= b.xmax + WALK_WINDOW &&
      y >= b.ymin - WALK_WINDOW &&
      y <= b.ymax + WALK_WINDOW
    ) {
      return p;
    }
  }
  return -1;
}

/** Grid range [gx0, gx1) x [gy0, gy1) covered by the window around (x, y), clamped to the player's box. */
export interface GridWindow {
  gx0: number;
  gx1: number;
  gy0: number;
  gy1: number;
}

export function gridWindow(box: PlayerBox, x: number, y: number): GridWindow {
  const xl = Math.max(x - WALK_WINDOW, box.xmin);
  const xr = Math.min(x + WALK_WINDOW, box.xmax);
  const yt = Math.max(y - WALK_WINDOW, box.ymin);
  const yb = Math.min(y + WALK_WINDOW, box.ymax);
  const cell = (v: number) => Math.floor((v + WALK_GRID_ROUND) / (1 << WALK_GRID_SHIFT));
  return { gx0: cell(xl), gx1: cell(xr) + 1, gy0: cell(yt), gy1: cell(yb) + 1 };
}

/**
 * Walk the castle records around one area hit, in the game's order: columns gx ascending (outer loop), rows gy
 * ascending (inner loop), and within a grid cell the linked list from its first record. Records are stamped with
 * the walk counter when they pass the distance test, and a record already stamped with the current counter is
 * skipped. `ownerFlags[p]` is the flag byte at 0x237f42c + p * 0x160c.
 */
export function walkAreaHits(
  hit: AreaHit,
  boxes: readonly PlayerBox[],
  ownerFlags: readonly number[],
  grid: readonly number[],
  records: WalkRecord[],
  state: WalkState,
): WalkVisit[] {
  state.counter = (state.counter + 1) & 0xffff;
  const counter = state.counter;
  const visits: WalkVisit[] = [];
  const owner = pickPlayer(hit.x, hit.y, boxes);
  if (owner < 0) return visits;
  const w = gridWindow(boxes[owner]!, hit.x, hit.y);
  for (let gx = w.gx0; gx < w.gx1; gx++) {
    for (let gy = w.gy0; gy < w.gy1; gy++) {
      // Grid indexes outside 0..63 are not walked here; the game reads them from memory outside the table.
      if (gx < 0 || gy < 0 || gx >= WALK_GRID_SIZE || gy >= WALK_GRID_SIZE) continue;
      let r = grid[(gy << 6) | gx] ?? WALK_EMPTY;
      while (r !== WALK_EMPTY) {
        const rec = records[r];
        if (!rec) break;
        const visit = visitRecord(hit, owner, r, rec, ownerFlags, counter);
        if (visit) visits.push(visit);
        r = rec.next;
      }
    }
  }
  return visits;
}

function visitRecord(
  hit: AreaHit,
  owner: number,
  index: number,
  rec: WalkRecord,
  ownerFlags: readonly number[],
  counter: number,
): WalkVisit | null {
  if (rec.type >= WALK_TYPE_LIMIT) return null;
  if (rec.stamp >= counter) return null;
  if ((rec.hitId & CLASS_MASK) !== CLASS_CELL) return null;
  const dx = hit.x - rec.x;
  const dy = hit.y - rec.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= WALK_RADIUS2_EFFECT) return null;
  rec.stamp = counter;
  const damage = areaDamage(AREA_DAMAGE[rec.type] ?? 0, ownerFlags[owner] ?? 0);
  // Zero damage skips the record before the mode test (EXE 0x405950 `je 0x405bdb`, then 0x405958).
  if (damage === 0) return null;
  const effect = hit.effectMode === WALK_EFFECT_MODE && (dx !== 0 || dy !== 0);
  const damageHit = d2 < WALK_RADIUS2_DAMAGE;
  if (!effect && !damageHit) return null;
  return {
    owner,
    record: index,
    cell: rec.hitId & 0xffff,
    type: rec.type,
    dx,
    dy,
    d2,
    damage,
    effect,
    damageHit,
  };
}

/** Apply a walk visit's area damage to the durability of its cell. Effect-only visits leave the cell alone. */
export function applyWalkVisit(visit: WalkVisit, durability: number): DamageResult {
  if (!visit.damageHit) return { durability, removed: false };
  return applyDamage(durability, visit.damage);
}
