import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { BUILD_TIME, BUILD_TIME_TABLE_VA, buildTicks, orderConstruction, stepConstruction, type BuildableCell } from '../src/construction.js';
import { fullDurability } from '../src/damage.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { PALACE_TYPE, newMatch, repair, tickMatch } from '../src/match.js';
import { HUMAN, buy, newGame, pass } from '../src/play.js';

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
const TOWER = 27; // Magierturm: 512 ticks, full durability 64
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

const flat = () => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });

function matchWithSite(cash: number) {
  const palace = { type: PALACE_TYPE, x: 0, z: 0, durability: fullDurability(PALACE_TYPE), alive: true };
  const site = { type: TOWER, x: 1024, z: 0, alive: true, ...orderConstruction(TOWER, 0) };
  return newMatch({ chapter: 5, level: 9, tables: flat(), sides: [{ kind: 0, turnBase: 0, cash, cells: [palace, site] }] });
}

test('the match clock builds a cell up; a destroyed site stops', () => {
  const m = matchWithSite(0);
  const site = m.sides[0]!.cells[1]!;
  for (let i = 0; i < 1 + 256; i++) tickMatch(m);
  assert.equal(site.durability, 32);
  site.alive = false;
  for (let i = 0; i < 100; i++) tickMatch(m);
  assert.equal(site.durability, 32);
});

test('a cell under construction cannot be repaired and costs nothing', () => {
  const m = matchWithSite(5000);
  const site = m.sides[0]!.cells[1]!;
  for (let i = 0; i < 100; i++) tickMatch(m);
  const before = site.durability;
  assert.deepEqual(repair(m, 0, 1), { units: 0, spend: 0 });
  assert.equal(site.durability, before);
  assert.equal(m.sides[0]!.income.cash, 5000);
  while (site.construction !== undefined) tickMatch(m);
  site.durability -= 10;
  assert.equal(repair(m, 0, 1).units, 10);
});

test('a bought building starts at 0 and is finished after its build time', () => {
  const shots = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
  const g = newGame(flat(), shots);
  assert.equal(buy(g, TOWER).ok, true);
  const site = g.match.sides[HUMAN]!.cells.at(-1)!;
  assert.equal(site.durability, 0);
  assert.equal(site.construction?.ticksLeft, buildTicks(TOWER));
  // Two turns of 480 ticks pass before the human moves again: longer than the 512 ticks of this building.
  pass(g);
  assert.equal(site.durability, fullDurability(TOWER));
  assert.equal(site.construction, undefined);
});
