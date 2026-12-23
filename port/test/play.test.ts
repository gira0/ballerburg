import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CELL, FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { PALACE_TYPE } from '../src/match.js';
import {
  CPU, HUMAN, HUMAN_ANCHOR, WEAPONS, aimAt, buy, buildChoices, cellOrigin, describeEvent, freshEvents,
  humanShot, newGame, pass, startCastle, status, START_CASH, viewCellOf, isOver,
} from '../src/play.js';
import type { ShotTables } from '../src/shotPhysics.js';

// Synthetic tables only (no game bytes): flat ground and a fixed shot speed, as in aim.test.ts.
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
function flat(h = 0): CollisionTables {
  return { heights: new Int16Array(HEIGHT_COUNT).fill(h), flags: new Uint8Array(FLAG_COUNT) };
}

test('a castle starts with its palace on the anchor and two wall pieces', () => {
  const cells = startCastle(HUMAN_ANCHOR);
  assert.equal(cells.length, 3);
  assert.equal(cells[0]!.type, PALACE_TYPE);
  assert.deepEqual(viewCellOf(cells[0]!), [...HUMAN_ANCHOR]);
  assert.ok(cells.every((c) => c.alive));
});

test('cell origins and view cells agree (view cell 64 is world 0)', () => {
  assert.deepEqual(cellOrigin(64, 64), [0, 0]);
  const [x, z] = cellOrigin(40, 80);
  assert.deepEqual(viewCellOf({ x, z }), [40, 80]);
  assert.equal(x + CELL, cellOrigin(41, 80)[0]);
});

test('buying checks the turn, the cash and the building list', () => {
  const g = newGame(flat(), shots);
  assert.equal(buy(g, 17).ok, false, 'Superwaffe costs 5000, more than the start cash');
  assert.ok(buildChoices().every((b) => b.type !== PALACE_TYPE && b.cost > 0));
  assert.equal(buy(g, 27).ok, true, 'Magierturm costs 900');
  assert.equal(status(g).cash, START_CASH - 900);
  assert.equal(buy(g, 27).ok, false, 'only 600 left');
  assert.equal(buy(g, 14).ok, false, 'type 14 is not a building');
  assert.equal(g.match.turn.current, HUMAN);
});

test('one shot passes the turn to the CPU and back to the human', () => {
  const g = newGame(flat(), shots);
  const before = status(g).turn;
  humanShot(g, WEAPONS[0]!.type, { heading: 1024, elevation: 418, power: 20 });
  const s = status(g);
  assert.equal(s.current, HUMAN);
  assert.equal(s.turn, before + 2);
  assert.equal(s.fired[HUMAN], 1);
  assert.equal(s.fired[CPU], 1);
});

test('the human cannot shoot or buy on the CPU turn', () => {
  const g = newGame(flat(), shots);
  pass(g);
  assert.equal(status(g).current, HUMAN);
  g.match.turn = { ...g.match.turn, current: CPU };
  assert.throws(() => humanShot(g, WEAPONS[0]!.type, { heading: 0, elevation: 418, power: 20 }), /Not your turn/);
  assert.equal(buy(g, 27).ok, false);
});

test('a scripted human fires at the CPU palace until a palace falls', () => {
  const g = newGame(flat(), shots);
  let turns = 0;
  while (!isOver(g) && turns < 2000) {
    const weapon = WEAPONS[turns % WEAPONS.length]!.type;
    const target = viewCellOf(g.match.sides[CPU]!.cells[0]!);
    humanShot(g, weapon, aimAt(g, target, weapon));
    turns += 1;
  }
  const s = status(g);
  assert.equal(s.over, true, `no palace fell in ${turns} turns`);
  assert.ok(s.result.length > 0);
  const lines = freshEvents(g);
  assert.ok(lines.some((l) => l.endsWith('Round over.')));
  assert.ok(lines.every((l) => l.length > 0));
});

test('event text covers hits, misses and the round end', () => {
  assert.equal(describeEvent({ type: 'shot-miss', side: HUMAN }), 'You shot missed.');
  assert.equal(
    describeEvent({ type: 'hit', side: HUMAN, target: CPU, cell: 0, damage: 12, removed: false }),
    "You hit CPU's castle for 12.",
  );
  assert.equal(describeEvent({ type: 'income', side: 0, cash: 1 }), null);
  assert.equal(describeEvent({ type: 'end', losers: [CPU], tick: 0 }), 'Round over.');
});
