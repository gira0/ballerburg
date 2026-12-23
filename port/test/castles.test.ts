import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { anchorCell, anchorsForLevel, castleGridToWorld, levelNumber, parseCastleDoc, type CastleDoc } from '../src/castles.js';
import { CPU, HUMAN, buy, newGame, viewCellOf } from '../src/play.js';
import { PALACE_TYPE } from '../src/match.js';
import type { ShotTables } from '../src/shotPhysics.js';

// Synthetic data only (no game bytes): two castles of level 9 with the centres of the EXE table's rule
// (type 0 centre x = (col + 4) * 0x400), and flat ground for the match.
const doc: CastleDoc = {
  levels: [
    {
      level: 0,
      castles: [
        { player: 0, type: 2, centre: [-1025, 21503] },
        { player: 1, type: 2, centre: [25599, -1] },
        { player: 2, type: 0, centre: [-23552, -3073] },
        { player: 3, type: 0, centre: [0, -22529] },
      ],
    },
  ],
};
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
function flat(h = 0): CollisionTables {
  return { heights: new Int16Array(HEIGHT_COUNT).fill(h), flags: new Uint8Array(FLAG_COUNT) };
}

test('castles.json shape is checked', () => {
  assert.equal(parseCastleDoc(doc).levels.length, 1);
  assert.throws(() => parseCastleDoc({}), TypeError);
  assert.throws(() => parseCastleDoc({ levels: [{ level: 0, castles: [{ player: 0, type: 0, centre: [1.5, 0] }] }] }), TypeError);
});

test('a castle centre maps to the view cell that contains it (1024 units per cell, view cell 64 is 0)', () => {
  assert.deepEqual(anchorCell([0, 0]), [64, 64]);
  assert.deepEqual(anchorCell([-1025, 21503]), [62, 84]);
  assert.deepEqual(anchorCell([1023, -1]), [64, 63]);
});

test('level numbers come from the id and the anchors use players 0 and 1', () => {
  assert.equal(levelNumber('Level09'), 9);
  assert.equal(levelNumber('Map'), undefined);
  assert.deepEqual(anchorsForLevel(doc, 0), { human: [62, 84], cpu: [88, 63] });
  assert.equal(anchorsForLevel(doc, 5), undefined);
});

test('a match starts with each palace on its castle anchor, and buying uses the human anchor', () => {
  const anchors = anchorsForLevel(doc, 0)!;
  const g = newGame(flat(), shots, 1, anchors);
  assert.deepEqual(g.anchors, anchors);
  const palace = (side: number) => g.match.sides[side]!.cells.find((c) => c.type === PALACE_TYPE)!;
  assert.deepEqual(viewCellOf(palace(HUMAN)), [...anchors.human]);
  assert.deepEqual(viewCellOf(palace(CPU)), [...anchors.cpu]);
  g.match.sides[HUMAN]!.income = { ...g.match.sides[HUMAN]!.income, cash: 100000 };
  assert.equal(buy(g, 24).ok, true);
  const bought = g.match.sides[HUMAN]!.cells.at(-1)!;
  const [col, row] = viewCellOf(bought);
  assert.ok(Math.abs(col - anchors.human[0]) <= 4 && Math.abs(row - anchors.human[1]) <= 1, 'bought cell near the human castle');
});

test('the castle grid starts at the start cell and turns with the castle type', () => {
  const at = (type: number, gx: number, gy: number) => castleGridToWorld({ col: 3, row: -18, type }, gx, gy);
  for (const type of [0, 1, 2, 3]) assert.deepEqual(at(type, 0, 0), [3072, 18432]);
  assert.deepEqual(at(0, 2, 1), [3072 + 512, 18432 - 256]);
  assert.deepEqual(at(1, 2, 1), [3072 - 256, 18432 - 512]);
  assert.deepEqual(at(2, 2, 1), [3072 - 512, 18432 + 256]);
  assert.deepEqual(at(3, 2, 1), [3072 + 256, 18432 + 512]);
  // The far corner of the 32 x 24 grid is the far corner of the 8 x 6 footprint (level 0, player 0).
  assert.deepEqual(at(2, 32, 24), [-5120, 24576]);
  assert.throws(() => at(4, 0, 0), RangeError);
});
