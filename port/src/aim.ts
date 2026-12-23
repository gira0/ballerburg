// Aim and fire on the browser level view (P8.5b). Uses the integer flight model of shotPhysics.ts (P7.2)
// and returns the path as view cells, so the page can draw it over the level picture. No game art.
// Terrain: each step is tested with the collision walk (collision.ts, P8.3a) on the level's own tables, so
// a shot lands where the ground is (P8.5c). Power limit, start height and gravity as in the game (P8.3mc). No wind table.
import { cdiv, launch, step, type ShotTables, type Vec3 } from './shotPhysics.js';
import { VIEW_SIZE } from './levelView.js';
import {
  CELL, FLAG_HIT, FLAG_HIT_BIT, FLAG_OUT_OF_WORLD, collide, surfaceAt,
  type CollisionTables, type ShotRecord,
} from './collision.js';

/** Shot type the page fires: 0x22 is the base record type of P7.2. Its speed and drag come from the user's EXE. */
export const SHOT_TYPE = 0x22;
/** Gravity outside a match (the page's free shot). A match draws its own value, see matchGravity. */
export const GRAVITY = 34;
/** Gravity of a match: 33..40, drawn once at the start from the game's rand() (0x42a2a9, 0x49d9f3) and the same for all players. */
export function matchGravity(rand: number): number {
  return 0x21 + (rand & 7);
}
/** World units per view cell: the game's terrain cell (1024), so view cell = terrain cell (P8.5c). */
export const UNITS_PER_CELL = CELL;
/** Start cell of every shot (placeholder for a castle position). Inside the int16 world: rows and columns 33..94. */
export const START_CELL: readonly [number, number] = [40, 80];
/** Height of the castle block under a weapon (block classes 12 and 14 of the table at 0x534f18). */
export const BLOCK_HEIGHT = 945;
/** Types that stand on such a block: only 0x2f is measured (all four shots in shots.json start 60 + 945 above the ground). */
const ON_BLOCK: ReadonlySet<number> = new Set([0x2f]);
export const MAX_TICKS = 400;
/** 90 degrees in 1/4096 turns. */
export const ELEVATION_MAX = 1024;
/** Power range of the game: the power keys stop at 1 and 255 (0x45cc0a, 0x45ccbf), the CPU's aim routine at 255 (FUN_00422960). */
export const POWER_MIN = 1;
export const POWER_MAX = 255;
const TURN = 4096;

export interface Aim {
  /** 1/4096 turns: 0 points to +z (down the view), 1024 to +x (right). */
  heading: number;
  /** 1/4096 turns above the horizon, 0..ELEVATION_MAX. */
  elevation: number;
  power: number;
}

export function clampAim(a: Aim): Aim {
  return {
    heading: ((Math.round(a.heading) % TURN) + TURN) % TURN,
    elevation: Math.min(ELEVATION_MAX, Math.max(0, Math.round(a.elevation))),
    power: Math.min(POWER_MAX, Math.max(POWER_MIN, Math.round(a.power))),
  };
}

/** Heading that points from `from` to `to` (both cells). Undefined when they are the same cell. */
export function headingToward(from: readonly [number, number], to: readonly [number, number]): number | undefined {
  const dc = to[0] - from[0];
  const dr = to[1] - from[1];
  if (dc === 0 && dr === 0) return undefined;
  // the launch uses vx = sin(heading) and vz = cos(heading), so heading = atan2(dx, dz)
  return ((Math.round((Math.atan2(dc, dr) / (2 * Math.PI)) * TURN) % TURN) + TURN) % TURN;
}

/** Cell of a world position (x, z). Cell 64 is the centre of the view. */
export function worldToCell(x: number, z: number): [number, number] {
  const half = VIEW_SIZE / 2;
  return [Math.floor(x / UNITS_PER_CELL) + half, Math.floor(z / UNITS_PER_CELL) + half];
}

/** World position (x, z) of the centre of a cell. */
export function cellToWorld(col: number, row: number): [number, number] {
  const half = VIEW_SIZE / 2;
  return [(col - half + 0.5) * UNITS_PER_CELL, (row - half + 0.5) * UNITS_PER_CELL];
}

/** Height of a weapon's muzzle above the terrain. */
export function startHeight(tables: ShotTables, type: number = SHOT_TYPE): number {
  return tables.muzzle(type) + (ON_BLOCK.has(type) ? BLOCK_HEIGHT : 0);
}

/** Start point (world units, y down) of a shot from cell `from`: `height` above the terrain there. */
export function startPoint(terrain: CollisionTables, height: number, from: readonly [number, number] = START_CELL): Vec3 {
  const [x0, z0] = cellToWorld(from[0], from[1]);
  return [x0, surfaceAt(terrain, x0, z0) - height, z0];
}

export interface Flight {
  /** Cells the shot passes, from the start cell on; consecutive duplicates are dropped. On a hit, the hit cell is last. */
  cells: [number, number][];
  /** World positions, one per tick from the start point on; on a hit, the hit point is last (P8.5ef). */
  track: Vec3[];
  /** Why the flight stopped. */
  end: 'hit' | 'left-view' | 'max-ticks';
  ticks: number;
  /** The cell where the shot hit the terrain (end 'hit' only). */
  hit?: [number, number];
  /** The middle of the last step on a hit, else the last point inside the view: what the CPU corrects its aim from (cpuAim.ts). */
  impact: Vec3;
  /** True when the hit cell's flag byte has 0x80 (collision kind 8; end 'hit' only). */
  flagged?: boolean;
}

/**
 * `type` picks the shot's speed, drag and start height (default SHOT_TYPE, the page's shot). Flies one shot from the start cell with zero wind over the level's terrain and returns the cells it passes.
 * Each step is tested with the collision walk FUN_004019b0 in mode 1 (return at the first hit, no hooks).
 * It stops at the first hit, when it leaves the world or the view (before the int16 position can wrap),
 * or after MAX_TICKS.
 */
export function flight(
  tables: ShotTables, terrain: CollisionTables, aim: Aim, gravity = GRAVITY, from = START_CELL, type = SHOT_TYPE,
): Flight {
  const a = clampAim(aim);
  let vel = launch(tables.speed(type) * a.power, a.elevation, a.heading);
  let pos: Vec3 = startPoint(terrain, startHeight(tables, type), from);
  const drag = tables.drag(type);
  const cells: [number, number][] = [[from[0], from[1]]];
  const track: Vec3[] = [pos];
  const rec: ShotRecord = { prev: pos, cur: pos, hit: [0, 0, 0], flag: 0 };
  const addCell = (col: number, row: number): void => {
    const last = cells[cells.length - 1]!;
    if (last[0] !== col || last[1] !== row) cells.push([col, row]);
  };
  for (let t = 1; t <= MAX_TICKS; t++) {
    const before = pos;
    ({ pos, vel } = step(pos, vel, drag, [0, 0], gravity));
    rec.prev = before;
    rec.cur = pos;
    const flag = collide(rec, terrain, 1);
    if ((flag & FLAG_OUT_OF_WORLD) !== 0) return { cells, track, end: 'left-view', ticks: t, impact: before };
    if ((flag & (FLAG_HIT | FLAG_HIT_BIT)) !== 0) {
      const [hc, hr] = worldToCell(rec.hit[0], rec.hit[2]);
      addCell(hc, hr);
      track.push(rec.hit);
      const impact: Vec3 = [cdiv(before[0] + pos[0], 2), cdiv(before[1] + pos[1], 2), cdiv(before[2] + pos[2], 2)];
      return { cells, track, end: 'hit', ticks: t, impact, hit: [hc, hr], flagged: (flag & FLAG_HIT_BIT) !== 0 };
    }
    track.push(pos);
    const [col, row] = worldToCell(pos[0], pos[2]);
    if (col < 0 || row < 0 || col >= VIEW_SIZE || row >= VIEW_SIZE) return { cells, track, end: 'left-view', ticks: t, impact: before };
    addCell(col, row);
  }
  return { cells, track, end: 'max-ticks', ticks: MAX_TICKS, impact: pos };
}
