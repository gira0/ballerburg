import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BLOCK_HEIGHT, type Flight } from '../src/aim.js';
import { castlesForLevel, freePlace, parseLayoutDoc, resolveFlight, type LayoutDoc } from '../src/castleLayout.js';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables, type Vec3 } from '../src/collision.js';
import { fullDurability } from '../src/damage.js';
import { PALACE_TYPE } from '../src/match.js';
import { CPU, HUMAN, WEAPONS, aimAt, buy, humanShot, isOver, newGame, status, viewCellOf } from '../src/play.js';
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
  plateaus: { 5: [[0, 0, 0], [18, 10, 3], [PALACE_TYPE, 14, 10], [0x24, 0, 0]], 7: [[0, 2, 1], [PALACE_TYPE, 14, 10]] },
};
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const terrain: CollisionTables = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const castles = castlesForLevel(doc, 3)!;
const game = () => newGame(terrain, shots, 1, castles);
const flightOver = (...track: Vec3[]): Flight => ({ cells: [], track, end: 'hit', ticks: track.length, impact: track.at(-1) ?? [0, 0, 0] });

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

test('buildings get their footprint on the map, palace first, weapons left out', () => {
  assert.equal(castlesForLevel(doc, 4), undefined);
  // Type 0: x grows and z falls with the grid. Start cell (-20, -10) is world (-20480, 10240).
  assert.deepEqual(castles.human.cells, [
    { type: PALACE_TYPE, x: -20480 + 14 * 256, z: 10240 - 14 * 256, size: 1024, durability: 200, alive: true },
    { type: 0, x: -20480, z: 10240 - 256, size: 256, durability: 40, alive: true },
    { type: 18, x: -20480 + 10 * 256, z: 10240 - 5 * 256, size: 512, durability: fullDurability(18), alive: true },
  ]);
  // The first other castle is the opponent (player 0). Type 1 swaps the axes and both fall.
  const wall = castles.cpu.cells[1]!;
  assert.deepEqual([wall.x, wall.z], [20480 - 2 * 256, 10240 - 3 * 256]);
  assert.deepEqual(castles.anchors, { human: viewCellOf(castles.human.cells[0]!), cpu: viewCellOf(castles.cpu.cells[0]!) });
});

test('a shot strikes the building under it only when it is low enough', () => {
  const wall = castles.cpu.cells[1]!;
  const x = wall.x + 128, z = wall.z + 128;
  const pass = (height: number) => {
    const g = game();
    return resolveFlight(g.match, HUMAN, flightOver([x - 600, -height, z], [x + 600, -height, z]), terrain, 0);
  };
  assert.deepEqual(pass(BLOCK_HEIGHT), { target: CPU, cell: 1, damage: 12, removed: false });
  assert.equal(pass(BLOCK_HEIGHT + 1), null);
  // The footprint is 256 wide, not a whole terrain cell: 200 units beside it is a miss.
  const g = game();
  assert.equal(resolveFlight(g.match, HUMAN, flightOver([x - 600, 0, z + 200], [x + 600, 0, z + 200]), terrain, 0), null);
  assert.equal(g.match.events.at(-1)?.type, 'shot-miss');
  // Own buildings are never hit.
  const own = castles.human.cells[0]!;
  assert.equal(resolveFlight(g.match, HUMAN, flightOver([own.x, 0, own.z], [own.x + 900, 0, own.z + 900]), terrain, 0), null);
});

test('a bought building takes a free place inside the castle', () => {
  const g = game();
  assert.equal(buy(g, 18).ok, true);
  const cells = g.match.sides[HUMAN]!.cells;
  const bought = cells.at(-1)!;
  assert.equal(bought.size, 512);
  assert.ok(bought.x >= -20480 && bought.x + 512 <= -20480 + 8192 && bought.z <= 10240 - 512 && bought.z >= 10240 - 6144);
  for (const c of cells.slice(0, -1)) {
    assert.ok(bought.x >= c.x + c.size! || c.x >= bought.x + 512 || bought.z >= c.z + c.size! || c.z >= bought.z + 512);
  }
  // Walls (one grid cell each) fill every free grid cell, then there is no place left.
  const full = [...castles.human.cells];
  for (let next = freePlace(castles.human, full, 0); next; next = freePlace(castles.human, full, 0)) full.push(next);
  assert.equal(full.length - 3, 32 * 24 - 16 - 1 - 4);
});

test('a scripted match on real footprints ends with a fallen palace', () => {
  const g = game();
  g.onShot = (s) => {
    if (s.struck) assert.ok(s.flight.cells.includes(s.struck.cell), 'the sounds time a hit by its place on the path');
  };
  for (let n = 0; !isOver(g) && n < 2000; n++) {
    const weapon = WEAPONS[n % WEAPONS.length]!.type;
    humanShot(g, weapon, aimAt(g, viewCellOf(g.match.sides[CPU]!.cells[0]!), weapon));
  }
  assert.equal(status(g).over, true);
});
