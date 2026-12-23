import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, FLAG_COUNT, HEIGHT_COUNT, type CollisionTables, type ShotRecord } from '../src/collision.js';
import { applyIncome, NO_GATES } from '../src/income.js';
import { fullDurability } from '../src/damage.js';
import { repairOrder } from '../src/repair.js';
import { TURN_TICKS } from '../src/turns.js';
import {
  PALACE_TYPE, fire, newMatch, repair, runToNextTurn, tickMatch, type Cell, type MatchConfig,
} from '../src/match.js';

// Synthetic terrain only (flat ground, no game bytes). Heights use the game's sign: y grows downwards.
function flatTables(height = 0): CollisionTables {
  return {
    heights: new Int16Array(HEIGHT_COUNT).fill(height),
    flags: new Uint8Array(FLAG_COUNT),
  };
}

// A shot that comes down at world x (prev x-100, cur x+100): the walk puts the hit at the midpoint x.
function shotAt(x: number, z = 50): ShotRecord {
  return { prev: [x - 100, -100, z], cur: [x + 100, 100, z], hit: [0, 0, 0], flag: 0 };
}

const TYPE_HOUSE = 27; // Magierturm (cost 900, full durability 64, P4.6f)
const HIT_TYPE = 15; // direct damage 40 (DIRECT_DAMAGE[15])
const LIGHT_HIT = 0; // direct damage 12 (DIRECT_DAMAGE[0])

function config(): MatchConfig {
  const castle = (x: number, type: number): Cell => ({ type, x, z: 0, durability: fullDurability(type), alive: true });
  return {
    chapter: 5,
    level: 9,
    tables: flatTables(0),
    sides: [
      { kind: 0, turnBase: 1000, cash: 100, cells: [castle(0, PALACE_TYPE), castle(1024, TYPE_HOUSE)] },
      { kind: 1, turnBase: 1000, cash: 100, cells: [castle(4096, PALACE_TYPE), castle(5120, TYPE_HOUSE)] },
    ],
  };
}

test('a match plays to a palace-removal end: side 1 loses, side 0 keeps its palace', () => {
  const m = newMatch(config());
  const palaceHp = fullDurability(PALACE_TYPE);
  const shots = Math.ceil(palaceHp / 40);
  let fired = 0;
  // Side 0 shoots the centre of side 1's palace (x 4096..5119); side 1 fires into empty ground each turn.
  while (!m.result.over && fired < 10_000) {
    if (m.turn.current === 0) {
      fire(m, 0, shotAt(4608), HIT_TYPE);
      fired += 1;
    } else {
      fire(m, 1, shotAt(9000), HIT_TYPE);
    }
    runToNextTurn(m);
  }
  assert.equal(m.result.over, true);
  assert.deepEqual(m.result.losers, [1]);
  assert.equal(fired, shots);
  assert.equal(m.turn.alive[1], false);
  assert.equal(m.turn.alive[0], true);
  const end = m.events.at(-1);
  assert.deepEqual(end, { type: 'end', losers: [1], tick: m.tick });
});

test('a hit on a non-palace cell does not end the round', () => {
  const m = newMatch(config());
  // Side 0 fires at side 1's tower (x 5120..6143); it keeps standing after three light hits.
  for (let i = 0; i < 3; i++) {
    fire(m, 0, shotAt(5600), LIGHT_HIT);
    runToNextTurn(m);
    fire(m, 1, shotAt(9000), HIT_TYPE);
    runToNextTurn(m);
  }
  assert.equal(m.result.over, false);
  assert.equal(m.sides[1]!.cells[1]!.alive, true);
  assert.equal(m.sides[1]!.cells[1]!.durability, fullDurability(TYPE_HOUSE) - 3 * 12);
});

test('firing out of turn is refused where turns are enforced', () => {
  const m = newMatch(config());
  assert.throws(() => fire(m, 1, shotAt(9000), HIT_TYPE), /not on turn/);
});

test('each turn advance pays income with the income routine (P8.3cb) and the turn counter moves', () => {
  const m = newMatch(config());
  const ticks = runToNextTurn(m);
  assert.equal(ticks, TURN_TICKS);
  assert.equal(m.turn.turn, 1);
  assert.equal(m.turn.current, 1);
  const expected = applyIncome({ base: 1000, cash: 100, pots: [0, 0, 0, 0] }, 0, NO_GATES);
  assert.deepEqual(m.sides[0]!.income, expected);
});

test('a hit that misses the grid (ground) is a miss and costs nothing', () => {
  const m = newMatch(config());
  const r = fire(m, 0, shotAt(20_000), HIT_TYPE);
  assert.equal(r, null);
  assert.equal(m.events.at(-1)!.type, 'shot-miss');
});

test('repair buys points with cash, matching repair.ts', () => {
  const m = newMatch(config());
  const house = m.sides[0]!.cells[1]!;
  house.durability = 40;
  // Side 0 is on turn at the start, so it repairs first.
  const before = m.sides[0]!.income.cash;
  const want = repairOrder(TYPE_HOUSE, fullDurability(TYPE_HOUSE), 40, before);
  const got = repair(m, 0, 1);
  assert.deepEqual(got, want);
  assert.equal(m.sides[0]!.income.cash, before - want.spend);
  assert.equal(house.durability, Math.min(fullDurability(TYPE_HOUSE), 40 + want.units));
});

test('time limit: a side with a 1 minute limit loses after unit 60 (turns.ts, modelled per tick)', () => {
  const cfg = config();
  cfg.sides[1]!.limitMinutes = 1;
  const m = newMatch(cfg);
  let ticks = 0;
  while (!tickMatch(m) && ticks < 10_000) ticks += 1;
  assert.equal(m.result.over, true);
  assert.deepEqual(m.result.losers, [1]);
  assert.equal(m.tick, 61 * 16);
});

test('the same match with the same inputs gives the same events (deterministic)', () => {
  const run = () => {
    const m = newMatch(config());
    for (let i = 0; i < 2; i++) {
      fire(m, 0, shotAt(4608), HIT_TYPE);
      runToNextTurn(m);
      fire(m, 1, shotAt(9000), HIT_TYPE);
      runToNextTurn(m);
    }
    return JSON.stringify(m.events);
  };
  assert.equal(run(), run());
});

test('the cell square is CELL wide: x 5119 is the palace, x 5120 the next cell, x 3000 is empty', () => {
  const m = newMatch(config());
  assert.equal(fire(m, 0, shotAt(3000), HIT_TYPE), null);
  const next = fire(m, 0, shotAt(4096 + CELL), LIGHT_HIT);
  assert.deepEqual(next && [next.target, next.cell], [1, 1]);
  assert.equal(m.sides[1]!.cells[0]!.durability, fullDurability(PALACE_TYPE));
  assert.equal(CELL, 1024);
});
