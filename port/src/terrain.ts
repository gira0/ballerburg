// Terrain scatter per seed (P8.3g). Port of the RNG and of the scatter routine FUN_004013f0 up to the
// height lookup, as reproduced in tools_src/terrain_rng.py (notes/P4.2-terrain-rng.md, P4.2c, P7.3b).
//
// Given the level's `tre` table (0x3000 bytes = 3 layers of 0x1000 bytes, read from the user's own
// media) and a seed, the scatter returns the (x, y, layer) placements in the game's order.
// The heights come from the .pln table (FUN_00401540) and are not reproduced here.
// No game bytes are embedded: callers pass in bytes read from the user's own media.

/** Bytes of the `tre` table: 3 layers of 0x1000 bytes (the loader's read size, see levelFiles.ts). */
export const TRE_SIZE = 0x3000;
/** Scan grid: 63 x 63 cells per layer, row stride 0x40 (FUN_00401360). */
const GRID_STRIDE = 0x40;
const SCAN = 0x3f;
/** Points per call when the count is below 0x1001: count / 3 per layer (FUN_004013f0). */
const CAP_COUNT = 0x1001;
const CAP_PER_LAYER = 0x555;
/** Cell grid offset: column/row index k maps to (k - 0x21) * 0x400 (0x21 = 33, 0x400 = 1024 units). */
const CELL_BIAS = 0x21;
const CELL_SIZE = 0x400;

export interface Placement {
  x: number;
  y: number;
  layer: number;
}

export interface ScatterResult {
  placements: Placement[];
  /** Points whose column search hit k == 0, which reads T[-1]; modelled as 0 (see scatter_layer). */
  zeroReads: number;
  /** RNG state after the call. The scatter saves and restores it, so this equals the state it was given. */
  state: number;
}

/** Mask-free LCG of the game (FUN_00411ee0 / FUN_00411ef0). State is a uint32. */
export class GameRand {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** FUN_00411ef0: state = state * 0x343fd + 0x269ec3 (mod 2^32); return (state >> 16) & 0x7fff. */
  next(): number {
    this.state = (Math.imul(this.state, 0x343fd) + 0x269ec3) >>> 0;
    return (this.state >>> 16) & 0x7fff;
  }

  get value(): number {
    return this.state;
  }

  set value(s: number) {
    this.state = s >>> 0;
  }
}

/** The seed the game stores before each level load: timeGetTime() & 0xffff (P4.2c). */
export function levelSeed(clockMs: number): number {
  return clockMs & 0xffff;
}

/** FUN_00401360: running sum over the 63 x 63 scanned bytes, outer i (column), inner j (row). */
export function prefixTable(grid: Uint8Array): { table: Uint32Array; total: number } {
  const table = new Uint32Array(GRID_STRIDE * GRID_STRIDE);
  let run = 0;
  for (let i = 0; i < SCAN; i++) {
    for (let j = 0; j < SCAN; j++) {
      run += grid[i + GRID_STRIDE * j]!;
      table[i + GRID_STRIDE * j] = run;
    }
  }
  return { table, total: run };
}

/** FUN_004013b0: draw r with (r & mask) < total, by rejection. */
function pickMasked(rng: GameRand, mask: number, total: number): number {
  for (;;) {
    let r = rng.next();
    if (mask > 0x7fff) {
      r |= rng.next() << 15;
    }
    const m = r & mask;
    if (total > m) {
      return m;
    }
  }
}

/** T[idx] with idx < 0 read as 0 (the zero-filled table; see scatterLayer). */
function at(table: Uint32Array, idx: number): number {
  return idx < 0 ? 0 : table[idx]!;
}

function scatterLayer(
  rng: GameRand,
  table: Uint32Array,
  total: number,
  count: number,
  layer: number,
  counter: { zeroReads: number },
): Placement[] {
  const out: Placement[] = [];
  if (total === 0) {
    return out;
  }
  let mask = 1;
  while (mask < total) {
    mask = mask * 2 + 1;
  }
  for (let n = 0; n < count; n++) {
    const r = pickMasked(rng, mask, total);
    // column: first i with r <= T[i, 0]
    let k = 0;
    while (k < SCAN && !(r <= table[k]!)) {
      k++;
    }
    if (k === 0) {
      // The original reads T[-1]: the word before the malloc'd table, and for j >= 1 a never-written
      // heap word. Neither is determined by the seed, so both are modelled as 0 (same as terrain_rng.py).
      // About half the golden seeds reach it (2-4 times each). Five of the seven game-checked seeds
      // (12345, 14839, 30000, 47173, 65535) do, and their placements match the game (notes/P8.3hb-terrain-k0-correction.md).

      counter.zeroReads++;
    }
    // row: first j with r <= T[k-1, j]
    let j = 0;
    while (j < SCAN && !(r <= at(table, k - 1 + GRID_STRIDE * j))) {
      j++;
    }
    const x = (rng.next() & 0x3ff) + (k - CELL_BIAS) * CELL_SIZE;
    const y = (rng.next() & 0x3ff) + (j - CELL_BIAS) * CELL_SIZE;
    out.push({ x, y, layer });
  }
  return out;
}

/**
 * FUN_004013f0(tre, ., count): the 2000-point level scatter, before the height lookup.
 * `preDraws` is the number of LCG steps made after the reseed and before the call (FUN_00411f20,
 * only when level record byte 0xF1 is non-zero). The golden vectors have 0 in every captured load.
 */
export function scatter(
  tre: Uint8Array,
  seed: number,
  count = 2000,
  preDraws = 0,
): ScatterResult {
  if (tre.length < TRE_SIZE) {
    throw new RangeError(`scatter: tre needs ${TRE_SIZE} bytes, got ${tre.length}`);
  }
  const rng = new GameRand(seed);
  for (let n = 0; n < preDraws; n++) {
    rng.next();
  }
  const saved = rng.value;
  const perLayer = count < CAP_COUNT ? Math.floor(count / 3) : CAP_PER_LAYER;
  const placements: Placement[] = [];
  const counter = { zeroReads: 0 };
  for (let layer = 0; layer < 3; layer++) {
    const grid = tre.subarray(layer * 0x1000, (layer + 1) * 0x1000);
    const { table, total } = prefixTable(grid);
    placements.push(...scatterLayer(rng, table, total, perLayer, layer, counter));
  }
  rng.value = saved; // FUN_004013f0 stores the saved state back on exit
  return { placements, state: rng.value, zeroReads: counter.zeroReads };
}
