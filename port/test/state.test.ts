// Small state-only functions against the emulated original (P7.8b): tools_src/state_vectors.py wrote the golden file
// from made-up inputs, which this test builds again. No game files are needed.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { HUMAN, castleOf, changeTax, newGame } from '../src/play.js';
import { TREE_COUNT, plantTrees } from '../src/render/scenery.js';
import { WORLD_PER_UNIT } from '../src/render/terrainMesh.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { growthOf, sendGold } from '../src/sim/economy.js';
import { createSim } from '../src/sim/sim.js';
import { TYPE_PALACE, TYPE_TREASURY, addCell } from '../src/sim/state.js';
import { GameRand, prefixTable, scatter } from '../src/terrain.js';

/** [x, z, kind, record height, half width, half height, light corner] */
type SampleObject = [number, number, number, number, number, number, number];
interface Golden {
  tax: { up: number[]; down: number[]; growth: [windmill: number, tax: number, growth: number][] };
  sums: { seed: number; every: number; most: number; total: number; table: string }[];
  scatter: { name: string; grid: [number, number, number]; count: number; seed: number; heights: number; made: number;
    sha256: string; sample: SampleObject[] }[];
  gifts: { single: { from: number; to: number; gold: number; left: number }[] };
}

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));
const golden: Golden = JSON.parse(readFileSync(`${root}tools_src/golden/state.json`, 'utf8'));
const sha = (text: string): string => createHash('sha256').update(text).digest('hex');

const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = (): CollisionTables => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const WINDMILL = 0x19;

/** The bytes the tool made up (state_vectors.py fill). */
function fill(seed: number, size: number, every: number, most: number): Uint8Array {
  const rng = new GameRand(seed);
  return Uint8Array.from({ length: size }, () => {
    const hit = rng.next() % every === 0;
    const value = rng.next() % (most + 1);
    return hit ? value : 0;
  });
}

test('the tax buttons step like 0x486cf0 and 0x486d30', () => {
  const g = newGame(flat(), shots);
  const castle = castleOf(g, HUMAN);
  for (let tax = 0; tax <= 80; tax += 5) {
    for (const [by, after] of [[5, golden.tax.up[tax]!], [-5, golden.tax.down[tax]!]] as const) {
      castle.tax = tax;
      assert.deepEqual(changeTax(g, by), { result: { ok: true }, tax: after }, `${tax} ${by}`);
    }
  }
});

test('people growth of every tax byte equals 0x4180a0, with and without a windmill', () => {
  const castle = (): ReturnType<typeof castleOf> => castleOf(newGame(flat(), shots), HUMAN);
  const plain = castle(), mill = castle();
  addCell(mill, WINDMILL, 0, 20, 0);
  assert.equal(golden.tax.growth.length, 512);
  for (const [windmill, tax, growth] of golden.tax.growth) {
    const c = windmill ? mill : plain;
    c.tax = tax;
    assert.equal(growthOf(c), growth, `tax ${tax}, windmill ${windmill}`);
  }
});

test('running sums of a density grid equal 0x401360', () => {
  for (const g of golden.sums) {
    const { table, total } = prefixTable(fill(g.seed, 4096, g.every, g.most));
    assert.deepEqual([total, sha(Array.from(table).join(','))], [g.total, g.table], `seed ${g.seed}`);
  }
});

test('every ground object equals 0x4013f0 and 0x44d0c0', () => {
  const rng = new GameRand(golden.scatter[0]!.heights);
  const tables: CollisionTables = {
    heights: Int16Array.from({ length: HEIGHT_COUNT }, () => (rng.next() % 2001) - 1000),
    flags: new Uint8Array(FLAG_COUNT),
  };
  assert.equal(golden.scatter.length, 18);
  for (const g of golden.scatter) {
    const label = `${g.name}, seed ${g.seed}`;
    const [seed, every, most] = g.grid;
    const density = new Uint8Array(0x3000);
    for (let layer = 0; layer < 3; layer++) density.set(fill(seed + 100 * layer, 4096, every, most), layer * 0x1000);
    const { placements } = scatter(density, g.seed, g.count);
    assert.equal(placements.length, g.made, label);
    assert.equal(sha(placements.map((p) => `${p.x},${p.y},${p.layer}`).join(';')), g.sha256, label);
    if (g.count !== TREE_COUNT) continue;
    // Heights, sizes and the light corner go through the port's trees, which always scatter TREE_COUNT.
    const trees = plantTrees(density, tables, g.seed);
    g.sample.forEach(([x, z, kind, y, w, h, corner], i) => {
      const t = trees[97 * i]!;
      assert.deepEqual([Math.round(t.x * WORLD_PER_UNIT), Math.round(t.z * WORLD_PER_UNIT), t.picture, t.corner],
        [x, z, kind, corner + 0x1020], `${label}, object ${97 * i}`);
      for (const [mine, original] of [[t.y, y], [t.halfWidth, w], [t.halfHeight, h]] as const) {
        assert.ok(Math.abs(mine - original) < 1e-3, `${label}, object ${97 * i}: ${mine} is not ${original}`);
      }
    });
  }
});

test('a gift takes as much gold as 0x407400 and 0x40a040', () => {
  assert.equal(golden.gifts.single.length, 18);
  for (const g of golden.gifts.single) {
    const setup = (col: number) => ({
      start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8], [TYPE_TREASURY, 0, 20]] as [number, number, number][],
      level: 0, kind: 0, gold: 0, income: 0, tax: 30, people: 0, weaponCap: 8,
    });
    const sim = createSim([setup(-30), setup(30)], {
      terrain: flat(), shots, gravity: 34, rules: { action: false, buildingLimit: 150 },
    }, 1);
    sim.castles[0]!.wealth.gold = g.gold;
    assert.equal(sendGold(sim, 0, 1), undefined);
    assert.equal(sim.castles[0]!.wealth.gold, g.left, `gold ${g.gold}`);
  }
});
