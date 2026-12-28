import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  COUNTER_GROUP, COUNTER_GROUP_TABLE_VA, FOOTPRINT, FOOTPRINT_TABLE_VA, GRID_COLS, GRID_EMPTY, RUIN_BASE, RUIN_SLOTS,
  damageCell, emptyCastle, removeCell, removeWeapon,
  type Castle, type CastleWorld, type RemovalEvent,
} from '../src/removal.js';
import { buildCastle, world, type GoldenCastle } from './goldenCastle.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

interface Golden {
  op: ['cell' | 'weapon' | 'area' | 'half', number, number, number];
  statuePlayer: number;
  clock: number;
  castles: GoldenCastle[];
  actions: [state: number, key: number, index: number, type: number, owner: number][];
  want: { events: string[]; castles: unknown[]; actions: number[]; effects: number };
}
const golden: Golden[] = JSON.parse(readFileSync(`${root}tools_src/golden/removal.json`, 'utf8'));

function state(castle: Castle): unknown {
  return {
    cells: castle.cellOrder.map((i) => [i, castle.cells[i]!.durability]),
    weapons: castle.weapons.flatMap((w, i) => (w === undefined ? [] : [i])),
    ruins: castle.ruinOrder.map((i) => {
      const r = castle.ruins[i]!;
      return [i, r.type, r.b, r.c, r.flags];
    }),
    liveBuildings: castle.liveBuildings,
    liveWeapons: castle.liveWeapons,
    transporter: Number(castle.transporter),
    timer: castle.timer,
    finished: [...castle.finished],
    building: [...castle.building],
    grids: createHash('sha1').update(castle.cellGrid).update(castle.weaponGrid).digest('hex').slice(0, 16),
  };
}

function apply(w: CastleWorld, [op, owner, index, arg]: Golden['op']): RemovalEvent[] {
  if (op === 'cell') return removeCell(w, owner, index, arg === 0);
  if (op === 'weapon') return removeWeapon(w, owner, index);
  if (op === 'area') return damageCell(w, owner, index, arg);
  return damageCell(w, owner, index, 0); // the recorded durability is the one after a direct hit
}

const eventText = (e: RemovalEvent): string[] => {
  if (e.kind === 'cell') return [`c${e.owner}:${e.cell}`];
  if (e.kind === 'weapon') return [`w${e.owner}:${e.slot}`];
  return e.kind === 'ruin' ? [`r${e.owner}:${e.ruin}`] : [];
};

test('replays every removal of the emulated original code', () => {
  assert.equal(golden.length, 200);
  golden.forEach((g, n) => {
    const actions = g.actions.map(([st, key, index, type, owner]) => ({ state: st, key, index, type, owner }));
    const w = world({ castles: g.castles.map(buildCastle), actions, statuePlayer: g.statuePlayer, clock: g.clock });
    const events = apply(w, g.op);
    const got = {
      events: events.flatMap(eventText),
      castles: w.castles.map(state),
      actions: w.actions.map((a) => actions.indexOf(a)),
      effects: events.filter((e) => e.kind === 'effect').length,
    };
    assert.deepEqual(got, g.want, `vector ${n}: ${g.op.join(' ')}`);
  });
});

/** Castle 0 with a platform (cell 5) at (4, 6) and a Katapult (slot 2) on it. */
function siege(): CastleWorld {
  const castle = buildCastle({
    cells: [[5, 0x1f, 4, 6, 0, 60]], weapons: [[2, 0x22, 4, 6]], ruins: [], liveBuildings: 0, liveWeapons: 1, transporter: 0,
  });
  return world({ castles: [castle] });
}

test('platform and weapon go together; only a destroyed platform leaves a ruin', () => {
  const kinds = (events: RemovalEvent[]): string[] => events.map((e) => e.kind);
  const a = siege();
  assert.deepEqual(kinds(removeWeapon(a, 0, 2)), ['weapon', 'cell']);
  assert.ok(a.castles[0]!.weaponGrid.every((v) => v === GRID_EMPTY));
  const b = siege();
  assert.deepEqual(kinds(removeCell(b, 0, 5)), ['weapon', 'cell', 'ruin']);
  assert.equal(b.castles[0]!.weaponGrid[4 * GRID_COLS + 6], RUIN_BASE);
  assert.deepEqual([a, b].map((w) => w.castles[0]!.liveWeapons), [0, 0]);
});

test('a platform below half durability goes, one at half stays', () => {
  const w = siege();
  assert.deepEqual(damageCell(w, 0, 5, 30), []);
  assert.equal(damageCell(w, 0, 5, 1).length, 3);
});

test('unknown cells and weapons are refused', () => {
  assert.throws(() => removeCell(siege(), 0, 6), RangeError);
  assert.throws(() => removeWeapon(siege(), 0, 3), RangeError);
  assert.throws(() => removeCell(siege(), 1, 5), RangeError);
  assert.equal(emptyCastle().ruinFree.length, RUIN_SLOTS);
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('tables match the local EXE', { skip: !existsSync(exe) && 'no game media' }, () => {
  const bytes = readFileSync(exe);
  const read = (va: number, n: number): number[] => [...bytes.subarray(va - 0x400000, va - 0x400000 + n)];
  assert.deepEqual(read(FOOTPRINT_TABLE_VA, FOOTPRINT.length), FOOTPRINT);
  assert.deepEqual(read(COUNTER_GROUP_TABLE_VA, COUNTER_GROUP.length), COUNTER_GROUP);
});

test('a falling Statue reports one bolt for every building it draws', () => {
  const castle = buildCastle({
    cells: [[0, 0x1c, 0, 0, 0, 100], [1, 0x12, 10, 10, 0, 100]], weapons: [], ruins: [], liveBuildings: 1, liveWeapons: 0, transporter: 0,
  });
  castle.finished.fill(1);
  const bolts = removeCell(world({ castles: [castle], statuePlayer: 0, clock: 7 }), 0, 0).filter((e) => e.kind === 'bolt');
  assert.equal(bolts.length, 5);
});
