import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { fullDurability } from '../src/damage.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { newMagic } from '../src/sim/magic.js';
import { giveOrder, price } from '../src/sim/orders.js';
import { insert, type QueueRecord } from '../src/sim/queue.js';
import { tickSim } from '../src/sim/sim.js';
import { TYPE_PALACE, WEAPON_STATE, isBall, newSim, platformFor, type CastleSetup, type Sim } from '../src/sim/state.js';

// The original action queue, run tick by tick in an emulator (tools_src/match_queue_vectors.py), against sim.ts.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
interface ShotVector {
  type: number; rot: number; research: number; power: number; heading: number; elevation: number; clock: number;
  first: number[] | null; lines: number; sha256: string; words: [number, number][];
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/match_queue.json`, 'utf8')) as {
  order: { starts: number[]; list: number[] }[];
  place: { type: number; rot: number; col: number; row: number; want: number[] }[];
  shots: ShotVector[];
  aim: { from: [number, number, number]; want: [number, number]; states: [number, number, number, number][] }[];
  repair: { type: number; damage: number; gains: number[]; end: number }[];
  remove: { type: number; weapon: number; torn: number }[];
};

const B = 10, C = 6, GROUND = 777;
const TOWER = 12;
const NO_TABLES: ShotTables = {
  speed: () => 0, drag: () => ({ num: 0, den: 1 }), elevation: () => 0, muzzleHeight: () => 0,
} as unknown as ShotTables;
// Ground far below, so that nothing is hit: the emulator run has the collision test cut short.
const deep = { heights: new Int16Array(HEIGHT_COUNT).fill(0x7fff), flags: new Uint8Array(FLAG_COUNT) };

function scene(pieces: CastleSetup['pieces'], o: { rot?: number; col?: number; row?: number; shots?: ShotTables; research?: number } = {}): Sim {
  const setup: CastleSetup = {
    start: { col: o.col ?? 3, row: o.row ?? 5, type: o.rot ?? 0 } as CastleSetup['start'],
    pieces: [...pieces, [TYPE_PALACE, 24, 16]], level: 0, kind: 0, gold: 1900, income: 0, tax: 0, people: 0, weaponCap: 8,
    research: o.research ?? 0,
  };
  const inputs = { terrain: deep, shots: o.shots ?? NO_TABLES, rules: { action: false, buildingLimit: 200 }, gravity: 34 };
  const bare = newSim([setup], inputs, 1, () => ({ power: 99, drift: 0 }));
  const sim: Sim = Object.assign(bare, { magic: newMagic(bare, [setup]) });
  Object.assign(sim.castles[0]!, { ground: GROUND });
  // The emulator has 99 for every type here; the real tables are checked in cpuAim.test.ts.
  for (let type = 0x22; type <= 0x35; type++) sim.ranges.set(type, { power: 99, drift: 0 });
  return sim;
}

const under = (type: number): CastleSetup['pieces'] => (platformFor(type) === undefined ? [[TOWER, B, C]] : []);

test('records with random start ticks end up in the order of the original list', () => {
  for (const { starts, list } of golden.order) {
    const queue: (QueueRecord & { index: number })[] = [];
    starts.forEach((start, index) => insert(queue, { state: 0, owner: 0, key: 0, index, type: 0, start, end: start }));
    assert.deepEqual(queue.map((r) => r.index), list);
  }
});

test('an ordered weapon starts with the heading, elevation and power of the original', () => {
  assert.equal(golden.place.length, 72);
  for (const v of golden.place) {
    if (price(v.type) === undefined) continue;
    const sim = scene(under(v.type), v);
    assert.equal(giveOrder(sim, 0, { k: 'build', type: v.type, b: B, c: C }), undefined);
    tickSim(sim);
    assert.equal(sim.castles[0]!.weapons[0], undefined, 'nothing stands before the next tick');
    tickSim(sim);
    const w = sim.castles[0]!.weapons[0]!;
    assert.deepEqual([w.heading, w.elevation, w.power], v.want, JSON.stringify(v));
  }
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('every ball of every weapon flies as in the original, and the reload starts on the same tick', { skip: !existsSync(exe) }, () => {
  const shots = readShotTables(readFileSync(exe));
  assert.equal(golden.shots.length, 72);
  for (const v of golden.shots) {
    const sim = scene([...under(v.type), [v.type, B, C]], { rot: v.rot, research: v.research, shots });
    const w = sim.castles[0]!.weapons[0]!;
    Object.assign(w, { heading: v.heading, wantHeading: v.heading, elevation: v.elevation, wantElevation: v.elevation, power: v.power });
    // The emulator launched outside of a tick at `clock`; an order given then starts one tick later as well.
    sim.clock = v.clock;
    assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 0 }), undefined);
    tickSim(sim);
    const lines: string[] = [];
    const words: [number, number][] = [];
    for (let n = 1; n <= 110; n++) {
      // The frame pass after the pump counts the reload down; the emulator ran the pump alone.
      const before = [w.state, w.countdown];
      tickSim(sim);
      for (const a of sim.actions) {
        if (!isBall(a) || a.start > v.clock + n) continue;
        const { pos, vel, drag, type } = a.ball;
        lines.push([n, type, ...pos, ...vel, drag.num, drag.den].join());
      }
      if (before[0] !== WEAPON_STATE.reloading && w.state === WEAPON_STATE.reloading) words.push([n, 0x8000 | (w.countdown + 1)]);
    }
    const what = `type ${v.type.toString(16)}, rotation ${v.rot}, research ${v.research}`;
    assert.equal(lines[0], v.first?.join(), what);
    assert.equal(lines.length, v.lines, what);
    assert.equal(createHash('sha256').update(lines.join(';')).digest('hex'), v.sha256, what);
    assert.deepEqual(words, v.words.slice(1, 2), what);
  }
});

test('turning and reloading go step by step as in the original', () => {
  for (const { from, want, states } of golden.aim) {
    const sim = scene([[TOWER, B, C], [0x2b, B, C]]);
    const w = sim.castles[0]!.weapons[0]!;
    Object.assign(w, {
      heading: from[0], elevation: from[1], state: WEAPON_STATE.reloading, countdown: from[2],
      wantHeading: want[0], wantElevation: want[1],
    });
    for (const state of states) {
      tickSim(sim);
      assert.deepEqual([w.heading, w.elevation, w.state, w.countdown], state, JSON.stringify({ from, want }));
    }
  }
});

test('a repair gives its points on the ticks of the original', () => {
  for (const v of golden.repair) {
    const sim = scene(v.type === TYPE_PALACE ? [] : [[v.type, B, C]]);
    const castle = sim.castles[0]!;
    const index = v.type === TYPE_PALACE ? castle.cells.findIndex((c) => c?.type === v.type) : 0;
    const cell = castle.cells[index]!;
    // A lone wall takes another shape at once (walls.ts); the emulator run keeps it.
    cell.type = v.type;
    cell.durability = fullDurability(v.type);
    castle.wealth.gold = 1e6;
    cell.durability -= v.damage;
    let last = cell.durability;
    if (giveOrder(sim, 0, { k: 'repair', cell: index }) !== undefined) {
      assert.equal(price(v.type), undefined, `type ${v.type} has a price but is not repaired`);
      continue;
    }
    assert.equal(giveOrder(sim, 0, { k: 'repair', cell: index }), 'busy');
    const gains: number[] = [];
    let end = 0;
    tickSim(sim);
    for (let n = 1; end === 0 && n < 5000; n++) {
      tickSim(sim);
      if (cell.durability !== last) gains.push(n);
      last = cell.durability;
      if (sim.actions.length === 0) end = n;
    }
    assert.deepEqual({ gains, end }, { gains: v.gains, end: v.end }, `type ${v.type}`);
    assert.equal(cell.durability, fullDurability(v.type));
  }
});

test('a torn down piece is gone on the next tick, with its weapon and without a ruin', () => {
  for (const { type, weapon, torn } of golden.remove) {
    const sim = scene(weapon && platformFor(weapon) !== undefined ? [[weapon, B, C]] : [[type, B, C], ...(weapon ? [[weapon, B, C]] as const : [])]);
    const castle = sim.castles[0]!;
    const index = castle.cellGrid[B * GRID_COLS + C]!;
    assert.equal(giveOrder(sim, 0, torn >= 0x22 ? { k: 'dismiss', slot: 0 } : { k: 'demolish', cell: index }), undefined);
    tickSim(sim);
    assert.equal(castle.cells[index]?.type, type);
    tickSim(sim);
    assert.equal(castle.cells[index], undefined);
    assert.equal(castle.weapons[0], undefined);
    assert.equal(castle.cellGrid[B * GRID_COLS + C], 0xff);
    assert.equal(castle.weaponGrid[B * GRID_COLS + C], 0xff);
    assert.equal(sim.actions.length, 0);
  }
});
