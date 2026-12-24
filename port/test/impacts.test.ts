import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, collide, type CollisionTables, type ShotRecord } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables, type ShotTables, type Vec3 } from '../src/shotPhysics.js';
import { applyImpact, strikeBuildings } from '../src/sim/impacts.js';
import { newMagic } from '../src/sim/magic.js';
import { giveOrder } from '../src/sim/orders.js';
import { tickSim } from '../src/sim/sim.js';
import {
  WEAPON_STATE, addCell, addWeapon, isBall, newSim, type CastleSetup, type Sim,
} from '../src/sim/state.js';
import { windTable } from '../src/sim/wind.js';

// The original impact, fire and wind code run in an emulator (tools_src/impact_vectors.py) against the port.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Cells = [turn: number, durability: number][][];
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/impacts.json`, 'utf8')) as {
  castles: [number, number, number][]; layout: [number, number, number][]; weapons: [number, number, number][];
  wind: [seed: number, strength: number, change: number, x0: number, z0: number, x1: number, z1: number, sha: string][];
  hits: { terrain: number; cells: Cells; steps: [...number[], string][]; left: number[] }[];
  battles: {
    terrain: number; cells: Cells; wind: [number, number, number]; base: [number, number]; clock: number; shots: number[][];
    ticks: string[]; explosions: number; left: number[];
  }[];
};
const GROUND = 40;
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

function madeUpTerrain(seed: number): CollisionTables {
  const rng = new Lcg(seed);
  return {
    heights: Int16Array.from({ length: HEIGHT_COUNT }, () => rng.below(501) - 250),
    flags: Uint8Array.from({ length: FLAG_COUNT }, () => (rng.below(10) === 0 ? 0x80 : 0)),
  };
}

function scene(shots: ShotTables, terrain: number, cells: Cells, wind?: [number, number, number]): Sim {
  const setups = golden.castles.map(([col, row, type]): CastleSetup => ({
    start: { col, row, type }, pieces: [], level: 0, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 20,
  }));
  const castles = newSim(setups, {
    terrain: madeUpTerrain(terrain), shots, gravity: 34, rules: { action: false, buildingLimit: 200 },
    ...(wind && { wind: windTable(wind[0], { strength: wind[1], change: wind[2] }) }),
  }, 1, () => ({ power: 0, drift: 0 }));
  const sim = Object.assign(castles, { magic: newMagic(castles, setups) });
  for (const [owner, castle] of sim.castles.entries()) {
    Object.assign(castle, { ground: GROUND });
    for (const [i, [type, b, c]] of golden.layout.entries()) {
      const [turn, durability] = cells[owner]![i]!;
      castle.cells[addCell(castle, type, b, c, turn)]!.durability = durability;
    }
    for (const [type, b, c] of golden.weapons) addWeapon(castle, type, b, c, () => 0);
  }
  return sim;
}

/** Durability of every cell and the standing weapons, as impact_vectors.py lists them. */
const standing = (sim: Sim): number[] => sim.castles.flatMap((castle) => [
  ...golden.layout.map(([, b, c], i) => (castle.cellGrid[b * GRID_COLS + c] === i ? castle.cells[i]!.durability : -1)),
  golden.weapons.reduce((bits, [, b, c], i) => bits | (castle.weaponGrid[b * GRID_COLS + c] === i ? 1 << i : 0), 0),
]);

test('the wind table equals the original for every strength and change', () => {
  assert.equal(golden.wind.length, 54);
  for (const [seed, strength, change, x0, z0, x1, z1, sha] of golden.wind) {
    const table = windTable(seed, { strength, change });
    assert.equal(table.length, 256);
    assert.deepEqual([...table[0]!, ...table[255]!], [x0, z0, x1, z1], `strength ${strength}, change ${change}`);
    assert.equal(digest(table.flat()), sha, `strength ${strength}, change ${change}`);
  }
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = !existsSync(exe);

test('hits on ground, water and buildings do the damage of the original', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  for (const [n, { terrain, cells, steps, left }] of golden.hits.entries()) {
    const sim = scene(shots, terrain, cells);
    for (const [i, step] of steps.entries()) {
      const [type, x0, y0, z0, x1, y1, z1, attacker, research, owner, cell, hx, hy, hz, want, sha] = step as [...Array<number>, string] as unknown as number[];
      const rec: ShotRecord = { prev: [x0!, y0!, z0!], cur: [x1!, y1!, z1!], hit: [0, 0, 0], flag: 0 };
      sim.clock = 5000 + i;
      sim.attacker = sim.statuePlayer = attacker!;
      for (const castle of sim.castles) castle.research = research!;
      const flag = collide(rec, sim.inputs.terrain, 0, {
        onStep: (_, segment) => {
          if (segment) strikeBuildings(sim, rec, segment, { owner: owner!, cell: cell! });
          if (rec.flag !== 0) applyImpact(sim, rec.flag, rec.hit, type!, []);
        },
      });
      const point: Vec3 = flag === 0 || flag === 0x40000000 ? [0, 0, 0] : rec.hit;
      assert.deepEqual([...point, flag], [hx, hy, hz, want], `run ${n}, step ${i}: ${step.join()}`);
      assert.equal(digest(standing(sim)), sha, `damage in run ${n}, step ${i}: ${step.join()}`);
    }
    assert.deepEqual(standing(sim), left);
  }
});

test('battles with wind, blasts, explosions and fires go tick by tick as in the original', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  for (const [n, { terrain, cells, wind, base, clock, shots: orders, ticks, explosions, left }] of golden.battles.entries()) {
    const sim = scene(shots, terrain, cells, wind);
    sim.magic.weather.wind = base;
    sim.clock = clock;
    const todo = [...orders];
    for (const [i, sha] of ticks.entries()) {
      if (todo[0]?.[0] === i) {
        const [, owner, slot, heading, elevation, power] = todo.shift()! as [number, number, number, number, number, number];
        const castle = sim.castles[owner]!;
        Object.assign(castle.weapons[slot]!, {
          heading, wantHeading: heading, elevation, wantElevation: elevation, power, state: WEAPON_STATE.ready, countdown: 0,
        });
        castle.wealth.gold = 1000;
        // The emulator gives the order at the end of the tick before.
        sim.clock -= 1;
        assert.equal(giveOrder(sim, owner, { k: 'fire', slot }), undefined);
        sim.clock += 1;
      }
      tickSim(sim);
      // The emulator runs no round check.
      sim.over = false;
      for (const castle of sim.castles) castle.lost = false;
      const balls = sim.actions.filter((a) => isBall(a) && a.start <= clock + i).map((a) => isBall(a) && a.ball.pos);
      const state = [balls, sim.fires.map((f) => [f.kind, f.left, f.x, f.z]), standing(sim)];
      assert.equal(digest(state), sha, `battle ${n}, tick ${i}: ${JSON.stringify(state)}`);
    }
    assert.equal(todo.length, 0);
    assert.equal(sim.events.filter((e) => e.kind === 'explosion').length, explosions);
    assert.deepEqual(standing(sim), left);
  }
});
