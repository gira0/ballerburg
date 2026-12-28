import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castlesForLevel, freePlace, parseLayoutDoc, type LayoutDoc } from '../src/castleLayout.js';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { PALACE_TYPE } from '../src/match.js';
import { CPU, HUMAN, buy, castleOf, cellsOf, newGame, palaceOf, tickGame, viewCellOf, weaponsOf } from '../src/play.js';
import type { ShotTables } from '../src/shotPhysics.js';

// Synthetic layouts only (no game bytes). Footprints: palace 4, wall (type 0) 1, house (type 18) 2, weapon 0x24 3.
const sizes = Array.from({ length: 0x36 }, (_, t) => ({ [PALACE_TYPE]: 4, 18: 2, 0x24: 3 })[t] ?? 1);
const doc: LayoutDoc = {
  sizes,
  levels: [
    {
      level: 3, record: 'LvX', human: 2,
      castles: [
        { player: 0, col: 20, row: -10, type: 1, plateau: 7 },
        { player: 1, col: 0, row: 20, type: 0, plateau: 7 },
        { player: 2, col: -20, row: -10, type: 0, plateau: 5 },
      ],
    },
  ],
  plateaus: { 5: [[0, 5, 0], [18, 10, 3], [PALACE_TYPE, 14, 10], [0x24, 0, 0]], 7: [[0, 2, 1], [PALACE_TYPE, 14, 10]] },
};
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const terrain: CollisionTables = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const castles = castlesForLevel(doc, 3)!;
const game = () => newGame(terrain, shots, 1, castles);

test('the shape of castle_layouts.json is checked', () => {
  assert.equal(parseLayoutDoc(structuredClone(doc)).levels.length, 1);
  const broken = (edit: (d: any) => void): void => {
    const d = structuredClone(doc);
    edit(d);
    assert.throws(() => parseLayoutDoc(d), TypeError);
  };
  assert.throws(() => parseLayoutDoc({}), TypeError);
  broken((d) => { d.levels[0].human = 3; }); // no castle in the human's slot
  broken((d) => { d.levels[0].castles[0].plateau = 6; }); // unknown list
  broken((d) => { d.plateaus[7].pop(); }); // no palace
  broken((d) => { d.plateaus[7][0][0] = 99; }); // type without a footprint
  broken((d) => { d.levels[0].castles[0].type = 4; });
});

test('buildings get their footprint on the map, weapons stand on their own platform', () => {
  assert.equal(castlesForLevel(doc, 4), undefined);
  const g = game();
  const cells = cellsOf(g, HUMAN).map(({ type, x, z, size }) => ({ type, x, z, size }));
  // A wall without neighbours has shape 5 (walls.ts). Castle type 0: x grows and z falls with the grid. Start cell (-20, -10) is world (-20480, 10240).
  assert.deepEqual(cells, [
    { type: 5, x: -20480 + 5 * 256, z: 10240 - 256, size: 256 },
    { type: 18, x: -20480 + 10 * 256, z: 10240 - 5 * 256, size: 512 },
    { type: PALACE_TYPE, x: -20480 + 14 * 256, z: 10240 - 14 * 256, size: 1024 },
    { type: 0x1f, x: -20480, z: 10240 - 3 * 256, size: 768 },
  ]);
  assert.deepEqual(weaponsOf(g).map((w) => [w.type, w.cell]), [[0x24, viewCellOf(cellsOf(g, HUMAN)[3]!)]]);
  // The first other castle is the opponent (player 0). Type 1 swaps the axes and both fall.
  const wall = cellsOf(g, CPU)[0]!;
  assert.deepEqual([wall.x, wall.z], [20480 - 2 * 256, 10240 - 3 * 256]);
  assert.deepEqual(castles.anchors, { human: viewCellOf(palaceOf(g, HUMAN)!), cpu: viewCellOf(palaceOf(g, CPU)!) });
});

test('a bought building takes the free place nearest to the palace', () => {
  const g = game();
  assert.equal(buy(g, 18).ok, true);
  tickGame(g, 2);
  const cells = cellsOf(g, HUMAN);
  const bought = cells.find((c) => c.construction !== undefined)!;
  assert.equal(bought.type, 18);
  const palace = palaceOf(g, HUMAN)!;
  assert.ok(Math.max(Math.abs(bought.x - palace.x), Math.abs(bought.z - palace.z)) <= 1024);
  for (const c of cells) {
    if (c === bought) continue;
    assert.ok(bought.x >= c.x + c.size || c.x >= bought.x + 512 || bought.z >= c.z + c.size || c.z >= bought.z + 512);
  }
});

test('small weapons go on walls and towers, large ones on free ground, until there is no place left', () => {
  const castle = castleOf(game(), HUMAN);
  assert.deepEqual(freePlace(castle, 0x2f), [5, 0]);
  castle.weaponGrid[5 * 24] = 0;
  assert.equal(freePlace(castle, 0x2f), undefined);
  assert.notEqual(freePlace(castle, 0x26), undefined);
  castle.cellGrid.fill(0);
  assert.equal(freePlace(castle, 0x26), undefined);
});

test('a fourth number of a piece is its quarter turns (0x480a40)', () => {
  const turned = structuredClone(doc) as unknown as { plateaus: Record<number, number[][]> };
  turned.plateaus[5]![1]!.push(1);
  const g = newGame(terrain, shots, 1, castlesForLevel(parseLayoutDoc(turned), 3)!);
  const cell = cellsOf(g, HUMAN).find((c) => c.type === 18)!;
  assert.equal(cell.flags >> 12 & 3, 1);
});
