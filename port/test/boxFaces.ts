// Made-up collision faces for tests that run without the game's EXE.
import type { Face } from '../src/sim/faces.js';

/** Upright walls, `half` units from the centre of a building of any type, and a flat roof `height` units high (y grows downwards). */
export function box(half: number, height: number): Face[] {
  const one = 1 << 14;
  const sides = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  const roof: Face = {
    plane: [0, -one, 0, -height * one],
    edges: sides.map(([x, z]) => [x * one, 0, z * one, -half * one] as const),
  };
  return [roof, ...sides.map(([x, z]): Face => ({
    plane: [x * one, 0, z * one, -half * one],
    edges: [
      [0, -one, 0, -height * one], [0, one, 0, -10 * one],
      [z * one, 0, x * one, -half * one], [-z * one, 0, -x * one, -half * one],
    ],
  }))];
}
