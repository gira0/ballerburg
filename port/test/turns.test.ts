import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  TURN_TICKS,
  nextPlayer,
  palaceStandingFromCounters,
  roundResult,
  stepTurn,
  turnDue,
  turnsEnabled,
  type TurnState,
} from '../src/turns.js';

const two: boolean[] = [true, true, false, false];

test('turn length is 480 ticks (30 units of 16 ticks, P4.5k)', () => {
  assert.equal(TURN_TICKS, 480);
});

test('turn 0 is due at tick 480 only in its 16-tick block, turn 1 at tick 960', () => {
  assert.equal(turnDue(0, 479), false);
  assert.equal(turnDue(0, 480), true);
  assert.equal(turnDue(0, 495), true);
  assert.equal(turnDue(0, 496), false);
  assert.equal(turnDue(1, 960), true);
});

test('turns run only in chapter 5 above level 8', () => {
  assert.equal(turnsEnabled(5, 9), true);
  assert.equal(turnsEnabled(5, 8), false);
  assert.equal(turnsEnabled(8, 5), false); // Freies Spiel: no turn advance
  assert.equal(turnsEnabled(1, 9), false); // campaigns 1 to 4
});

test('two sides alternate 0, 1, 0, 1 on every turn', () => {
  let s: TurnState = { turn: 0, current: 0, alive: two };
  const seen: number[] = [];
  for (let i = 1; i <= 4; i++) {
    s = stepTurn(s, i * TURN_TICKS, 5, 9);
    seen.push(s.current);
  }
  assert.deepEqual(seen, [1, 0, 1, 0]);
  assert.equal(s.turn, 4);
});

test('stepTurn does not fire again inside the same 16-tick block (turn counter moved on)', () => {
  const s0: TurnState = { turn: 0, current: 0, alive: two };
  const s1 = stepTurn(s0, 480, 5, 9);
  assert.notEqual(s1, s0);
  for (let tick = 481; tick < 960; tick++) assert.equal(stepTurn(s1, tick, 5, 9), s1, `tick ${tick}`);
});

test('no advance outside the chapter gate, even at a due tick', () => {
  const s0: TurnState = { turn: 0, current: 0, alive: two };
  assert.equal(stepTurn(s0, 480, 8, 5), s0);
});

test('dead slots are skipped', () => {
  assert.equal(nextPlayer(0, [true, false, true, false]), 2);
  assert.equal(nextPlayer(2, [true, false, true, false]), 0);
});

test('a single live side keeps the turn', () => {
  assert.equal(nextPlayer(1, [false, true, false, false]), 1);
});

test('three live sides: last live slot other than the starting one (static reading, unverified)', () => {
  assert.equal(nextPlayer(0, [true, true, true, false]), 2);
});

test('round ends when a palace is gone; the owner is the loser', () => {
  const r = roundResult({ palaceStanding: [true, false], elapsedUnits: 100, limitMinutes: [0, 0] });
  assert.deepEqual(r, { over: true, losers: [1] });
});

test('round continues while every palace stands and no time limit is reached', () => {
  const r = roundResult({ palaceStanding: [true, true], elapsedUnits: 3600, limitMinutes: [0, 0] });
  assert.deepEqual(r, { over: false, losers: [] });
});

test('time limit: side over its limit loses (inferred rule, P4.5l)', () => {
  const r = roundResult({ palaceStanding: [true, true], elapsedUnits: 361, limitMinutes: [0, 6] });
  assert.deepEqual(r, { over: true, losers: [1] });
  const exact = roundResult({ palaceStanding: [true, true], elapsedUnits: 360, limitMinutes: [0, 6] });
  assert.equal(exact.over, false);
});

test('palace of side 1 removed, side 0 standing: only side 1 loses (both ways, P8.3j)', () => {
  const standing = roundResult({ palaceStanding: [true, true], elapsedUnits: 10, limitMinutes: [0, 0] });
  assert.deepEqual(standing, { over: false, losers: [] });
  const removed = roundResult({ palaceStanding: [true, false], elapsedUnits: 10, limitMinutes: [0, 0] });
  assert.deepEqual(removed, { over: true, losers: [1] });
});

test('palace presence from the two per-side counters of the mode 0 helper (P8.3j)', () => {
  assert.equal(palaceStandingFromCounters(1, 0), true);
  assert.equal(palaceStandingFromCounters(0, 2), true);
  assert.equal(palaceStandingFromCounters(0, 0), false);
  assert.equal(palaceStandingFromCounters(0x80, 0x80), false); // byte sum wraps to 0
});

test('time limit unit is the tick block (elapsed >> 4), compared with byte * 60 (static, P8.3j)', () => {
  // 6 * 60 = 360 units: 361 units is over, 360 is not.
  assert.equal(roundResult({ palaceStanding: [true, true], elapsedUnits: 360, limitMinutes: [6, 0] }).over, false);
  assert.equal(roundResult({ palaceStanding: [true, true], elapsedUnits: 361, limitMinutes: [6, 0] }).over, true);
});
