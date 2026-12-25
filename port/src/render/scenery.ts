// Trees and other scatter pictures on the ground (P8.4fb), after 0x437c44..0x437d40 (loading), FUN_004013f0 (where they
// stand), FUN_0044d0c0 (sizes) and FUN_0044d3a0 (what a hit does to them).
import { cellIndex, surfaceHeight, type CollisionTables } from '../collision.js';
import { scatter } from '../terrain.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

/** Trees the game sets per level: 666 of each of the three kinds. */
export const TREE_COUNT = 2000;
const KINDS = 3;
/** Pictures per level: three kinds, each whole, burnt and burnt down. */
export const TREE_PICTURES = 9;
/** Half width and half height per kind. */
const HALF_SIZES = [[2.5, 5], [2.9296875, 5.859375], [1.953125, 3.90625]] as const;
/** Trees stand this deep in the ground. */
const SUNK = Math.fround(0.1);

export interface Tree {
  /** Middle of the picture, render units. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly halfWidth: number;
  readonly halfHeight: number;
  /** Kind 0..2 + 3 x state (0 whole, 1 and 2 burnt). */
  readonly picture: number;
  /** Grid corner whose ground light falls on the tree. */
  readonly corner: number;
}

const two = (n: number): string => String(n).padStart(2, '0');
/** Archive names of a level's tree pictures, in the order of `Tree.picture`. */
export function treePictures(level: number): string[] {
  return Array.from({ length: TREE_PICTURES }, (_, i) =>
    `images\\trees\\level${two(level)}_${(i % KINDS) + 1}_${Math.floor(i / KINDS) + 1}.tga`);
}

/**
 * Ground height (world units) and light corner under a tree, as 0x401540 and 0x44d0c0 work them out. A tree of the rare
 * draw left of the world (terrain.ts, k = 0) gets those of one fixed corner, whatever its z: the game joins the two parts
 * of the index with a bitwise or, and the negative column overwrites the row.
 */
function groundUnder(tables: CollisionTables, x: number, z: number): { height: number; corner: number } {
  const corner = x < -0x8000 ? cellIndex(-1 - 0x8000, -0x8000) : cellIndex(x, z);
  const u = x & 0x3ff, v = z & 0x3ff;
  return { height: surfaceHeight(tables, corner, u, v, u <= v ? 1 : 0), corner };
}

/** Sets a level's trees. `density` is Level\LevelNN.tre; the game takes the seed from the clock. */
export function plantTrees(density: Uint8Array, tables: CollisionTables, seed: number): Tree[] {
  return scatter(density, seed, TREE_COUNT).placements.map(({ x, y: z, layer }) => {
    const [halfWidth, halfHeight] = HALF_SIZES[layer]!;
    const { height, corner } = groundUnder(tables, x, z);
    return { x: x / WORLD_PER_UNIT, y: height / WORLD_PER_UNIT - halfHeight + SUNK, z: z / WORLD_PER_UNIT,
      halfWidth, halfHeight, picture: layer, corner };
  });
}

/**
 * Trees after a hit at x, z (world units) that burns within `radius`. State 1 turns every kind into the first burnt
 * picture and state 2 gives 6, 7, 6: the game joins kind and state with a bitwise or, not a sum.
 */
export function burnTrees(trees: readonly Tree[], x: number, z: number, radius: number, state: 1 | 2): Tree[] {
  return trees.map((t) => (t.picture < KINDS * state
    && (t.x - x / WORLD_PER_UNIT) ** 2 + (t.z - z / WORLD_PER_UNIT) ** 2 < (radius / WORLD_PER_UNIT) ** 2
    ? { ...t, picture: (t.picture % KINDS) | (KINDS * state) } : t));
}
