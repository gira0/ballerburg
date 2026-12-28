import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { orderConstruction, stepConstruction, type BuildableCell } from '../src/construction.js';
import { PALACE_TYPE, newMatch, orderInMatch, tickMatch, type MatchConfig } from '../src/match.js';
import type { ShotTables } from '../src/shotPhysics.js';

// Tearing down an unfinished building (P8.3va): 0x4070c0 refuses while the count byte (cell +5) is not 0, and the menu
// handler 0x45d5e0 shows nothing then. tools_src/teardown_vectors.py runs the original in an emulator; the golden file has
// the count and the answer on every case, and for count 0 what is left after the removal (P8.3vb).

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
interface Case {
  ordered: number;
  case: 'zero' | 'nonzero' | 'finished';
  tick: number;
  before: { count: number; dur: number; flag: number };
  return: number;
  after: { count: number; dur: number; flag: number };
  queued: boolean;
  /** Count 0 only: the building before the tear-down and after the removal. `live` is the byte 0x237f48e. */
  there?: Standing;
  gone?: Standing;
}
interface Standing { listed: boolean; tile: number; counted: number; live: number; gold: number }
const golden: Case[] = JSON.parse(readFileSync(`${root}tools_src/golden/teardown.json`, 'utf8'));
const ORDER_TICK = 1000;

test('every case of the golden file: the count byte and the answer equal the emulated original', () => {
  assert.equal(golden.length, 84); // 28 building types x (count 0, count not 0, finished)
  for (const g of golden) {
    const label = `type ${g.ordered}, ${g.case}`;
    const cell: BuildableCell = { type: g.ordered, ...orderConstruction(g.ordered, ORDER_TICK) };
    if (g.case === 'finished') {
      for (let tick = ORDER_TICK + 1; cell.construction !== undefined; tick++) stepConstruction(cell, tick);
      assert.equal(g.before.count, 0, label);
      assert.equal(cell.durability, g.before.dur, label);
      assert.equal(g.return, 0, label);
      continue;
    }
    for (let k = 0; k <= g.tick; k++) stepConstruction(cell, ORDER_TICK + 1 + k); // k = 0 is the pump at clock 1001, skipped as the cell appears then
    const count = cell.construction!.countdown & 0xff;
    assert.equal(count, g.before.count, label);
    assert.equal(cell.durability, g.before.dur, label);
    assert.equal(count === 0, g.case === 'zero', label);
    assert.equal(g.return, g.case === 'zero' ? 0 : 1, label);
  }
});

// A synthetic match: flat ground, no game bytes. Castle 0 has a building (type 12) at piece 2, marked unfinished by hand.
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const TOWER = 27;
function config(): MatchConfig {
  const castle = (col: number) => ({
    start: { col, row: 0, type: 0 }, pieces: [[PALACE_TYPE, 12, 8], [TOWER, 4, 4], [12, 20, 10], [0x2f, 20, 10]] as const,
    level: 0, kind: 0, gold: 1000, income: 12, tax: 0, people: 0, weaponCap: 8,
  });
  return { chapter: 8, level: 1, terrain, shots, gravity: 34, castles: [castle(-20), castle(10)], seed: 1 };
}

test('the order is refused while the count is not 0, and taken with 0, which then marks the building', () => {
  for (const countdown of [0, 1, 5]) {
    const m = newMatch(config());
    const cell = m.sim.castles[0]!.cells[2]!;
    cell.construction = { startTick: 0, ticksLeft: 100, countdown };
    const answer = orderInMatch(m, 0, { k: 'demolish', cell: 2 });
    assert.equal(answer, countdown === 0 ? undefined : 'busy', `countdown ${countdown}`);
    assert.equal(cell.demolished === true, countdown === 0, `countdown ${countdown}`);
    assert.equal(cell.construction.countdown, countdown === 0 ? 1 : countdown, `countdown ${countdown}`);
  }
});

test('a finished building is taken at once, as before', () => {
  const m = newMatch(config());
  const cell = m.sim.castles[0]!.cells[2]!;
  assert.equal(cell.construction, undefined);
  assert.equal(orderInMatch(m, 0, { k: 'demolish', cell: 2 }), undefined);
  assert.equal(cell.demolished, true);
});

test('the removal of an unfinished building leaves what the emulated original leaves, the count of buildings too', () => {
  for (const g of golden.filter((c) => c.there !== undefined)) {
    assert.deepEqual([g.gone!.listed, g.gone!.tile, g.gone!.counted, g.gone!.gold - g.there!.gold], [false, 255, 0, 0]);
  }
  const m = newMatch(config());
  const castle = m.sim.castles[0]!;
  const before = { live: castle.liveBuildings, cells: castle.cellOrder.length };
  assert.equal(orderInMatch(m, 0, { k: 'build', type: 12, b: 8, c: 14, turn: 0 }), undefined);
  const index = (): number | undefined => castle.cellOrder.find((i) => castle.cells[i]!.construction !== undefined);
  for (let t = 0; t < 400 && (index() === undefined || castle.cells[index()!]!.construction!.countdown !== 0); t++) tickMatch(m);
  const cell = index()!;
  const gold = castle.wealth.gold;
  assert.equal(castle.liveBuildings, before.live + 1);
  assert.equal(orderInMatch(m, 0, { k: 'demolish', cell }), undefined);
  tickMatch(m);
  tickMatch(m);
  assert.equal(castle.cells[cell], undefined);
  assert.equal(castle.cellOrder.length, before.cells);
  assert.equal(castle.wealth.gold, gold);
  // The game takes it off the count twice: with the cancelled build order and with the removal (1 becomes 255 in the golden).
  const twice = golden.filter((c) => c.there?.live === 1 && c.gone!.live === 255).length;
  assert.equal(twice, 27);
  assert.equal(castle.liveBuildings, before.live - 1);
});
