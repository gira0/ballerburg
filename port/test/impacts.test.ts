import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { readShotTables } from '../src/shotPhysics.js';
import { giveOrder } from '../src/sim/orders.js';
import { tickSim } from '../src/sim/sim.js';
import { WEAPON_STATE, isBall } from '../src/sim/state.js';
import { windTable } from '../src/sim/wind.js';
import { digest, replayHits, scene, standing, type Cells, type Hits, type Layout } from './castleScene.js';

// The original impact, fire and wind code run in an emulator (tools_src/impact_vectors.py) against the port.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/impacts.json`, 'utf8')) as Layout & {
  wind: [seed: number, strength: number, change: number, x0: number, z0: number, x1: number, z1: number, sha: string][];
  hits: Hits[];
  battles: {
    terrain: number; cells: Cells; wind: [number, number, number]; base: [number, number]; clock: number; shots: number[][];
    ticks: string[]; explosions: number; left: number[];
  }[];
};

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
  for (const hits of golden.hits) replayHits(golden, shots, hits);
});

test('battles with wind, blasts, explosions and fires go tick by tick as in the original', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  for (const [n, { terrain, cells, wind, base, clock, shots: orders, ticks, explosions, left }] of golden.battles.entries()) {
    const sim = scene(golden, shots, terrain, cells, wind);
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
      const state = [balls, sim.fires.map((f) => [f.kind, f.left, f.x, f.z]), standing(golden, sim)];
      assert.equal(digest(state), sha, `battle ${n}, tick ${i}: ${JSON.stringify(state)}`);
    }
    assert.equal(todo.length, 0);
    assert.equal(sim.events.filter((e) => e.kind === 'explosion').length, explosions);
    assert.deepEqual(standing(golden, sim), left);
  }
});
