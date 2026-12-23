import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  START_CELL, BLOCK_HEIGHT, clampAim, matchGravity, startHeight, cellToWorld, flight, headingToward, startPoint, worldToCell, UNITS_PER_CELL,
  ELEVATION_MAX, POWER_MAX,
} from '../src/aim.js';
import { HEIGHT_COUNT, FLAG_COUNT, type CollisionTables } from '../src/collision.js';
import type { ShotTables } from '../src/shotPhysics.js';

// synthetic tables only, no game bytes: no drag, speed 60
const tables: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };

/** Flat terrain at surface height h (game sign, y grows downwards). */
function flatTerrain(h = 0): CollisionTables {
  return { heights: new Int16Array(HEIGHT_COUNT).fill(h), flags: new Uint8Array(FLAG_COUNT) };
}

/** Flat terrain with a wall: every cell in view column `col` or further right is raised to surface `wall`. */
function wallTerrain(col: number, wall: number): CollisionTables {
  const t = flatTerrain(0);
  for (let row = 0; row < 128; row++) {
    for (let c = col; c < 128; c++) t.heights[row * 128 + c] = wall;
  }
  return t;
}

const flat = flatTerrain(0);

test('clampAim wraps the heading and clamps elevation and power', () => {
  assert.deepEqual(clampAim({ heading: -1, elevation: 5000, power: 0 }),
    { heading: 4095, elevation: ELEVATION_MAX, power: 1 });
  assert.deepEqual(clampAim({ heading: 4096 + 1024, elevation: -3, power: 999 }),
    { heading: 1024, elevation: 0, power: POWER_MAX });
});

test('headingToward uses 0 for +row, 1024 for +col, 2048 for -row', () => {
  assert.equal(headingToward([10, 10], [10, 20]), 0);
  assert.equal(headingToward([10, 10], [20, 10]), 1024);
  assert.equal(headingToward([10, 10], [10, 0]), 2048);
  assert.equal(headingToward([10, 10], [0, 10]), 3072);
  assert.equal(headingToward([10, 10], [10, 10]), undefined);
});

test('cell and world mapping round-trips through cell centres (1024 units per cell)', () => {
  for (const [c, r] of [[0, 0], [64, 64], [127, 3]] as const) {
    const [x, z] = cellToWorld(c, r);
    assert.deepEqual(worldToCell(x, z), [c, r]);
  }
  assert.deepEqual(cellToWorld(64, 64), [UNITS_PER_CELL / 2, UNITS_PER_CELL / 2]);
  assert.equal(UNITS_PER_CELL, 1024);
});

test('power is limited to 1..255 as in the game', () => {
  assert.equal(POWER_MAX, 255);
  assert.equal(clampAim({ heading: 0, elevation: 0, power: 83 }).power, 83);
  assert.equal(clampAim({ heading: 0, elevation: 0, power: 300 }).power, 255);
  assert.equal(clampAim({ heading: 0, elevation: 0, power: 0 }).power, 1);
});

test('the gravity of a match is 33..40, every value from the low three bits', () => {
  const seen = new Set(Array.from({ length: 32768 }, (_, r) => matchGravity(r)));
  assert.deepEqual([...seen].sort((a, b) => a - b), [33, 34, 35, 36, 37, 38, 39, 40]);
});

test('only type 0x2f starts on top of a castle block', () => {
  assert.equal(startHeight(tables, 0x24), 130);
  assert.equal(startHeight(tables, 0x2f), 130 + BLOCK_HEIGHT);
});

test('the start point is the given height above the terrain under the start cell', () => {
  const t = wallTerrain(100, -5000);
  const [x, y, z] = startPoint(t, 330);
  assert.equal(y, -330);
  assert.deepEqual(worldToCell(x, z), START_CELL);
  assert.equal(startPoint(flat, 1005)[1], -1005);
  // the start cell lies inside the int16 world with room on every side
  assert.ok(START_CELL[0] >= 33 && START_CELL[0] <= 94 && START_CELL[1] >= 33 && START_CELL[1] <= 94);
});

test('a horizontal shot to +col stays on its row, moves right and hits the ground', () => {
  const f = flight(tables, flat, { heading: 1024, elevation: 300, power: 20 });
  assert.equal(f.end, 'hit');
  assert.ok(f.cells.length > 2);
  for (const [, r] of f.cells) assert.equal(r, START_CELL[1]);
  for (let i = 1; i < f.cells.length; i++) assert.ok(f.cells[i]![0] >= f.cells[i - 1]![0]);
  assert.deepEqual(f.hit, f.cells[f.cells.length - 1]);
});

test('a shot runs into a wall and stops at the wall cell', () => {
  const f = flight(tables, wallTerrain(60, -20000), { heading: 1024, elevation: 300, power: 30 });
  assert.equal(f.end, 'hit');
  assert.ok(f.hit![0] >= 59 && f.hit![0] <= 61, `hit column ${f.hit![0]}`);
  for (const [c] of f.cells) assert.ok(c <= f.hit![0]);
});

test('a shot straight up the view leaves the view and never wraps', () => {
  const f = flight(tables, flat, { heading: 2048, elevation: 200, power: POWER_MAX });
  assert.equal(f.end, 'left-view');
  assert.equal(f.cells[0]!.toString(), START_CELL.toString());
  for (const [c, r] of f.cells) assert.ok(c >= 0 && c < 128 && r >= 0 && r < 128);
});

test('the path starts at the start cell and has no repeated cell in a row', () => {
  const f = flight(tables, flat, { heading: 512, elevation: 418, power: 20 });
  assert.deepEqual(f.cells[0], [...START_CELL]);
  for (let i = 1; i < f.cells.length; i++) {
    assert.notDeepEqual(f.cells[i], f.cells[i - 1]);
  }
});
