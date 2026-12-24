// The automatic repair window (P8.3t) against the original's window code (tools_src/golden/repair_window.json). What its orders
// do in a match is in sim.test.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isAutoRepair } from '../src/sim/economy.js';
import {
  MAX_GOLD_RESERVE, readPriorities, repairLocked, repairRows, writePriorities, type Priorities,
} from '../src/sim/repairWindow.js';
import type { SimCastle } from '../src/sim/state.js';

const root = `${import.meta.dirname}/../../../`;
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/repair_window.json`, 'utf8')) as {
  open: { words: number[]; table: number[] }[];
  press: { words: number[]; steps: { row: number; by: number; table: number[]; words: number[] }[] }[];
  gold: { keep: number; by: number; after: number }[];
  lock: { chapter: number; level: number; mode: number; masons: number; seconds: number; minutes: number; locked: number }[];
  rows: {
    cells: { type: number; b: number; c: number; durability: number }[];
    weapons: { type: number; b: number; c: number; damage: number }[];
    counts: number[]; health: (number | null)[];
  }[];
};

test('opening the window reads one value per row, as the original does', () => {
  for (const { words, table } of golden.open) assert.deepEqual([...readPriorities(words)], table);
});

test('every button leaves the three words the original leaves', () => {
  for (const { words, steps } of golden.press) {
    const table = [...readPriorities(words)];
    for (const step of steps) {
      table[step.row] = Math.min(3, Math.max(0, table[step.row]! + step.by));
      assert.deepEqual(table, step.table);
      assert.deepEqual(writePriorities(table as unknown as Priorities), step.words);
    }
  }
});

test('the gold reserve moves in hundreds between 0 and 99', () => {
  for (const { keep, by, after } of golden.gold) assert.equal(Math.min(MAX_GOLD_RESERVE, Math.max(0, keep + by)), after);
  assert.ok(isAutoRepair(100, MAX_GOLD_RESERVE) && !isAutoRepair(100, MAX_GOLD_RESERVE + 1));
});

test('the panel button is off under the original\'s conditions', () => {
  for (const { mode, locked, ...gate } of golden.lock) {
    assert.equal(repairLocked({ ...gate, action: mode === 0 }), locked === 1, JSON.stringify({ mode, ...gate }));
  }
});

test('the rows count buildings and weapons and average their condition', () => {
  for (const { cells, weapons, counts, health } of golden.rows) {
    const castle = {
      cells, weapons: weapons.map(({ damage, ...w }) => ({ ...w, flight: w.type === 0x34 ? { damage } : undefined })),
    } as unknown as Pick<SimCastle, 'cells' | 'weapons'>;
    const rows = repairRows(castle);
    assert.deepEqual(rows.map((r) => r.count), counts);
    assert.deepEqual(rows.map((r) => r.health ?? null), health);
  }
});
