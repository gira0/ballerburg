import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, collide, type CollisionTables, type ShotRecord } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { dueSteps } from '../src/cpuPlanner.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables, type ShotTables, type Vec3 } from '../src/shotPhysics.js';
import { applyImpact, strikeBuildings } from '../src/sim/impacts.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { TYPE_PALACE, addCell, addWeapon, cellCentre, newSim, type CastleSetup, type Sim } from '../src/sim/state.js';
import { newMagic } from '../src/sim/magic.js';

// The doubled blast on a computer's palace (0x404385): the original code run in an emulator
// (tools_src/alarm_blast_vectors.py) against the port, and the way from the alarm level to the damage in a match.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const read = (name: string): unknown => JSON.parse(readFileSync(`${root}tools_src/golden/${name}`, 'utf8'));
const world = read('impacts.json') as {
  castles: [number, number, number][]; layout: [number, number, number][]; weapons: [number, number, number][];
};
const golden = read('alarm_blast.json') as {
  scenes: {
    terrain: number; cells: [turn: number, durability: number][][];
    steps: {
      victim: number; shooter: number; clock: number; level: number; palace: number; research: number; sand: number; queen: number; type: number;
      prev: Vec3; cur: Vec3; gold: number[]; alarm: number; doubled: number; left: string; after: number[];
    }[];
  }[];
};
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const NOBODY = { owner: -1, cell: -1 };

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

test('blasts near a palace do the damage of the original at every alarm level', { skip: !existsSync(exe) }, () => {
  const shots = readShotTables(readFileSync(exe));
  let doubled = 0;
  for (const [n, s] of golden.scenes.entries()) {
    const sim = scene(shots, s);
    for (const [i, step] of s.steps.entries()) {
      const where = `scene ${n}, step ${i}`;
      for (const [owner, castle] of sim.castles.entries()) {
        const isVictim = owner === step.victim;
        Object.assign(castle, { level: isVictim ? step.level : 0, research: step.research });
        castle.cpu.alarm = isVictim ? step.alarm : 0;
        castle.wealth.gold = step.gold[owner]!;
        Object.assign(sim.magic.players[owner]!, { queen: step.queen, sand: isVictim ? step.sand : 0 });
      }
      sim.castles[step.victim]!.cells[0]!.durability = step.palace;
      sim.clock = step.clock; // a fallen Statue punishes the shooter by it
      sim.attacker = sim.statuePlayer = step.shooter;
      const rec: ShotRecord = { prev: step.prev, cur: step.cur, hit: [0, 0, 0], flag: 0 };
      collide(rec, sim.inputs.terrain, 0, {
        onStep: (_, segment) => {
          if (segment) strikeBuildings(sim, rec, segment, NOBODY);
          if (rec.flag !== 0) applyImpact(sim, rec.flag, rec.hit, step.type, [], step.shooter);
        },
      });
      assert.equal(digest(standing(sim)), step.left, `damage in ${where}`);
      assert.deepEqual(sim.castles.map((c) => c.wealth.gold), step.after, `gold in ${where}`);
      doubled += step.doubled;
    }
  }
  assert.ok(doubled >= 50, `only ${doubled} doubled blasts`);
});

test('in a match a poor computer castle with a damaged palace takes twice the blast, a person never', () => {
  const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
  const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
  const blastOn = (level: number, gold: number): { alarm: number; damage: number } => {
    const castle = (col: number, cpu: number): CastleSetup => ({
      start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8]], level: cpu, kind: 1, gold, income: 0, tax: 40, people: 30, weaponCap: 4,
    });
    const sim = createSim([castle(-20, 0), castle(12, level)], {
      terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 },
    }, 1);
    const target = sim.castles[1]!;
    const palace = target.cells[0]!;
    palace.durability = palace.durability >> 1;
    // The alarm is set with the plan of the castle, so one full period is enough.
    let planned = false;
    for (let t = 0; t < 200; t++) {
      tickSim(sim);
      planned ||= dueSteps(sim.clock, target.side, level || 1).plan;
    }
    assert.ok(planned);
    const before = palace.durability;
    const [x, z] = cellCentre(palace);
    applyImpact(sim, 0x10000000, [x + 600, target.ground, z], 0x17, []);
    return { alarm: target.cpu.alarm, damage: before - palace.durability };
  };
  const calm = blastOn(5, 3000), poor = blastOn(5, 100), person = blastOn(0, 100);
  assert.deepEqual([calm.alarm, poor.alarm, person.alarm], [1, 2, 0]);
  assert.ok(calm.damage > 0);
  assert.deepEqual([poor.damage, person.damage], [2 * calm.damage, calm.damage]);
});
