// The port's ground, colours and trees in the byte layouts of tools_src/terrain_vectors.py, to compare with the original.
import type { Tree } from '../src/render/scenery.js';
import { GRID, type TerrainMesh } from '../src/render/terrainMesh.js';

/**
 * Per cell, row by row: two triangles of a texture id and three corners (x, y, z, grid corner, u, v). Zero is written
 * without a sign: the original stores +0 where the negated height 0 gives -0 here.
 */
export function canonicalGround(mesh: TerrainMesh): Buffer {
  const cells = (GRID - 1) ** 2;
  const out = Buffer.alloc(cells * 2 * (2 + 3 * 22));
  for (const run of mesh.runs) {
    for (let at = run.first; at < run.first + run.count; at += 3) {
      const ids = [0, 1, 2].map((k) => mesh.indices[at + k]!);
      const first = Math.min(...ids.map((i) => mesh.corners[i]!));
      const cell = Math.floor(first / GRID) * (GRID - 1) + (first % GRID);
      // A cell's six indices start at a multiple of six: the first triangle, then the second.
      let to = (cell * 2 + ((at / 3) % 2)) * (2 + 3 * 22);
      to = out.writeUInt16LE(run.texture, to);
      for (const i of ids) {
        for (let k = 0; k < 3; k++) to = out.writeFloatLE(mesh.positions[3 * i + k]! + 0, to);
        to = out.writeUInt16LE(mesh.corners[i]!, to);
        for (let k = 0; k < 2; k++) to = out.writeFloatLE(mesh.uvs[2 * i + k]!, to);
      }
    }
  }
  return out;
}

/** Per tree: x, y, z, half width, half height, picture, corner. */
export function canonicalTrees(trees: readonly Tree[]): Buffer {
  const out = Buffer.alloc(trees.length * 23);
  let to = 0;
  for (const t of trees) {
    for (const v of [t.x, t.y, t.z, t.halfWidth, t.halfHeight]) to = out.writeFloatLE(v, to);
    to = out.writeUInt8(t.picture, to);
    to = out.writeUInt16LE(t.corner, to);
  }
  return out;
}
