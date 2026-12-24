// The sky dome (P8.4f): nine rings of 32 segments, built at 0x431e34 and drawn by FUN_0047f4a0. Render units, y down.
const HEIGHTS = [-0.28, 0, 0.08, 0.2, 0.36, 0.56, 0.8, 0.92, 1];
const SEGMENTS = 32;
const RADIUS = 6000;
const LOWERED = 650;
const BANDS = 8;
/** Level\LevelNN.him: 256 hours of 8 RGB colours, from the zenith (0) to the horizon (7). */
export const SKY_BYTES = 256 * BANDS * 3;

export function skyMesh(): { positions: Float32Array; indices: Uint16Array } {
  const positions: number[] = [], indices: number[] = [];
  HEIGHTS.forEach((h, ring) => {
    // The lowest and the highest ring close the dome in one point each.
    const r = ring === 0 || ring === HEIGHTS.length - 1 ? 0 : RADIUS * Math.sqrt(1 - h * h);
    for (let s = 0; s <= SEGMENTS; s++) {
      const a = (2 * Math.PI * s) / SEGMENTS;
      positions.push(r * Math.sin(a), LOWERED - RADIUS * h, r * Math.cos(a));
    }
  });
  const row = SEGMENTS + 1;
  for (let ring = 0; ring < HEIGHTS.length - 1; ring++) {
    for (let s = 0; s < SEGMENTS; s++) {
      const a = ring * row + s;
      indices.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
    }
  }
  return { positions: Float32Array.from(positions), indices: Uint16Array.from(indices) };
}

/** Dome vertex colours (RGB bytes) at an hour tile 0..255. */
export function skyColours(sky: Uint8Array, hour: number): Uint8Array {
  const out = new Uint8Array(HEIGHTS.length * (SEGMENTS + 1) * 3);
  let to = 0;
  for (let ring = 0; ring < HEIGHTS.length; ring++) {
    const from = 3 * (BANDS * hour + (ring === 0 ? BANDS - 1 : BANDS - ring));
    for (let s = 0; s <= SEGMENTS; s++, to += 3) out.set(sky.subarray(from, from + 3), to);
  }
  return out;
}
