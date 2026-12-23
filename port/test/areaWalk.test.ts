import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  WALK_EMPTY,
  WALK_GRID_SIZE,
  applyWalkVisit,
  gridWindow,
  pickPlayer,
  walkAreaHits,
  type PlayerBox,
  type WalkRecord,
} from '../src/areaWalk.js';

const BOX: PlayerBox = { xmin: 0, xmax: 20000, ymin: 0, ymax: 20000 };
const EMPTY_BOX: PlayerBox = { xmin: 0, xmax: -1000, ymin: 0, ymax: -1000 };
const BOXES = [BOX, EMPTY_BOX, EMPTY_BOX, EMPTY_BOX];
const FLAGS = [0, 0, 0, 0];
const CELL_ID = 0x100000;

// Grid cell of a world position, as the walk computes it: (v + 0x8000) >> 10.
const gcell = (v: number) => Math.floor((v + 0x8000) / 1024);

/** Builds the grid and the record array from a list of records; list order is the linked-list order per cell. */
function build(recs: Array<Partial<WalkRecord> & { x: number; y: number }>) {
  const grid = new Array<number>(WALK_GRID_SIZE * WALK_GRID_SIZE).fill(WALK_EMPTY);
  const records: WalkRecord[] = recs.map((r) => ({
    next: WALK_EMPTY,
    type: 18,
    stamp: 0,
    hitId: CELL_ID | 0,
    ...r,
  }));
  records.forEach((rec, i) => {
    const idx = (gcell(rec.y) << 6) | gcell(rec.x);
    // Append to the cell's list so the first record added is the list head.
    if (grid[idx] === WALK_EMPTY) {
      grid[idx] = i;
    } else {
      let j = grid[idx]!;
      while (records[j]!.next !== WALK_EMPTY) j = records[j]!.next;
      records[j]!.next = i;
    }
  });
  return { grid, records };
}

const HIT = { x: 5000, y: 5000, effectMode: 0 };

test('pickPlayer takes the first box that holds the hit (with the 520 margin)', () => {
  const far: PlayerBox = { xmin: 30000, xmax: 31000, ymin: 30000, ymax: 31000 };
  assert.equal(pickPlayer(5000, 5000, [far, BOX, EMPTY_BOX, EMPTY_BOX]), 1);
  assert.equal(pickPlayer(5000, 5000, [far, far, far, far]), -1);
  // Margin: a hit 520 units outside the box still counts, 521 does not.
  const small: PlayerBox = { xmin: 1000, xmax: 2000, ymin: 1000, ymax: 2000 };
  assert.equal(pickPlayer(1000 - 520, 1500, [small]), 0);
  assert.equal(pickPlayer(1000 - 521, 1500, [small]), -1);
});

test('gridWindow clamps the scan window to the player box', () => {
  const w = gridWindow({ xmin: 4900, xmax: 9000, ymin: 0, ymax: 9000 }, 5000, 5000);
  // x - 520 = 4480 is clamped up to 4900 (cell 36); x + 520 = 5520 is cell 37, end exclusive 38.
  assert.deepEqual(w, { gx0: gcell(4900), gx1: gcell(5520) + 1, gy0: gcell(4480), gy1: gcell(5520) + 1 });
});

test('a record at the hit point takes area damage', () => {
  const { grid, records } = build([{ x: 5000, y: 5000, type: 18, hitId: CELL_ID | 7 }]);
  const visits = walkAreaHits(HIT, BOXES, FLAGS, grid, records, { counter: 0 });
  assert.equal(visits.length, 1);
  const v = visits[0]!;
  assert.equal(v.owner, 0);
  assert.equal(v.cell, 7);
  assert.equal(v.damage, 3);
  assert.equal(v.damageHit, true);
  assert.equal(v.effect, false);
  assert.deepEqual(applyWalkVisit(v, 40), { durability: 37, removed: false });
});

test('distance limits: damage below 460, effect only up to 520, nothing beyond', () => {
  const near = build([{ x: 5000 + 459, y: 5000 }]);
  const v1 = walkAreaHits({ ...HIT, effectMode: 1 }, BOXES, FLAGS, near.grid, near.records, { counter: 0 });
  assert.equal(v1[0]!.damageHit, true);
  assert.equal(v1[0]!.effect, true);

  // 460^2 = 211600 is the first squared distance without damage; 470 is in the effect ring only.
  const ring = build([{ x: 5000 + 470, y: 5000 }]);
  const v2 = walkAreaHits({ ...HIT, effectMode: 1 }, BOXES, FLAGS, ring.grid, ring.records, { counter: 0 });
  assert.equal(v2.length, 1);
  assert.equal(v2[0]!.damageHit, false);
  assert.equal(v2[0]!.effect, true);
  assert.deepEqual(applyWalkVisit(v2[0]!, 40), { durability: 40, removed: false });

  // Without mode 1 the ring record is not visited at all.
  const v3 = walkAreaHits({ ...HIT, effectMode: 0 }, BOXES, FLAGS, ring.grid, ring.records, { counter: 1 });
  assert.equal(v3.length, 0);

  const far = build([{ x: 5000 + 521, y: 5000 }]);
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, far.grid, far.records, { counter: 0 }).length, 0);
});

test('zero area damage, unknown types, other classes and the owner flag', () => {
  const zero = build([{ x: 5000, y: 5000, type: 0 }]);
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, zero.grid, zero.records, { counter: 0 }).length, 0);

  const typeLimit = build([{ x: 5000, y: 5000, type: 0x22 }]);
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, typeLimit.grid, typeLimit.records, { counter: 0 }).length, 0);

  const other = build([{ x: 5000, y: 5000, hitId: 0x200000 }]);
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, other.grid, other.records, { counter: 0 }).length, 0);

  const flagged = build([{ x: 5000, y: 5000, type: 18 }]);
  const v = walkAreaHits(HIT, BOXES, [0x40, 0, 0, 0], flagged.grid, flagged.records, { counter: 0 });
  assert.equal(v[0]!.damage, 2);
  const one = build([{ x: 5000, y: 5000, type: 20 }]); // area 1 is not lowered
  assert.equal(walkAreaHits(HIT, BOXES, [0x40, 0, 0, 0], one.grid, one.records, { counter: 0 })[0]!.damage, 1);
});

test('order: columns first (gx ascending), then rows, then the linked list of a cell', () => {
  // Cells: (36,36), (36,37), (37,36). Column 36 first, rows ascending inside it.
  const a = { x: 4900, y: 5300 }; // (36,37)
  const b = { x: 4900, y: 4900 }; // (36,36)
  const c = { x: 5400, y: 4900 }; // (37,36)
  const { grid, records } = build([a, b, c]);
  const visits = walkAreaHits(HIT, BOXES, FLAGS, grid, records, { counter: 0 });
  assert.deepEqual(visits.map((v) => v.record), [1, 0, 2]);

  // Two records in one cell: the list head is visited first.
  const lst = build([
    { x: 5000, y: 5000, hitId: CELL_ID | 1 },
    { x: 5010, y: 5000, hitId: CELL_ID | 2 },
  ]);
  const v2 = walkAreaHits(HIT, BOXES, FLAGS, lst.grid, lst.records, { counter: 0 });
  assert.deepEqual(v2.map((v) => v.cell), [1, 2]);
});

test('stamps: a record is visited once per walk, and the counter advances on every walk', () => {
  const { grid, records } = build([{ x: 5000, y: 5000 }]);
  const state = { counter: 0 };
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, grid, records, state).length, 1);
  assert.equal(state.counter, 1);
  assert.equal(records[0]!.stamp, 1);
  // A second walk has a new counter, so the record is visited again.
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, grid, records, state).length, 1);
  // A record stamped with a later counter is skipped.
  records[0]!.stamp = state.counter + 5;
  assert.equal(walkAreaHits(HIT, BOXES, FLAGS, grid, records, state).length, 0);
});

test('a hit outside every box walks nothing and leaves the counter moved', () => {
  const { grid, records } = build([{ x: 5000, y: 5000 }]);
  const state = { counter: 9 };
  assert.equal(walkAreaHits({ x: -5000, y: -5000, effectMode: 0 }, BOXES, FLAGS, grid, records, state).length, 0);
  assert.equal(state.counter, 10);
});
