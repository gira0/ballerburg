// Integer flight model of Ballerburg.exe (notes/P7.2-shot-physics.md), ported from
// tools_src/shot_physics.py (re-implementation of FUN_00406e60 and FUN_004a0090).
// No game bytes: the per-type tables are read from the user's own EXE (readShotTables).

import { readBuildingFaces, type BuildingFaces } from './sim/faces.js';

export type Vec3 = readonly [number, number, number];
export type Wind = readonly [number, number]; // x, z
export const CALM: Wind = [0, 0];

const IMAGE_BASE = 0x400000;
const DRAG_NUM = 0x535610, DRAG_DEN = 0x535644, SPEED = 0x535678; // int16 tables indexed by shot type
const MUZZLE = 0x534eb0; // int16 y offset of the muzzle, 4 bytes per type (read by FUN_0041efb0)
const ELEVATION = 0x535268; // two bytes per type: lowest and highest elevation step

// JavaScript's >> and | truncate to 32 bits; some intermediate products do not fit, so shifts are
// written as floored divisions. All values stay far below 2^53.
const shr = (v: number, bits: number): number => Math.floor(v / 2 ** bits);
const mod = (v: number, m: number): number => ((v % m) + m) % m;
export const s16 = (v: number): number => mod(v + 0x8000, 0x10000) - 0x8000;
/** C integer division (truncates towards zero). */
export const cdiv = (a: number, b: number): number => Math.trunc(a / b);
export const isqrt = (n: number): number => Math.floor(Math.sqrt(n)); // exact for n < 2^32

/** The game's 4096-entry sine table (pointer at 0x2385498). */
export const SINE: readonly number[] = Array.from({ length: 4096 }, (_, i) =>
  Math.round(4096 * Math.sin((2 * Math.PI * i) / 4096)));
const sin = (a: number): number => SINE[a & 0xfff]!;

/** Initial velocity. Angles are 1/4096 turns; `speed` is speed[type] * power. */
export function launch(speed: number, elev: number, head: number): Vec3 {
  const flat = shr(sin(elev + 0x400) * speed, 12);
  return [
    s16(shr(sin(head) * flat, 12)),
    s16(shr(-(sin(elev) * speed), 12)),
    s16(shr(sin(head + 0x400) * flat, 12)),
  ];
}

export interface Drag { num: number; den: number }

/** One tick of FUN_004a0090 without the thrust of rockets (sim/balls.ts adds it). y grows downwards. */
export function step(pos: Vec3, vel: Vec3, drag: Drag, wind: Wind, gravity: number): { pos: Vec3; vel: Vec3 } {
  let [vx, vy, vz] = vel;
  const rx = wind[0] - vx, rz = wind[1] - vz;
  const speed = isqrt((rx * rx + vy * vy + rz * rz) % 2 ** 32);
  if (speed) {
    const k = cdiv(drag.num * speed, drag.den);
    [vx, vy, vz] = [
      s16(vx + shr(k * rx + 0x8000, 16)),
      s16(vy + shr(0x8000 - vy * k, 16)),
      s16(vz + shr(k * rz + 0x8000, 16)),
    ];
  }
  vy = s16(vy + gravity);
  return { pos: [s16(pos[0] + vx), s16(pos[1] + vy), s16(pos[2] + vz)], vel: [vx, vy, vz] };
}

export interface Shot {
  speed: number; // speed[type]
  power: number;
  drag: Drag;
  gravity: number;
  start: Vec3;
  head: number;
  elev: number;
}

/**
 * Flies `ticks` steps. `windAt(i)` is the wind for step i (1-based): the caller adds
 * wind_table[(tick >> 5) & 255] and the base wind.
 * Returns the velocity after the last step, the position after it and the position before it.
 */
export function fly(shot: Shot, ticks: number, windAt: (i: number) => Wind): { vel: Vec3; pos: Vec3; prev: Vec3 } {
  let vel = launch(shot.speed * shot.power, shot.elev, shot.head);
  let pos = shot.start, prev = shot.start;
  for (let i = 1; i <= ticks; i++) {
    prev = pos;
    ({ pos, vel } = step(pos, vel, shot.drag, windAt(i), shot.gravity));
  }
  return { vel, pos, prev };
}

export interface ShotTables {
  speed(type: number): number;
  drag(type: number): Drag;
  /** Height of the muzzle above the floor the weapon stands on (aim.ts startHeight adds the block under it). */
  muzzle(type: number): number;
  /** Elevation of a newly built weapon, in 1/4096 turns. */
  elevation(type: number): number;
  /** Collision faces of the buildings. Without them shots pass through all buildings (tests with made-up tables). */
  readonly faces?: BuildingFaces;
}

/** Elevation a new weapon gets (0x408f14): step 38 (70 for types 0x30 and 0x33) held inside the type's range, 11 units per step. */
export function newWeaponElevation(type: number, lowest: number, highest: number): number {
  const wanted = type === 0x30 || type === 0x33 ? 70 : 38;
  return Math.min(highest, Math.max(lowest, wanted)) * 11;
}

/** Reads the per-type tables from the bytes of the user's Ballerburg.exe. */
export function readShotTables(exe: Uint8Array): ShotTables {
  const view = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  const at = (va: number, type: number): number => view.getInt16(va - IMAGE_BASE + 2 * type, true);
  return {
    speed: (t) => at(SPEED, t),
    drag: (t) => ({ num: at(DRAG_NUM, t), den: at(DRAG_DEN, t) }),
    muzzle: (t) => -at(MUZZLE, 2 * t),
    elevation: (t) => {
      const o = ELEVATION - IMAGE_BASE + 2 * t;
      return newWeaponElevation(t, exe[o]!, exe[o + 1]!);
    },
    faces: readBuildingFaces(exe),
  };
}
