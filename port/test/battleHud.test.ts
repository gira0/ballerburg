// The numbers of the game's battle screen (P8.4fh); no game files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePhrases } from '../src/ui/hudArt.js';
import { MIN_SCALE, hudScale } from '../src/ui/hudLayout.js';
import { conditionPercent, counters, digits, enemyMapPoint, enemyMapWorld, ownMapCell, stepWeapon } from '../src/ui/hudModel.js';
import { stepHeading } from '../src/cpuAim.js';
import type { SimCastle } from '../src/sim/state.js';

const BALLISTA = 0x2b, CATAPULT = 0x22;

test('the arrows step half a degree and the power, or a ballista\'s elevation', () => {
  const aim = { heading: stepHeading(100, 1), elevation: 22 * 11, power: 30 };
  assert.deepEqual(counters(aim, CATAPULT, 1), { heading: 50, value: 30 });
  assert.deepEqual(counters(aim, BALLISTA, 1), { heading: 50, value: 22 });
  assert.equal(stepWeapon(aim, CATAPULT, 1, 2, 0).heading, stepHeading(102, 1));
  assert.equal(stepWeapon(aim, CATAPULT, 1, 0, 1).power, 31);
  assert.equal(stepWeapon(aim, BALLISTA, 1, 0, -1).elevation, 21 * 11);
  // Direction wraps round.
  assert.equal(stepWeapon({ ...aim, heading: stepHeading(0, 0) }, CATAPULT, 0, -1, 0).heading, stepHeading(719, 0));
});

test('counters and gauges', () => {
  assert.deepEqual(digits(7), [0, 0, 7]);
  assert.deepEqual(digits(1234), [9, 9, 9]);
  assert.equal(conditionPercent(100, 100), 100);
  assert.equal(conditionPercent(75, 100), 50);
  assert.equal(conditionPercent(30, 100), 1);
});

test('the maps: a cell of the own map, and the other castle\'s map and back', () => {
  assert.deepEqual(ownMapCell(1, 21), [0, 0]);
  assert.deepEqual(ownMapCell(160, 140), [31, 23]);
  assert.equal(ownMapCell(80, 10), undefined);
  const castle = (type: number, x: number, z: number): SimCastle => ({ start: { type, col: x, row: z } }) as unknown as SimCastle;
  for (const turn of [0, 1, 2, 3]) {
    const me = castle(0, 40, 40), other = castle(turn, 90, 70);
    const world = enemyMapWorld(me, other, 37, 122);
    const back = enemyMapPoint(me, other, ...world);
    assert.ok(Math.hypot(back[0] - 37, back[1] - 122) < 1e-6, `${turn}: ${back}`);
  }
});

test('the screen scales down to a least size, and the words come from their offsets', () => {
  assert.equal(hudScale(1024, 768), 1);
  assert.ok(hudScale(560, 700) < MIN_SCALE);
  const text = new Uint8Array([65, 0, 0xfc, 0]);
  const pointers = new Uint8Array(new Uint32Array([0, 2, 9]).buffer);
  assert.deepEqual(parsePhrases(text, pointers), ['A', 'ü', '']);
});
