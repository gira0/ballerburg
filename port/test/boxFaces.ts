// Made-up collision faces for tests that run without the game's EXE.
import type { Face } from '../src/sim/faces.js';

/** Upright walls around a building of any type, `half` units from its centre and `height` units high (y grows downwards). */
export function box(half: number, height: number): Face[] {
  const one = 1 << 14;
  return ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).map(([x, z]): Face => ({
    plane: [x * one, 0, z * one, -half * one],
    edges: [
      [0, -one, 0, -height * one], [0, one, 0, -10 * one],
      [z * one, 0, x * one, -half * one], [-z * one, 0, -x * one, -half * one],
    ],
  }));
}
