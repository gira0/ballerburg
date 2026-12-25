// The lightning bolt of Blitz, Gewitter and a falling Götterstatue (P8.4na), after FUN_004496a0 (the bolt), FUN_0049fba0
// (one tick of the model list) and WORLD (0x502f260). Units as castleModels.ts: 20 per terrain cell, y down.
// The bolt starts 100 units above the castle's ground and points at the struck cell. Its model is scaled by the length
// of that line / 100 on all three axes, and turned by two angles. Checked against the emulated original by
// tools_src/bolt_vectors.py (golden file tools_src/golden/bolts.json, test/bolts.test.ts).
import type { Placement } from './castleModels.js';

/** Model file of the bolt, lower case with backslashes as castleModels.ts names files. */
export const BOLT_MODEL = 'objects\\misc\\blitz.6do';
/** The bolt lives this many ticks (node's ticks field 0x22277ec); it is moved and shown for ticks 0 to 11. */
export const BOLT_TICKS = 12;
/** Its opacity byte starts at 255 and changes by -63 each tick (0xffffffc1); the byte wraps around as the game's does. */
export const BOLT_ALPHA_STEP = -63;
/** The game's constant 0.99999 (float 0x4edd60) that keeps acos away from its edge. */
const NEAR_ONE = 0.9999899864196777;
/** Render units per raw castle unit (1 / 51.2, float 0x4edce4). */
const UNIT = 1 / 51.2;

/** The castle that the bolt is aimed from: its record's fields (castle record at 0x237f478 + 0x160c * player). */
export interface BoltCastle {
  /** Castle type (byte 0x237f486): picks the side of the castle the bolt comes from. */
  readonly type: number;
  /** Start cell of the castle (bytes 0x237f478, 0x237f479), signed. */
  readonly col: number;
  readonly row: number;
  /** Ground height of the castle (word 0x237f47a), raw units. */
  readonly ground: number;
  /** Centre of the castle along x: words 0x237f47c and 0x237f47e, raw units. */
  readonly x: readonly [number, number];
  /** Centre along z: words 0x237f480 and 0x237f482, raw units. */
  readonly z: readonly [number, number];
}

/** The cell the bolt strikes (its word in the castle's cell list: type << 10 | row << 5 | col). */
export interface BoltCell {
  readonly type: number;
  readonly col: number;
  readonly row: number;
}

/** The table entries for the cell's type: its footprint (0x536480, cells) and its end height (0x51d830). */
export interface BoltType {
  readonly size: number;
  readonly endHeight: number;
}

export interface BoltShape {
  /** Where the bolt starts: the castle's middle, 100 units above its ground. */
  readonly start: readonly [number, number, number];
  /** Length of the line / 100, the same on all three axes. */
  readonly scale: number;
  /** Radians: the first angle (node entry +0x50). */
  readonly yaw: number;
  /** Radians: the second angle (node entry +0x54). */
  readonly pitch: number;
}

/**
 * Where the bolt is aimed from, in the game's switch on the castle type (FUN_004496a0). Any other type leaves the aim at
 * the castle's start cell.
 */
function target(castle: BoltCastle, cell: BoltCell, size: number): [number, number] {
  const edge = size * 128 * UNIT;           // half the footprint, in render units
  const col = cell.col * 5 + edge, row = cell.row * 5 + edge;
  const x0 = castle.col * 20, z0 = castle.row * -20;
  switch (castle.type) {
    case 0: return [x0 + col, z0 - row];
    case 1: return [x0 - row, z0 - col];
    case 2: return [x0 - col, z0 + row];
    case 3: return [x0 + row, z0 + col];
    default: return [x0, z0];
  }
}

/** The bolt's start, scale and angles for a strike on a cell of a castle. */
export function boltShape(castle: BoltCastle, cell: BoltCell, type: BoltType): BoltShape {
  const aim = target(castle, cell, type.size);
  const sx = ((castle.x[0] + castle.x[1]) >> 1) * UNIT;
  const sy = castle.ground * UNIT - 100;
  const sz = ((castle.z[0] + castle.z[1]) >> 1) * UNIT;
  const dx = aim[0] - sx;
  const dy = (castle.ground * UNIT - type.endHeight) - sy;
  const dz = aim[1] - sz;
  const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
  const flat = Math.hypot(dx, dz);
  const yaw = Math.acos((NEAR_ONE * flat) / length) + Math.PI / 2;
  const turn = Math.acos((NEAR_ONE * dz) / flat);
  const pitch = dx >= 0 ? turn + Math.PI : 2 * Math.PI - turn + Math.PI;
  return { start: [sx, sy, sz], scale: length * 0.01, yaw, pitch };
}

/**
 * The bolt's placement (3 x 4, row-major, translation last) at a tick. The rotation rows are the game's local block:
 * sin and cos of the two angles, times the scale; WORLD copies it as it is when the parent is not turned.
 */
export function boltPlacement(shape: BoltShape): Placement {
  const s = shape.scale;                      // the bolt has no growth (growth 0 in its node entry): it keeps its length
  const sA = Math.sin(shape.yaw), cA = Math.cos(shape.yaw);
  const sB = Math.sin(shape.pitch), cB = Math.cos(shape.pitch);
  const [x, y, z] = shape.start;
  return [
    s * cB, sB * s * sA, s * sB * cA, x,
    0, cA * s, -s * sA, y,
    -s * sB, s * cB * sA, s * cB * cA, z,
  ];
}

/** The opacity byte of the bolt at a tick: 255 - 63 per tick, kept to one byte as the game keeps it. */
export function boltAlpha(tick: number): number {
  return (((255 + BOLT_ALPHA_STEP * tick) % 256) + 256) % 256;
}

/** Whether the bolt is still there at a tick. */
export function boltAlive(tick: number): boolean {
  return tick >= 0 && tick < BOLT_TICKS;
}
