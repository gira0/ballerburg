// Aim and fire on the browser level view (P8.5b). Uses the integer flight model of shotPhysics.ts (P7.2)
// and returns the path as view cells, so the page can draw it over the level picture. No game art.
// Terrain: each step is tested with the collision walk (collision.ts, P8.3a) on the level's own tables, so
// a shot lands where the ground is (P8.5c). Not part of this task: wind table, per-player gravity.
import { launch, step, type ShotTables, type Vec3 } from './shotPhysics.js';
import { VIEW_SIZE } from './levelView.js';
import {
  CELL, FLAG_HIT, FLAG_HIT_BIT, FLAG_OUT_OF_WORLD, collide, surfaceAt,
  type CollisionTables, type ShotRecord,
} from './collision.js';

/** Shot type the page fires: 0x22 is the base record type of P7.2. Its speed and drag come from the user's EXE. */
export const SHOT_TYPE = 0x22;
/** Gravity the page uses: 34, the first value of the golden vectors (tools_src/golden/shots.json). Per player in the game. */
export const GRAVITY = 34;
/** World units per view cell: the game's terrain cell (1024), so view cell = terrain cell (P8.5c). */
export const UNITS_PER_CELL = CELL;
/** Start cell of every shot (placeholder for a castle position). Inside the int16 world: rows and columns 33..94. */
export const START_CELL: readonly [number, number] = [40, 80];
/** Height of the start point above the terrain under it. Placeholder for a cannon on the ground. */
export const START_HEIGHT = 2048;
export const MAX_TICKS = 400;
/** 90 degrees in 1/4096 turns. */
export const ELEVATION_MAX = 1024;
/** Power range of the page's input scale. Not checked against the game's limits. */
export const POWER_MIN = 1;
export const POWER_MAX = 60;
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

/** Start point (world units, y down) of a shot from cell `from`: START_HEIGHT above the terrain there. */
export function startPoint(terrain: CollisionTables, from: readonly [number, number] = START_CELL): Vec3 {
  const [x0, z0] = cellToWorld(from[0], from[1]);
  return [x0, surfaceAt(terrain, x0, z0) - START_HEIGHT, z0];
}

export interface Flight {
  /** Cells the shot passes, from the start cell on; consecutive duplicates are dropped. On a hit, the hit cell is last. */
  cells: [number, number][];
  /** Why the flight stopped. */
  end: 'hit' | 'left-view' | 'max-ticks';
  ticks: number;
  /** The cell where the shot hit the terrain (end 'hit' only). */
  hit?: [number, number];
  /** True when the hit cell's flag byte has 0x80 (collision kind 8; end 'hit' only). */
  flagged?: boolean;
}

/**
 * `type` picks the shot's speed and drag (default SHOT_TYPE, the page's shot). Flies one shot from the start cell with zero wind over the level's terrain and returns the cells it passes.
 * Each step is tested with the collision walk FUN_004019b0 in mode 1 (return at the first hit, no hooks).
 * It stops at the first hit, when it leaves the world or the view (before the int16 position can wrap),
 * or after MAX_TICKS.
 */
export function flight(
  tables: ShotTables, terrain: CollisionTables, aim: Aim, gravity = GRAVITY, from = START_CELL, type = SHOT_TYPE,
): Flight {
  const a = clampAim(aim);
  let vel = launch(tables.speed(type) * a.power, a.elevation, a.heading);
  let pos: Vec3 = startPoint(terrain, from);
  const drag = tables.drag(type);
  const cells: [number, number][] = [[from[0], from[1]]];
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
    if ((flag & FLAG_OUT_OF_WORLD) !== 0) return { cells, end: 'left-view', ticks: t };
    if ((flag & (FLAG_HIT | FLAG_HIT_BIT)) !== 0) {
      const [hc, hr] = worldToCell(rec.hit[0], rec.hit[2]);
      addCell(hc, hr);
      return { cells, end: 'hit', ticks: t, hit: [hc, hr], flagged: (flag & FLAG_HIT_BIT) !== 0 };
    }
    const [col, row] = worldToCell(pos[0], pos[2]);
    if (col < 0 || row < 0 || col >= VIEW_SIZE || row >= VIEW_SIZE) return { cells, end: 'left-view', ticks: t };
    addCell(col, row);
  }
  return { cells, end: 'max-ticks', ticks: MAX_TICKS };
}
