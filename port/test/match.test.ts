import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import {
  FREE_MODE, PALACE_TYPE, losers, modeRules, newMatch, orderInMatch, tickMatch, type Match, type MatchConfig,
} from '../src/match.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { TURN_TICKS } from '../src/turns.js';

// Synthetic terrain and shots only (flat ground, no game bytes).
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const TOWER = 27; // Magierturm (cost 900, full durability 64, P4.6f)

function config(over: Partial<MatchConfig> = {}): MatchConfig {
  const castle = (col: number) => ({
    start: { col, row: 0, type: 0 }, pieces: [[PALACE_TYPE, 12, 8], [TOWER, 4, 4], [12, 20, 10], [0x2f, 20, 10]] as const,
    level: 0, kind: 0, gold: 1000, income: 12, tax: 0, people: 0, weaponCap: 8,
  });
  return { chapter: 8, level: 1, terrain, shots, gravity: 34, castles: [castle(-20), castle(10)], seed: 1, ...over };
}
const run = (m: Match, ticks: number): void => { for (let i = 0; i < ticks; i++) tickMatch(m); };
const gold = (m: Match, side = 0): number => m.sim.castles[side]!.wealth.gold;

test('a match in real time takes orders of every side at any time', () => {
  const m = newMatch(config());
  for (const side of [0, 1]) assert.equal(orderInMatch(m, side, { k: 'demolish', cell: 1 }), undefined);
  run(m, 2);
  for (const castle of m.sim.castles) assert.equal(castle.cells[1], undefined);
  run(m, 2 * TURN_TICKS);
  assert.equal(m.turn.turn, 0);
});

test('in a HotSeat match only the side on turn may act, and the turn passes at the end of tick 480', () => {
  const m = newMatch(config({ chapter: 5, level: 9 }));
  assert.equal(orderInMatch(m, 1, { k: 'demolish', cell: 1 }), 'turn');
  run(m, TURN_TICKS);
  assert.deepEqual([m.turn.turn, m.turn.current], [0, 0]);
  run(m, 1);
  assert.deepEqual([m.turn.turn, m.turn.current], [1, 1]);
  assert.equal(orderInMatch(m, 0, { k: 'demolish', cell: 1 }), 'turn');
  assert.equal(orderInMatch(m, 1, { k: 'demolish', cell: 1 }), undefined);
});

test('the round ends when a palace is gone; the other side has won', () => {
  const m = newMatch(config());
  assert.equal(orderInMatch(m, 1, { k: 'demolish', cell: 0 }), undefined);
  // The round check runs on every 32nd tick.
  run(m, 32);
  assert.equal(m.sim.over, false);
  run(m, 1);
  assert.equal(m.sim.over, true);
  assert.deepEqual(losers(m), [1]);
  assert.equal(m.turn.alive[1], false);
  assert.equal(orderInMatch(m, 0, { k: 'demolish', cell: 1 }), 'over');
});

test('gate Action: gold stays 0, nothing is built or repaired, shots are free, no weapon means defeat', () => {
  const m = newMatch(config({ mode: FREE_MODE.action }));
  m.sim.castles[0]!.cells[1]!.durability = 40;
  assert.equal(orderInMatch(m, 0, { k: 'build', type: 0, b: 0, c: 0 }), 'mode');
  assert.equal(orderInMatch(m, 0, { k: 'repair', cell: 1 }), 'mode');
  assert.equal(orderInMatch(m, 0, { k: 'fire', slot: 0 }), undefined);
  run(m, 40);
  assert.equal(gold(m), 0);
  assert.equal(orderInMatch(m, 1, { k: 'dismiss', slot: 0 }), undefined);
  run(m, 32);
  assert.deepEqual(losers(m), [1]);
});

test('gate economy: Schnellspiel, Taktik and Strategie keep the gold and pay income', () => {
  for (const mode of [FREE_MODE.schnell, FREE_MODE.taktik, FREE_MODE.strategie]) {
    const m = newMatch(config({ mode }));
    assert.equal(gold(m), 1000);
    run(m, 33);
    // Half of the factor 12 without people, on tick 0 and on tick 32.
    assert.equal(gold(m), 1000 + 2 * 6, `mode ${mode}`);
  }
});

test('the minutes of a mode are a par time and end nothing; a limit of the castle does', () => {
  // Minutes are 60 units of 16 ticks, compared on every 32nd tick (0x4163f0).
  const endTick = (minutes: number): number => (minutes * 60 + 2) * 16 + 1;
  const cfg = config({ mode: FREE_MODE.action });
  const m = newMatch(cfg);
  run(m, endTick(modeRules(FREE_MODE.action).parMinutes) + 32);
  assert.equal(m.sim.over, false);
  const limited = newMatch({ ...cfg, castles: [{ ...cfg.castles[0]!, limitMinutes: 2 }, cfg.castles[1]!] });
  while (!tickMatch(limited)) assert.ok(limited.sim.clock < 100_000);
  assert.deepEqual([limited.sim.clock, losers(limited)], [endTick(2), [0]]);
});

test('gate index: only 0..3 are modes (Frei has no index yet); other values throw', () => {
  assert.equal(modeRules(FREE_MODE.strategie).name, 'Strategie');
  assert.throws(() => modeRules(4), RangeError);
  assert.throws(() => modeRules(-1), RangeError);
  assert.throws(() => modeRules(1.5), RangeError);
  assert.throws(() => newMatch(config({ mode: 7 })), RangeError);
});

test('no mode: economy on, no time limit', () => {
  const m = newMatch(config());
  assert.equal(m.mode, undefined);
  assert.equal(m.sim.inputs.rules.action, false);
  assert.equal(m.sim.castles[0]!.limitMinutes, 0);
});
