// Terrain geometry of a level for the 3D view (P8.4f), after FUN_00480370 and FUN_0044d500.
// Units: 20 per cell, y down, as in the game's renderer (world units of collision.ts divided by 51.2).
import { surfaceAt, type CollisionTables } from '../collision.js';
import { type HmmGrid } from '../levelFiles.js';

export const GRID = 128;
/** World units of the game logic per unit of the renderer. */
export const WORLD_PER_UNIT = 51.2;
export const CELL_UNITS = 20;
/** Units from the grid's first corner to the world origin. */
export const HALF = 1280;
/** The .tex id of texture 0 of a level. */
export const TERRAIN_TEXTURE_BASE = 1000;
/** Edge of the light picture (Level\LevelNN.jpg): 16 x 16 tiles of one vertex colour per grid corner. */
export const LIGHT_EDGE = 2048;
const TILES = 16;
/**
 * The game packs the ground textures into pages, each with a border of 8 pixels, and samples from one pixel inside a
 * tile to one pixel before its far edge: the table of texture coordinates it builds at 0x480870 for tiles of 128 pixels.
 * Only a card too small for two tiles on a page samples the whole tile (0x437710).
 */
const INSET = 1 / 128;

export interface TerrainMesh {
  /** Four vertices per drawn cell. */
  readonly positions: Float32Array;
  readonly uvs: Float32Array;
  /** Grid corner (row * 128 + column) of each vertex, for the light and the transparency. */
  readonly corners: Uint16Array;
  readonly indices: Uint32Array;
  /** One run of indices per texture id (already with TERRAIN_TEXTURE_BASE). */
  readonly runs: readonly { readonly texture: number; readonly first: number; readonly count: number }[];
}

/** Texture ids (0-based) of the drawn cells; the last row and column hold a fill value and are never drawn. */
export function terrainTextures(grid: HmmGrid): Map<number, number> {
  const cells = new Map<number, number>();
  for (let row = 0; row < GRID - 1; row++) {
    for (let col = 0; col < GRID - 1; col++) {
      const id = grid.textureIds[row * GRID + col]!;
      cells.set(id, (cells.get(id) ?? 0) + 1);
    }
  }
  return cells;
}

/** `corners` are the EXE's eight orientation records (exeTables.ts). */
export function buildTerrain(grid: HmmGrid, corners: readonly (readonly number[])[]): TerrainMesh {
  const cellCount = (GRID - 1) ** 2;
  const positions = new Float32Array(cellCount * 12), uvs = new Float32Array(cellCount * 8);
  const cornerIds = new Uint16Array(cellCount * 4), indices = new Uint32Array(cellCount * 6);
  const runs: { texture: number; first: number; count: number }[] = [];
  const next = new Map<number, number>();
  let first = 0;
  for (const [id, cells] of [...terrainTextures(grid)].sort((a, b) => a[0] - b[0])) {
    runs.push({ texture: TERRAIN_TEXTURE_BASE + id, first, count: 6 * cells });
    next.set(id, first);
    first += 6 * cells;
  }
  let vertex = 0;
  for (let row = 0; row < GRID - 1; row++) {
    for (let col = 0; col < GRID - 1; col++) {
      const cell = row * GRID + col;
      const id = grid.textureIds[cell]!;
      const uv = corners[grid.orientations[cell]!];
      if (!uv) throw new RangeError(`cell ${cell}: orientation ${grid.orientations[cell]}`);
      const base = vertex;
      for (let c = 0; c < 4; c++, vertex++) {
        const x = col + (c & 1), z = row + (c >> 1);
        const corner = z * GRID + x;
        // Stored heights grow upwards; the game negates them on load.
        positions.set([x * CELL_UNITS - HALF, -grid.heights[corner]! / WORLD_PER_UNIT, z * CELL_UNITS - HALF], 3 * vertex);
        uvs.set([uv[2 * c]! ? 1 - INSET : INSET, uv[2 * c + 1]! ? 1 - INSET : INSET], 2 * vertex);
        cornerIds[vertex] = corner;
      }
      const at = next.get(id)!;
      // The diagonal runs from (0,0) to (1,1), as in the collision lookup.
      indices.set([base + 3, base + 1, base, base + 2, base + 3, base], at);
      next.set(id, at + 6);
    }
  }
  return { positions, uvs, corners: cornerIds, indices, runs };
}

/**
 * Vertex colours (RGBA, one per grid corner) at an hour tile 0..255. `light` is the decoded picture, top row first, 4
 * bytes per pixel; the tiles count from its bottom left. `alpha` is Level\LevelNN.alp: the map fades out at its rim.
 */
export function terrainColours(light: ArrayLike<number>, alpha: Uint8Array, hour: number): Uint8Array {
  if (light.length !== LIGHT_EDGE * LIGHT_EDGE * 4) throw new RangeError('light picture is not 2048 x 2048');
  if (alpha.length !== GRID * GRID) throw new RangeError('alpha record size');
  const out = new Uint8Array(GRID * GRID * 4);
  const left = (hour % TILES) * GRID, bottom = Math.floor(hour / TILES) * GRID;
  for (let row = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const from = 4 * ((LIGHT_EDGE - 1 - bottom - row) * LIGHT_EDGE + left + col);
      const to = 4 * (row * GRID + col);
      out[to] = light[from]!;
      out[to + 1] = light[from + 1]!;
      out[to + 2] = light[from + 2]!;
      out[to + 3] = alpha[row * GRID + col]!;
    }
  }
  return out;
}

/** Height (y, down) under a point in render units. */
export function groundAt(tables: CollisionTables, x: number, z: number): number {
  const limit = HALF - 2 * CELL_UNITS;
  const clamp = (v: number): number => Math.floor(Math.min(limit, Math.max(-limit, v)) * WORLD_PER_UNIT);
  return surfaceAt(tables, clamp(x), clamp(z)) / WORLD_PER_UNIT;
}
