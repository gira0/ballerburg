// Shot collision test 0x4019b0 (P8.3a): port of the grid walk that decides where a shot lands.
// Written from the Ghidra pseudocode of FUN_004019b0 (gates in notes/P8.3b-collision-walk.md, table sources in
// notes/P8.3ba-collision-tables.md, the port notes in notes/P8.3a-collision-walk-port.md).
//
// Model: the terrain is a 128 x 128 grid of corner heights (int16, row stride 128) over 1024-unit cells.
// Each cell is split by its diagonal into two triangles. The shot segment (prev -> cur, y grows downwards)
// is walked cell by cell. A hit is a step end whose clearance (y - surface) lies in [0, 0x2000), or, at the
// end of the walk, any point below the surface. Flags: 0x10000000 hit, 0x80000000 hit on a cell whose flag
// bit 0x80 is set, 0x40000000 left the world, 0 no hit.
//
// No game bytes are embedded: the tables come from the user's own level files (loadCollisionTables).
// Not verified at run time: tie-breaking at exact cell corners and the last rounding digit of hit points.

export type Vec3 = readonly [number, number, number];

export const FLAG_HIT = 0x10000000;
export const FLAG_HIT_BIT = 0x80000000;
export const FLAG_OUT_OF_WORLD = 0x40000000;
/** Clearance band of a hit (an unsigned compare in the game): 0 <= y - surface < 0x2000. */
export const HIT_BAND = 0x2000;
/** Cell size in world units. */
export const CELL = 0x400;
export const HEIGHT_COUNT = 128 * 128;
export const FLAG_COUNT = 64 * 64;
/** Safety limit on cell steps; a real shot needs far fewer. Reaching it ends the walk with no hit. */
const MAX_STEPS = 4096;

/** Level tables as the walk reads them (see loadCollisionTables). */
export interface CollisionTables {
  /** Corner heights, already negated by the loader; index = 0x1020 + row * 128 + col (see cellIndex). */
  readonly heights: Int16Array;
  /** Cell flags, bit 0x80 used; index = row * 64 + col (see flagIndex). */
  readonly flags: Uint8Array;
}

/** Shot record: the global hit record at 0x23c1ea8 (offsets as in notes/P7.2-shot-physics.md). */
export interface ShotRecord {
  prev: Vec3;
  cur: Vec3;
  /** Hit point, written on a hit (offsets +0x1e, +0x20, +0x22). */
  hit: Vec3;
  /** Hit flag (offset +0x24). */
  flag: number;
}

/** One step of the walk, inside one triangle of the terrain, with the surface height under both ends. */
export interface WalkSegment {
  from: Vec3;
  to: Vec3;
  fromSurface: number;
  toSurface: number;
}

/** Callbacks for what the game does after each step (FUN_00402970; FUN_00402b40 and FUN_00403820 are in sim/impacts.ts). */
export interface WalkHooks {
  /** Mode 0 only: the test for shields (0x402970), before onStep. Returning -1 aborts the walk with -1. */
  scan?: (step?: WalkSegment) => number;
  /**
   * Called with the current flag at each step end, unless mode is 1 (the hit-handler calls). It may set the flag and the
   * hit point of the record, which ends the walk. The step is missing at an end below the surface (terminal B): the game
   * tests an empty one there.
   */
  onStep?: (flag: number, step?: WalkSegment) => void;
}

/** Signed 16-bit wrap, as the game stores its coordinates. */
export const s16 = (v: number): number => ((((v + 0x8000) % 0x10000) + 0x10000) % 0x10000) - 0x8000;
/** C integer division (truncates towards zero). */
const cdiv = (a: number, b: number): number => Math.trunc(a / b);
/** The arithmetic shift >> 10 of a signed value (floored). */
const sar10 = (v: number): number => Math.floor(v / CELL);
/** Cell origin (x & ~0x3ff). */
const origin = (v: number): number => Math.floor(v / CELL) * CELL;
/** Position inside the cell (x & 0x3ff). */
const local = (v: number): number => v - origin(v);

/** Index of the corner-height table for the cell containing (x, z): row * 128 + col + 0x1020. */
export function cellIndex(x: number, z: number): number {
  return (Math.floor((z + 0x8000) / CELL) * 128 + Math.floor((x + 0x8000) / CELL)) + 0x1020;
}

/** Index of the cell-flag table for the cell containing (x, z): row * 64 + col. */
export function flagIndex(x: number, z: number): number {
  return Math.floor((z + 0x8000) / CELL) * 64 + Math.floor((x + 0x8000) / CELL);
}

/** Triangle of a point from its cell-local (u, v): 1 on the u <= v side, 0 on the other. */
const triangle = (u: number, v: number): 0 | 1 => (u <= v ? 1 : 0);

function at(arr: ArrayLike<number>, i: number): number {
  return arr[i] ?? 0;
}

/**
 * Surface height at cell-local (u, v) of the cell with table index idx. Corners: a = T[idx] at (0,0),
 * b = T[idx+1] at (1,0), c = T[idx+128] at (0,1), d = T[idx+129] at (1,1). Triangle 0 is (a, b, d),
 * triangle 1 is (a, c, d); each is interpolated linearly with the >> 10 of the game.
 */
export function surfaceHeight(t: CollisionTables, idx: number, u: number, v: number, tri: 0 | 1): number {
  const a = at(t.heights, idx), b = at(t.heights, idx + 1);
  const c = at(t.heights, idx + 128), d = at(t.heights, idx + 129);
  const acc = tri === 0 ? (b - a) * u + (d - b) * v : (c - a) * v + (d - c) * u;
  return a + sar10(acc);
}

/** Surface height (game sign, y grows downwards) under the world point (x, z), with the walk's own lookup. */
export function surfaceAt(t: CollisionTables, x: number, z: number): number {
  const u = local(x), v = local(z);
  return surfaceHeight(t, cellIndex(x, z), u, v, triangle(u, v));
}

/** Flag of the cell under (x, z): FLAG_HIT_BIT when its 0x80 bit is set, else FLAG_HIT. */
function hitFlagAt(t: CollisionTables, x: number, z: number): number {
  return (at(t.flags, flagIndex(x, z)) & 0x80) !== 0 ? FLAG_HIT_BIT : FLAG_HIT;
}

/**
 * Hit point on the segment from prev (clearance cp) to a later point (clearance cq):
 * P + (Q - P) * (-cp) / (cq - cp), each coordinate truncated and stored as int16.
 */
function interpolateHit(p: Vec3, q: Vec3, cp: number, cq: number): Vec3 {
  const den = cq - cp;
  if (den === 0) return [s16(p[0]), s16(p[1]), s16(p[2])];
  const f = (k: 0 | 1 | 2): number => s16(cdiv((p[k] - q[k]) * cp, den) + p[k]);
  return [f(0), f(1), f(2)];
}

/** The point where a step leaves its triangle: local (eu, ev), and the way there as along / total of the segment. */
interface StepEnd {
  eu: number;
  ev: number;
  along: number;
  total: number;
}

/** The game's unsigned compare: `along` goes the same way as `total` and not further. */
const onSegment = (along: number, total: number): boolean =>
  (total > 0 ? along >= 0 && along <= total : along <= 0 && along >= total);

/**
 * Where the segment from P (local pu, pv) to C (local cu, cv) leaves the triangle of P (0x401ce4..0x402080). The game
 * tests the two edges of the triangle and then the diagonal u = v, and takes the first one that lies on the segment. An
 * edge is passed by one unit, and from triangle 1 the diagonal too, so the next step starts on the other side. Returns
 * null when C is reached first.
 */
export function nextEvent(pu: number, pv: number, cu: number, cv: number): StepEnd | null {
  const du = cu - pu, dv = cv - pv;
  const upper = triangle(pu, pv);
  const inside = (v: number, lo: number, hi: number): boolean => v >= lo && v <= hi;
  if (dv !== 0) {
    const along = (upper ? CELL : -1) - pv;
    const eu = upper ? cdiv(along * du, dv) + pu : pu - cdiv((pv + 1) * du, dv);
    if (inside(eu, -1, CELL + upper) && onSegment(along, dv)) return { eu, ev: pv + along, along, total: dv };
  }
  if (du !== 0) {
    const along = (upper ? -1 : CELL) - pu;
    const ev = upper ? pv - cdiv((pu + 1) * dv, du) : cdiv(along * dv, du) + pv;
    if (inside(ev, -1 - upper, CELL) && onSegment(along, du)) return { eu: pu + along, ev, along, total: du };
  }
  if (du === dv) return null;
  const eu = cdiv(cu * pv - cv * pu + (upper ? du : 0), du - dv), ev = eu - upper;
  const [along, total] = dv !== 0 ? [ev - pv, dv] : [eu - pu, du];
  return inside(eu, -1, CELL + upper) && onSegment(along, total) ? { eu, ev, along, total } : null;
}

/**
 * The shot collision test FUN_004019b0 (P8.3a). Sets rec.hit and rec.flag and returns the flag, or -1 when
 * the mode-0 scan aborts. The mode is the game's second argument: 0 runs the scan and the step hooks, 1
 * returns at the first hit with no hooks, any other value runs the step hooks only.
 */
export function collide(rec: ShotRecord, t: CollisionTables, mode: number, hooks: WalkHooks = {}): number {
  rec.flag = 0;
  const [px0, py0, pz0] = rec.prev;
  const [cx, cy, cz] = rec.cur;

  // Gate 1: the vertical step must lie in -0x7fff..0x7ffe, otherwise no test.
  const dy = cy - py0;
  if (dy > 0x7ffe || dy < -0x7fff) return 0;

  // Gate 2 and the step limits: inside the world and no step of 0x8000 or more on either axis.
  const inWorld = cx < 0x7c00 && cz < 0x7c00
    && cx - px0 < 0x8000 && cx - px0 > -0x8001 && cz - pz0 < 0x8000 && cz - pz0 > -0x8001;
  // Start: the previous point already within the hit band of its cell returns at once, with no hooks.
  const h0 = surfaceAt(t, px0, pz0);
  if (!inWorld) return outOfWorld(rec, mode, hooks, h0);
  if (((py0 - h0) >>> 0) < HIT_BAND) {
    rec.hit = [s16(px0), s16(py0), s16(pz0)];
    rec.flag = FLAG_HIT;
    return FLAG_HIT;
  }

  const target = cellIndex(cx, cz);
  let prev: Vec3 = [px0, py0, pz0];
  let surface = h0;
  for (let steps = 0; steps < MAX_STEPS; steps++) {
    const [px, py, pz] = prev;
    const ox = origin(px), oz = origin(pz);
    const pu = px - ox, pv = pz - oz;
    const cu = cx - ox, cv = cz - oz;
    const pcell = cellIndex(px, pz);
    const ptri = triangle(pu, pv);

    // Terminal A: the previous point is in the target cell with the same triangle as the current point.
    if (pcell === target && ptri === triangle(cu, cv)) {
      const cc = cy - surfaceHeight(t, target, cu, cv, ptri);
      return terminal(rec, t, mode, hooks, { prev, surface, cc, band: true, pcell, pu, pv, ptri });
    }

    const ev = nextEvent(pu, pv, cu, cv);
    if (ev === null) {
      // Terminal B: C is reached in this cell; any point below the surface counts as a hit.
      const cc = cy - surfaceHeight(t, pcell, cu, cv, ptri);
      return terminal(rec, t, mode, hooks, { prev, surface, cc, band: false, pcell, pu, pv, ptri });
    }

    // The event point, in absolute coordinates; its height is taken in the cell that contains it.
    const ex = ox + ev.eu, ez = oz + ev.ev;
    const ey = py + cdiv((cy - py) * ev.along, ev.total);
    const enext: Vec3 = [ex, ey, ez];
    const toSurface = surfaceAt(t, ex, ez);
    const ecc = ey - toSurface;
    const step: WalkSegment = { from: prev, to: enext, fromSurface: surface, toSurface };
    if ((ecc >>> 0) < HIT_BAND) {
      const hP = surfaceHeight(t, pcell, pu, pv, ptri);
      rec.hit = interpolateHit(prev, enext, py - hP, ecc);
      rec.flag = hitFlagAt(t, rec.hit[0], rec.hit[2]);
      return endStep(rec, mode, hooks, step);
    }

    // No hit at the event: go on from it, with the step hooks.
    prev = enext;
    surface = toSurface;
    const flag = endStep(rec, mode, hooks, step);
    if (flag !== 0) return flag;
  }
  // Safety stop (never reached by a real shot): no hit.
  return endStep(rec, mode, hooks);
}

/**
 * Terminal step at the current point. `cc` is the clearance of the current point and `pcell`, `pu`, `pv`,
 * `ptri` the previous point's cell and local position. Terminal A (band) hits when 0 <= cc < 0x2000;
 * terminal B hits when cc > 0. A hit is interpolated between the previous point and the current point.
 */
function terminal(
  rec: ShotRecord, t: CollisionTables, mode: number, hooks: WalkHooks,
  end: { prev: Vec3; surface: number; cc: number; band: boolean; pcell: number; pu: number; pv: number; ptri: 0 | 1 },
): number {
  let flag = 0;
  const hit = end.band ? (end.cc >>> 0) < HIT_BAND : end.cc > 0;
  if (hit) {
    const hP = surfaceHeight(t, end.pcell, end.pu, end.pv, end.ptri);
    rec.hit = interpolateHit(end.prev, rec.cur, end.prev[1] - hP, end.cc);
    flag = hitFlagAt(t, rec.hit[0], rec.hit[2]);
  }
  rec.flag = flag;
  const step = end.band ? { from: end.prev, to: rec.cur, fromSurface: end.surface, toSurface: rec.cur[1] - end.cc } : undefined;
  return endStep(rec, mode, hooks, step);
}

/** End of a step: mode 0 scans first (-1 aborts), mode 1 returns at once, other modes run the hooks. Returns the flag. */
function endStep(rec: ShotRecord, mode: number, hooks: WalkHooks, step?: WalkSegment): number {
  if (mode === 0) {
    if (hooks.scan && hooks.scan(step) === -1) return -1;
  } else if (mode === 1) {
    return rec.flag;
  }
  hooks.onStep?.(rec.flag, step);
  return rec.flag;
}

/**
 * Clamps the end of a segment to the world, as the out-of-world branch does: an axis whose step exceeds
 * 0x8000 is wrapped by 0x10000, then x and z are clamped to [-0x8000, 0x7bff] along the segment.
 */
export function clampToWorld(prev: Vec3, cur: Vec3): Vec3 {
  const [px, , pz] = prev;
  let [cx, cy, cz] = cur;
  const wrap = (c: number, p: number): number => {
    const d = c - p;
    if (d >= 0x8000) return c - 0x10000;
    if (d < -0x8000) return c + 0x10000;
    return c;
  };
  cx = wrap(cx, px);
  cz = wrap(cz, pz);
  if (cx < -0x8000) {
    if (cx !== px) cz = pz - cdiv((cz - pz) * (px + 0x8000), cx - px);
    cx = -0x8000;
  } else if (cx > 0x7bff) {
    if (cx !== px) cz = cdiv((cz - pz) * (0x7bff - px), cx - px) + pz;
    cx = 0x7bff;
  }
  if (cz < -0x8000) {
    if (cz !== pz) cx = px - cdiv((cx - px) * (pz + 0x8000), cz - pz);
    cz = -0x8000;
  } else if (cz > 0x7bff) {
    if (cz !== pz) cx = cdiv((cx - px) * (0x7bff - pz), cz - pz) + px;
    cz = 0x7bff;
  }
  return [cx, cy, cz];
}

/**
 * Out-of-world branch: the flag, and the hooks as at the end of a walk. The record keeps its hit point. The game takes the
 * surface heights of an earlier walk for this step; here it is the one under its start.
 */
function outOfWorld(rec: ShotRecord, mode: number, hooks: WalkHooks, surface: number): number {
  rec.flag = FLAG_OUT_OF_WORLD;
  return endStep(rec, mode, hooks, { from: rec.prev, to: clampToWorld(rec.prev, rec.cur), fromSurface: surface, toSurface: surface });
}

/**
 * Builds the tables the way the loader FUN_00436330 does (notes/P8.3ba-collision-tables.md): heights from
 * `Level%.2d.pln` (a 4-byte header, then 0x8000 bytes of int16 that are negated) and flags from
 * `Level%.2d.hmm` (0x1000 bytes, used as they are). The arguments are the file contents.
 */
export function loadCollisionTables(pln: Uint8Array, hmm: Uint8Array): CollisionTables {
  if (pln.length < 4 + 2 * HEIGHT_COUNT) throw new RangeError('pln too short for the height table');
  if (hmm.length < FLAG_COUNT) throw new RangeError('hmm too short for the flag table');
  const view = new DataView(pln.buffer, pln.byteOffset, pln.byteLength);
  const heights = new Int16Array(HEIGHT_COUNT);
  for (let i = 0; i < HEIGHT_COUNT; i++) heights[i] = -view.getInt16(4 + 2 * i, true);
  return { heights, flags: Uint8Array.from(hmm.subarray(0, FLAG_COUNT)) };
}
