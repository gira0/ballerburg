import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables, type ShotTables, type Vec3 } from '../src/shotPhysics.js';
import { applyImpact } from '../src/sim/impacts.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { addCell, addWeapon, cellCentre, enqueue, newSim, type CastleSetup, type Sim } from '../src/sim/state.js';
import { newMagic } from '../src/sim/magic.js';

// Magischer Sand on explosions (0x4043ba): the original code run in an emulator (tools_src/sand_vectors.py) against the
// port, and who is paid for a powder mill that explodes in a match.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const read = (name: string): unknown => JSON.parse(readFileSync(`${root}tools_src/golden/${name}`, 'utf8'));
const world = read('impacts.json') as {
  castles: [number, number, number][]; layout: [number, number, number][]; weapons: [number, number, number][];
};
const golden = read('sand_explosions.json') as {
  scenes: {
    terrain: number; cells: [turn: number, durability: number][][];
    steps: {
      who: number; sand: number[]; queen: number[]; gold: number[]; clock: number; type: number; at: Vec3;
      after: number[]; worth: number; left: string;
    }[];
  }[];
};
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

function madeUpTerrain(seed: number): CollisionTables {
  const rng = new Lcg(seed);
  return {
    heights: Int16Array.from({ length: HEIGHT_COUNT }, () => rng.below(501) - 250),
    flags: Uint8Array.from({ length: FLAG_COUNT }, () => (rng.below(10) === 0 ? 0x80 : 0)),
  };
}

function scene(shots: ShotTables, { terrain, cells }: (typeof golden.scenes)[number]): Sim {
  const setups = world.castles.map(([col, row, type]): CastleSetup => ({
    start: { col, row, type }, pieces: [], level: 0, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 20,
  }));
  const base = newSim(setups, {
    terrain: madeUpTerrain(terrain), shots, gravity: 34, rules: { action: false, buildingLimit: 200 },
  }, 1, () => ({ power: 0, drift: 0 }));
  const sim = Object.assign(base, { magic: newMagic(base, setups) });
  for (const [owner, castle] of sim.castles.entries()) {
    Object.assign(castle, { ground: 40 });
    for (const [i, [type, b, c]] of world.layout.entries()) {
      const [turn, durability] = cells[owner]![i]!;
      castle.cells[addCell(castle, type, b, c, turn)]!.durability = durability;
    }
    for (const [type, b, c] of world.weapons) addWeapon(castle, type, b, c, () => 0);
  }
  return sim;
}

const standing = (sim: Sim): number[] => sim.castles.flatMap((castle) => [
  ...world.layout.map(([, b, c], i) => (castle.cellGrid[b * GRID_COLS + c] === i ? castle.cells[i]!.durability : -1)),
  world.weapons.reduce((bits, [, b, c], i) => bits | (castle.weaponGrid[b * GRID_COLS + c] === i ? 1 << i : 0), 0),
]);

const exe = `${root}extracted/exe/Ballerburg.exe`;

test('explosions pay the gold of the Magischer Sand as the original does', { skip: !existsSync(exe) }, () => {
  const shots = readShotTables(readFileSync(exe));
  let paid = 0;
  for (const [n, s] of golden.scenes.entries()) {
    const sim = scene(shots, s);
    for (const [i, step] of s.steps.entries()) {
      const where = `scene ${n}, step ${i}`;
      for (const [owner, castle] of sim.castles.entries()) {
        castle.wealth.gold = step.gold[owner]!;
        Object.assign(sim.magic.players[owner]!, { queen: step.queen[owner]!, sand: step.sand[owner]! });
        sim.tally.castles[owner]!.damage = 0;
      }
      sim.clock = step.clock;
      sim.attacker = sim.statuePlayer = step.who;
      applyImpact(sim, 0x10000000, step.at, step.type, []);
      assert.equal(digest(standing(sim)), step.left, `damage in ${where}`);
      assert.deepEqual(sim.castles.map((c) => c.wealth.gold), step.after, `gold in ${where}`);
      assert.equal(sim.tally.castles[step.who]!.damage & 0xffff, step.worth, `statistics in ${where}`);
      if (step.after[step.who]! > step.gold[step.who]!) paid += 1;
    }
  }
  assert.ok(paid >= 50, `only ${paid} paid explosions`);
});

test('a powder mill that explodes in a match pays the side of whoever acted last', () => {
  const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
  const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
  const castle = (col: number, pieces: CastleSetup['pieces']): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces, level: 0, kind: 1, gold: 100, income: 0, tax: 0, people: 30, weaponCap: 4,
  });
  const sim = createSim([castle(-20, [[0x1d, 12, 8]]), castle(12, [[0x1d, 12, 8], [0x1b, 2, 2]])], {
    terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 },
  }, 1);
  Object.assign(sim.magic.players[0]!, { queen: 1 });
  Object.assign(sim.magic.players[1]!, { sand: 1 });
  const target = sim.castles[1]!;
  const [x, z] = cellCentre(target.cells[1]!);
  sim.attacker = 0;
  // The record of an exploding powder mill (sim.ts, queueExplosion): no shooter of its own.
  enqueue(sim, { state: 7, owner: 0, key: 0x14, index: 0xff, type: 0x14, start: sim.clock + 1, end: sim.clock + 1,
    at: [x, target.ground, z], flag: 0x10000000 | (1 << 16) });
  const before = sim.castles[0]!.wealth.gold;
  tickSim(sim);
  tickSim(sim);
  assert.ok(sim.tally.castles[0]!.damage > 0);
  assert.ok(sim.castles[0]!.wealth.gold > before);
});
