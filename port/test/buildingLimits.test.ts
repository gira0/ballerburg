import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { castleOf, newGame, type Game } from '../src/play.js';
import { GRID_COLS, GRID_ROWS } from '../src/removal.js';
import { fits, giveOrder } from '../src/sim/orders.js';
import type { LevelRecord } from '../src/campaign/levelRecord.js';
import { COUNTER_GROUP } from '../src/removal.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { buyEntries } from '../src/ui/buildMenu.js';

// The Bauernhaus limit and the one Superwaffe, from tools_src/building_limit_vectors.py (P8.5mb). Its castles are made up.
interface Farms { readonly limit: number; readonly done: number; readonly building: number; readonly shown: boolean; readonly locked: boolean }
interface Superweapon { readonly done: number; readonly building: number; readonly shown: boolean; readonly locked: boolean }
interface Order { readonly type: number; readonly live: number; readonly cap: number; readonly return: number; readonly pending: number }
interface Golden { readonly farms: readonly Farms[]; readonly superweapon: readonly Superweapon[]; readonly orders: readonly Order[] }
const golden = JSON.parse(readFileSync(fileURLToPath(new URL('../../../tools_src/golden/building_limits.json', import.meta.url)), 'utf8')) as Golden;

const FARM = 18, SUPERWEAPON = 17, MASON = 20, POWDER_MILL = 21, SMITH = 22, GOLD = 9000, CLOCK = 16 * 5000;
const SIDE = 0;
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };

/** A castle where only the limits can lock a row: gold, every right and the masonry, smithy and powder mill stand. */
function gameOf(maxFarms: number, counts: Readonly<Record<number, readonly [number, number]>>): Game {
  const g = newGame(terrain, shots, 3);
  const { sim } = g.match, castle = castleOf(g, SIDE);
  Object.assign(sim.inputs.rules, { goals: { chapter: 1, records: [{} as LevelRecord] } });
  sim.clock = CLOCK;
  Object.assign(castle.wealth, { gold: GOLD, account: 0 });
  castle.research = 0xffffffff;
  castle.rules = { ...castle.rules, buildings: 0xffffffff, weapons: 0xffffffff, research: 0xffffffff, maxFarms };
  const all: Record<number, readonly [number, number]> = { [MASON]: [1, 0], [POWDER_MILL]: [1, 0], [SMITH]: [1, 0], ...counts };
  for (const [type, [done, building]] of Object.entries(all)) {
    castle.finished[COUNTER_GROUP[Number(type)]!] = done;
    castle.building[COUNTER_GROUP[Number(type)]!] = building;
  }
  return g;
}

test('the Bauernhaus limit locks a row once finished and building farms reach the most of the level', () => {
  for (const [n, c] of golden.farms.entries()) {
    const sim = gameOf(c.limit, { [FARM]: [c.done, c.building] }).match.sim;
    const row = buyEntries(sim, SIDE, 'buildings').find((e) => e.key === String(FARM));
    assert.equal(row !== undefined, c.shown, `farm case ${n}`);
    assert.equal(row?.locked ?? false, c.locked, `farm case ${n}: limit ${c.limit}, ${c.done} + ${c.building}`);
  }
});

test('one Superwaffe: a second is locked while one is finished or under construction', () => {
  for (const [n, c] of golden.superweapon.entries()) {
    const sim = gameOf(5, { [SUPERWEAPON]: [c.done, c.building] }).match.sim;
    const row = buyEntries(sim, SIDE, 'weapons').find((e) => e.key === String(SUPERWEAPON));
    assert.equal(row !== undefined, c.shown, `superweapon case ${n}`);
    assert.equal(row?.locked ?? false, c.locked, `superweapon case ${n}: ${c.done} + ${c.building}`);
  }
});

test('the order takes a Superwaffe however many weapons stand, also a second one; a Trebuchet stops at the most', () => {
  for (const c of golden.orders) {
    const g = gameOf(5, { [SUPERWEAPON]: [1, 0] }), sim = g.match.sim, castle = castleOf(g, SIDE);
    Object.assign(castle, { liveWeapons: c.live, weaponCap: c.cap });
    let answer: ReturnType<typeof giveOrder> = 'no place';
    for (let b = 0; b < GRID_ROWS && answer === 'no place'; b++) {
      for (let col = 0; col < GRID_COLS && answer === 'no place'; col++) {
        if (fits(castle, c.type, b, col)) answer = giveOrder(sim, SIDE, { k: 'build', type: c.type, b, c: col, turn: 0 });
      }
    }
    assert.equal(answer, c.return === 0 ? undefined : 'limit', `type ${c.type} with ${c.live} of ${c.cap}`);
  }
});
