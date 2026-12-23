// Wall pieces pick their shape from their neighbours: 0x42cff0 (P8.3lcc; notes/P8.3lcc-removal-losses.md).
// Checked against the original function run in an emulator (tools_src/removal_losses_vectors.py), not in play.

import { GRID_COLS, GRID_ROWS, type Castle } from './removal.js';

/** Pairs (shape, quarter turns) per neighbour mask, bytes at 0x519274. */
export const WALL_SHAPE_TABLE_VA = 0x519274;
export const WALL_SHAPES: readonly (readonly [shape: number, turns: number])[] = [
  [5, 0], [4, 1], [4, 2], [3, 2], [4, 3], [2, 1], [3, 3], [1, 3],
  [4, 0], [3, 1], [2, 0], [1, 2], [3, 0], [1, 1], [1, 0], [0, 0],
];

/** Types 0..5 are small walls and 6..11 large ones, six shapes each. Types 12..14 connect to both. */
const LARGE_WALL = 6;
const FIRST_CONNECTOR = 12;
const LAST_CONNECTOR = 14;

/** Neighbours as (row step, column step), in the order of the mask bits 1, 2, 4, 8. */
const NEIGHBOURS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const;

function cellAt(castle: Castle, b: number, c: number) {
  if (b < 0 || b >= GRID_ROWS || c < 0 || c >= GRID_COLS) return undefined;
  return castle.cells[castle.cellGrid[b * GRID_COLS + c]!];
}

/**
 * Give the wall piece at (b, c) the shape and turn that fit its neighbours; the size class and durability stay.
 * With `spread`, the walls next to the tile are done as well. Around a small wall only small walls change, around
 * anything else (also an empty tile) both sizes do.
 */
export function reshapeWalls(castle: Castle, b: number, c: number, spread = true): void {
  const cell = cellAt(castle, b, c);
  const small = cell !== undefined && cell.type < LARGE_WALL;
  let mask = 0;
  NEIGHBOURS.forEach(([db, dc], bit) => {
    const type = cellAt(castle, b + db, c + dc)?.type;
    if (type === undefined || type > LAST_CONNECTOR) return;
    const connector = type >= FIRST_CONNECTOR;
    const smallNeighbour = type < LARGE_WALL;
    if (connector || smallNeighbour === small) mask |= 1 << bit;
    if (spread && !connector && (smallNeighbour || !small)) reshapeWalls(castle, b + db, c + dc, false);
  });
  if (cell === undefined || cell.type >= FIRST_CONNECTOR) return;
  const [shape, turns] = WALL_SHAPES[mask]!;
  cell.type = (small ? 0 : LARGE_WALL) + shape;
  cell.flags = (cell.flags & 0xcfff) | (turns << 12);
}
