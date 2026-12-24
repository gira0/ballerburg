/**
 * Camera shake (P8.4e, notes/P8.4e-camera-shake.md). Shocks go into a map of 64 x 64 cells, spread there as waves, and
 * shake the camera while it is above a moving cell. Results equal the original's 0x439350, 0x439400 and 0x4395a0.
 *
 * render/matchShake.ts connects it to a match. Per game tick: `step()` first, then the shocks of that tick. Per frame:
 * `shakeCamera` on the camera's resting position, so the offsets do not add up.
 */
import { s16 } from './shotPhysics.js';

const SIZE = 64;
const CELL_SHIFT = 10; // 1024 map units per cell
const wrap = (i: number): number => i & (SIZE - 1);
const cellOf = (x: number, z: number): number => wrap((x >> CELL_SHIFT) + SIZE / 2) * SIZE + wrap((z >> CELL_SHIFT) + SIZE / 2);

export class ShakeMap {
  /** Strength 0..255 per cell, x * 64 + z. */
  private now = new Uint8Array(SIZE * SIZE);
  private before = new Uint8Array(SIZE * SIZE);

  /** Adds a shock at a map position (0x439350). Only the low byte of `strength` counts; a cell holds at most 255. */
  add(x: number, z: number, strength: number): void {
    const i = cellOf(s16(x), s16(z));
    this.now[i] = Math.min(255, this.now[i]! + (strength & 0xff));
  }

  /** Strength at a map position. */
  at(x: number, z: number): number {
    return this.now[cellOf(x, z)]!;
  }

  /** One game tick (0x439400): a damped wave equation. */
  step(): void {
    const { now, before: next } = this;
    const columns = new Uint8Array(SIZE); // bytes as in the original: sums above 255 wrap
    for (let x = 0; x < SIZE; x++) {
      const row = x * SIZE, above = wrap(x - 1) * SIZE, below = wrap(x + 1) * SIZE;
      for (let z = 0; z < SIZE; z++) columns[z] = now[above + z]! + now[row + z]! + now[below + z]!;
      for (let z = 0; z < SIZE; z++) {
        const around = columns[wrap(z - 1)]! + columns[z]! + columns[wrap(z + 1)]! - now[row + z]!;
        const v = (around >> 2) - next[row + z]!;
        next[row + z] = Math.max(0, Math.min(255, v - (v >> 7)));
      }
    }
    for (let x = 0; x < SIZE; x++) {
      const step = x === 0 || x === SIZE - 1 ? 1 : SIZE - 1;
      for (let z = 0; z < SIZE; z += step) next[x * SIZE + z]! >>= 1;
    }
    this.now = next;
    this.before = now;
  }

  /** At level start (0x4393d0). */
  clear(): void {
    this.now.fill(0);
    this.before.fill(0);
  }

  /** Copies of the current cells and those of the tick before. */
  snapshot(): { now: Uint8Array; before: Uint8Array } {
    return { now: this.now.slice(), before: this.before.slice() };
  }
}

/** Map units per world unit of the 3D view. */
const MAP_UNITS = Math.fround(51.2);

/** The game's screens that change the shake: none on screen 3, a sixth of it in the weapon view (screen 4). */
export type ShakeView = 'normal' | 'weapon' | 'still';

export type CameraPosition = readonly [x: number, y: number, z: number]; // world units

/**
 * Camera position of one frame (0x439804..0x439906): every axis moves by a random step of -v..v-1 tenths of a world unit,
 * v = strength in the cell under the camera. `rand` returns 0..32767. The original draws from the same generator as the
 * game rules; give the port its own one, or the frame rate changes the match.
 */
export function shakeCamera(map: ShakeMap, camera: CameraPosition, view: ShakeView, rand: () => number): CameraPosition {
  if (view === 'still') return camera;
  const v = map.at(Math.trunc(camera[0] * MAP_UNITS), Math.trunc(camera[2] * MAP_UNITS));
  if (v === 0) return camera;
  const scale = Math.fround(1 / (view === 'weapon' ? 60 : 10));
  const move = (c: number): number => Math.fround((rand() % (2 * v) - v) * scale + c);
  return [move(camera[0]), move(camera[1]), move(camera[2])];
}

/** Launch of a shot, at the weapon. The original adds it only when the launch sound found a free channel (0x4a436c). */
export const LAUNCH_SHOCK = 6;

/** Shock of a removed building at its centre (0x405c20), by building type; 0 for all others. */
export function removalShock(buildingType: number): number {
  return buildingType === 0x15 ? 212 : buildingType === 0x10 ? 100 : 0;
}

/** Erdbeben, on every tick of the spell at the centre of each of the four castles (0x40bf7f). */
export function earthquakeShock(castle: number, target: number): number {
  return castle === target ? 0x60 : 0x30;
}

export interface ShotShocks {
  /** On every tick of the flight, at the shot's position after the step (0x40a4c3). */
  flight(shotType: number): number;
  /** At the impact (0x40abb0). `left`: the shot left the world. */
  impact(shotType: number, left?: boolean): number;
}

const IMAGE_BASE = 0x400000;
const FLIGHT_DIVISOR = 0x535210;
const IMPACT = 0x535290;
const ZEPPELIN = 0x12;
/** The balls that a rocket sheds. */
const LAST_SHOT_TYPE = 0x18;

/** Reads the shocks per shot type (weapon id - 0x22) from the bytes of the user's Ballerburg.exe. */
export function readShotShocks(exe: Uint8Array): ShotShocks {
  const at = (table: number, type: number): number => {
    if (!Number.isInteger(type) || type < 0 || type > LAST_SHOT_TYPE) throw new RangeError(`no shot type ${type}`);
    return exe[table - IMAGE_BASE + type]!;
  };
  return {
    flight: (type) => Math.trunc(13 / (1 + at(FLIGHT_DIVISOR, type))),
    impact: (type, left = false) => (left || type === ZEPPELIN ? 0 : at(IMPACT, type)),
  };
}
