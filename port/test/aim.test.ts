import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  START_CELL, START_Y, clampAim, cellToWorld, flight, headingToward, worldToCell, UNITS_PER_CELL,
  ELEVATION_MAX, POWER_MAX,
} from '../src/aim.js';
import type { ShotTables } from '../src/shotPhysics.js';

// synthetic tables only, no game bytes: no drag, speed 60
const tables: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }) };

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

test('cell and world mapping round-trips through cell centres', () => {
  for (const [c, r] of [[0, 0], [64, 64], [127, 3]] as const) {
    const [x, z] = cellToWorld(c, r);
    assert.deepEqual(worldToCell(x, z), [c, r]);
  }
  assert.deepEqual(cellToWorld(64, 64), [UNITS_PER_CELL / 2, UNITS_PER_CELL / 2]);
});

test('a horizontal shot to +col stays on its row and moves right', () => {
  const f = flight(tables, { heading: 1024, elevation: 300, power: 5 });
  assert.equal(f.end, 'landed');
  assert.ok(f.cells.length > 2);
  for (const [, r] of f.cells) assert.equal(r, START_CELL[1]);
  for (let i = 1; i < f.cells.length; i++) assert.ok(f.cells[i]![0] > f.cells[i - 1]![0]);
});

test('a shot straight up the view leaves the view and never wraps', () => {
  const f = flight(tables, { heading: 2048, elevation: 200, power: POWER_MAX });
  assert.equal(f.end, 'left-view');
  assert.equal(f.cells[0]!.toString(), START_CELL.toString());
  for (const [c, r] of f.cells) assert.ok(c >= 0 && c < 128 && r >= 0 && r < 128);
});

test('the path starts at the start cell and has no repeated cell in a row', () => {
  const f = flight(tables, { heading: 512, elevation: 418, power: 20 });
  assert.deepEqual(f.cells[0], [...START_CELL]);
  for (let i = 1; i < f.cells.length; i++) {
    assert.notDeepEqual(f.cells[i], f.cells[i - 1]);
  }
  assert.ok(START_Y < 0);
});
