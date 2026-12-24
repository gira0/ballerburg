// Craters that blasts leave on the ground (P8.4fl), after FUN_00430a80 (new) and FUN_004307a0 (fading): a picture laid over
// the triangles of the terrain. Render units, y down.
import { surfaceAt, type CollisionTables } from '../collision.js';
import { CELL_UNITS, GRID, HALF, WORLD_PER_UNIT } from './terrainMesh.js';

/** A crater stays as it is, then fades by a 255th per tick. */
const STAYS = 960, FADES = 255;
/** The game has room for some 1000 triangles; the oldest crater goes first. */
const MOST = 128;

/** Corners of a crater's triangles: x, y, z, u, v each. */
export interface Crater { readonly corners: Float32Array; readonly since: number }

type Corner = readonly [x: number, z: number];

/** Cuts a polygon at one side of the square: keeps what has `inside` >= 0. */
function cut(polygon: readonly Corner[], inside: (p: Corner) => number): Corner[] {
  const out: Corner[] = [];
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length]!, a = inside(p), b = inside(q);
    if (a >= 0) out.push(p);
    if ((a > 0 && b < 0) || (a < 0 && b > 0)) out.push([p[0] + ((q[0] - p[0]) * a) / (a - b), p[1] + ((q[1] - p[1]) * a) / (a - b)]);
  });
  return out;
}

/** The ground square of half side `radius` around x, z (all in world units), or undefined when it leaves the map. */
export function craterCorners(tables: CollisionTables, x: number, z: number, radius: number): Float32Array | undefined {
  const edge = 0x8000;
  if (x - radius < -edge || z - radius < -edge || x + radius >= edge || z + radius >= edge) return undefined;
  const x0 = (x - radius) / WORLD_PER_UNIT, z0 = (z - radius) / WORLD_PER_UNIT, side = (2 * radius) / WORLD_PER_UNIT;
  const x1 = x0 + side, z1 = z0 + side;
  const cell = (v: number): number => Math.floor((v + HALF) / CELL_UNITS);
  const heights = new Map<number, number>();
  const height = (col: number, row: number): number => {
    const key = row * GRID + col;
    let y = heights.get(key);
    if (y === undefined) {
      y = surfaceAt(tables, Math.min(edge - 1, (col * CELL_UNITS - HALF) * WORLD_PER_UNIT), Math.min(edge - 1, (row * CELL_UNITS - HALF) * WORLD_PER_UNIT)) / WORLD_PER_UNIT;
      heights.set(key, y);
    }
    return y;
  };
  const out: number[] = [];
  // Columns and rows past the last drawn cell have no ground.
  for (let row = cell(z0); row <= Math.min(GRID - 2, cell(z1)); row++) {
    for (let col = cell(x0); col <= Math.min(GRID - 2, cell(x1)); col++) {
      const left = col * CELL_UNITS - HALF, top = row * CELL_UNITS - HALF, right = left + CELL_UNITS, bottom = top + CELL_UNITS;
      const y00 = height(col, row), y10 = height(col + 1, row), y01 = height(col, row + 1), y11 = height(col + 1, row + 1);
      // The diagonal runs from (0,0) to (1,1), as in the terrain.
      for (const upper of [true, false]) {
        let polygon: Corner[] = upper ? [[right, bottom], [right, top], [left, top]] : [[left, top], [left, bottom], [right, bottom]];
        for (const inside of [(p: Corner) => p[0] - x0, (p: Corner) => x1 - p[0], (p: Corner) => p[1] - z0, (p: Corner) => z1 - p[1]]) {
          polygon = cut(polygon, inside);
        }
        const corner = ([px, pz]: Corner): number[] => {
          const s = (px - left) / CELL_UNITS, t = (pz - top) / CELL_UNITS;
          const y = upper ? y00 + s * (y10 - y00) + t * (y11 - y10) : y00 + t * (y01 - y00) + s * (y11 - y01);
          return [px, y, pz, (px - x0) / side, (pz - z0) / side];
        };
        for (let i = 1; i + 1 < polygon.length; i++) out.push(...corner(polygon[0]!), ...corner(polygon[i]!), ...corner(polygon[i + 1]!));
      }
    }
  }
  return Float32Array.from(out);
}

export class Craters {
  list: Crater[] = [];
  constructor(private readonly tables: CollisionTables) {}

  add(x: number, z: number, radius: number, clock: number): void {
    const corners = craterCorners(this.tables, x, z, radius);
    if (!corners) return;
    this.list.push({ corners, since: clock });
    if (this.list.length > MOST) this.list.shift();
  }

  tick(clock: number): void {
    if (this.list[0] && clock - this.list[0].since >= STAYS + FADES) this.list.shift();
  }
}

/** Opacity of a crater, 0..1. */
export const craterAlpha = (c: Crater, clock: number): number => Math.max(0, Math.min(1, 1 - (clock - c.since - STAYS) / FADES));
