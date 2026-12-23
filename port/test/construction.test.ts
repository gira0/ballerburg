import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { BUILD_TIME, BUILD_TIME_TABLE_VA, orderConstruction, stepConstruction, type BuildableCell } from '../src/construction.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

interface Golden {
  type: number;
  flags: number;
  ticks: number;
  hits: [tick: number, damage: number][];
  quarter: number;
  half: number;
  sha256: string;
  final: [type: number, durability: number, flagWord: number];
}
const golden: Golden[] = JSON.parse(readFileSync(`${root}tools_src/golden/build_progress.json`, 'utf8'));
const ORDER_TICK = 1000;

test('every tick of the build-up matches the emulated original', () => {
  assert.equal(golden.length, 124);
  for (const g of golden) {
    const label = `type ${g.type}, flags ${g.flags}, ${g.hits.length} hits`;
    const cell: BuildableCell = { type: g.type, ...orderConstruction(g.type, ORDER_TICK) };
    const hits = new Map(g.hits);
    const states: string[] = [];
    const seen: number[] = [];
    for (let n = 0; n <= g.ticks; n++) {
      stepConstruction(cell, ORDER_TICK + 1 + n, g.flags);
      states.push([cell.durability, cell.construction?.ticksLeft ?? 0, cell.construction?.countdown ?? 0].join(','));
      seen.push(cell.durability);
      assert.equal(cell.construction === undefined, n === g.ticks, label);
      cell.durability -= hits.get(n) ?? 0;
    }
    assert.deepEqual([cell.type, cell.durability], g.final.slice(0, 2), label);
    assert.deepEqual([seen[g.ticks >> 2], seen[g.ticks >> 1]], [g.quarter, g.half], label);
    assert.equal(createHash('sha256').update(states.join(';')).digest('hex'), g.sha256, label);
  }
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('build times equal the table in the EXE', { skip: !existsSync(exe) && 'no local EXE' }, () => {
  const data = readFileSync(exe);
  const pe = data.readUInt32LE(0x3c);
  const sections = pe + 24 + data.readUInt16LE(pe + 20);
  const rva = BUILD_TIME_TABLE_VA - 0x400000;
  let offset = -1;
  for (let i = 0; i < data.readUInt16LE(pe + 6); i++) {
    const s = sections + 40 * i;
    const start = data.readUInt32LE(s + 12);
    if (rva >= start && rva < start + data.readUInt32LE(s + 16)) offset = data.readUInt32LE(s + 20) + rva - start;
  }
  assert.ok(offset > 0);
  assert.deepEqual(BUILD_TIME.map((_, t) => data.readInt16LE(offset + 2 * t)), [...BUILD_TIME]);
});
