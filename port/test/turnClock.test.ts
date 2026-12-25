// The turn clock of a HotSeat match (P8.4fr): the seconds left of the turn on, from the match's own turn state.
import assert from 'node:assert/strict';
import test from 'node:test';
import type { Match } from '../src/match.js';
import { turnClockOf } from '../src/ui/turnClock.js';
import { TURN_TICKS, TURN_UNITS } from '../src/turns.js';

const match = (over: { chapter: number; level: number; turn: number; current: number; clock: number }) =>
  ({
    chapter: over.chapter, level: over.level,
    turn: { turn: over.turn, current: over.current, alive: [true, true, false, false] },
    sim: { clock: over.clock },
  }) as unknown as Match;

test('a real-time match has no turn clock', () => {
  assert.equal(turnClockOf(match({ chapter: 2, level: 9, turn: 0, current: 0, clock: 100 })), undefined);
  assert.equal(turnClockOf(match({ chapter: 5, level: 8, turn: 0, current: 0, clock: 100 })), undefined);
});

test('a HotSeat turn starts at 30 seconds and counts down to 0 on the tick the turn ends', () => {
  const start = turnClockOf(match({ chapter: 5, level: 9, turn: 0, current: 1, clock: 0 }));
  assert.deepEqual(start, { side: 1, seconds: TURN_UNITS });
  const end = turnClockOf(match({ chapter: 5, level: 9, turn: 0, current: 1, clock: TURN_TICKS - 1 }));
  assert.equal(end?.seconds, 1);
  const next = turnClockOf(match({ chapter: 5, level: 9, turn: 1, current: 0, clock: TURN_TICKS }));
  assert.deepEqual(next, { side: 0, seconds: TURN_UNITS });
});
