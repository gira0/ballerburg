// Aim and fire on the browser level view (P8.5b). Uses the integer flight model of shotPhysics.ts (P7.2)
// and returns the path as view cells, so the page can draw it over the level picture. No game art.
// Not part of this task: terrain hit test (0x4019b0, needs the level's terrain), wind table, per-player gravity.
import { launch, step, type ShotTables, type Vec3 } from './shotPhysics.js';
import { VIEW_SIZE } from './levelView.js';

/** Shot type the page fires: 0x22 is the base record type of P7.2. Its speed and drag come from the user's EXE. */
export const SHOT_TYPE = 0x22;
/** Gravity the page uses: 34, the first value of the golden vectors (tools_src/golden/shots.json). Per player in the game. */
export const GRAVITY = 34;
/** World units per view cell. A placeholder scale: 128 cells cover 32768 units, half the int16 range. */
export const UNITS_PER_CELL = 256;
/** Start cell of every shot (placeholder for a castle position). */
export const START_CELL: readonly [number, number] = [24, 100];
/** Height of the start point. The flat ground used for the stop test is this height (placeholder). */
export const START_Y = -10;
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

export interface Flight {
  /** Cells the shot passes, from the start cell on; consecutive duplicates are dropped. */
  cells: [number, number][];
  /** Why the flight stopped. */
  end: 'left-view' | 'landed' | 'max-ticks';
  ticks: number;
}

/**
 * Flies one shot from the start cell with zero wind and returns the cells it passes.
 * It stops when it leaves the view (before the int16 position can wrap), when it falls back to the
 * start height (flat ground, a placeholder), or after MAX_TICKS.
 */
export function flight(tables: ShotTables, aim: Aim, gravity = GRAVITY, from = START_CELL): Flight {
  const a = clampAim(aim);
  const [x0, z0] = cellToWorld(from[0], from[1]);
  let vel = launch(tables.speed(SHOT_TYPE) * a.power, a.elevation, a.heading);
  let pos: Vec3 = [x0, START_Y, z0];
  const drag = tables.drag(SHOT_TYPE);
  const cells: [number, number][] = [[from[0], from[1]]];
  for (let t = 1; t <= MAX_TICKS; t++) {
    ({ pos, vel } = step(pos, vel, drag, [0, 0], gravity));
    const [col, row] = worldToCell(pos[0], pos[2]);
    if (col < 0 || row < 0 || col >= VIEW_SIZE || row >= VIEW_SIZE) return { cells, end: 'left-view', ticks: t };
    const last = cells[cells.length - 1]!;
    if (last[0] !== col || last[1] !== row) cells.push([col, row]);
    if (t > 1 && pos[1] > START_Y) return { cells, end: 'landed', ticks: t };
  }
  return { cells, end: 'max-ticks', ticks: MAX_TICKS };
}
