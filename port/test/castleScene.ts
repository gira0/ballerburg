// The made-up castles of tools_src/impact_vectors.py, rebuilt for the tests that replay its vectors and those of
// research_vectors.py.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { FLAG_COUNT, HEIGHT_COUNT, collide, type CollisionTables, type ShotRecord } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS } from '../src/removal.js';
import type { ShotTables, Vec3 } from '../src/shotPhysics.js';
import { applyImpact, strikeBuildings } from '../src/sim/impacts.js';
import { newMagic } from '../src/sim/magic.js';
import { addCell, addWeapon, newSim, type CastleSetup, type Sim } from '../src/sim/state.js';
import { windTable } from '../src/sim/wind.js';

export type Cells = [turn: number, durability: number][][];
type Triple = [number, number, number];
/** What the castles consist of: start column, row and type; type and grid corner of buildings and weapons. */
export interface Layout { castles: Triple[]; layout: Triple[]; weapons: Triple[] }
export interface Hits { terrain: number; cells: Cells; steps: [...number[], string][]; left: number[] }

export const GROUND = 40;
export const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

export function madeUpTerrain(seed: number): CollisionTables {
  const rng = new Lcg(seed);
  return {
    heights: Int16Array.from({ length: HEIGHT_COUNT }, () => rng.below(501) - 250),
    flags: Uint8Array.from({ length: FLAG_COUNT }, () => (rng.below(10) === 0 ? 0x80 : 0)),
  };
}

export function scene(golden: Layout, shots: ShotTables, terrain: number, cells: Cells, wind?: [number, number, number]): Sim {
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
export const standing = (golden: Layout, sim: Sim): number[] => sim.castles.flatMap((castle) => [
  ...golden.layout.map(([, b, c], i) => (castle.cellGrid[b * GRID_COLS + c] === i ? castle.cells[i]!.durability : -1)),
  golden.weapons.reduce((bits, [, b, c], i) => bits | (castle.weaponGrid[b * GRID_COLS + c] === i ? 1 << i : 0), 0),
]);

/** Random steps of a ball: hit point, flag and all damage must equal the original. `ready` prepares the castles. */
export function replayHits(
  golden: Layout, shots: ShotTables, { terrain, cells, steps, left }: Hits, ready: (sim: Sim) => void = () => {},
): void {
  const sim = scene(golden, shots, terrain, cells);
  ready(sim);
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
    assert.deepEqual([...point, flag], [hx, hy, hz, want], `step ${i}: ${step.join()}`);
    assert.equal(digest(standing(golden, sim)), sha, `damage in step ${i}: ${step.join()}`);
  }
  assert.deepEqual(standing(golden, sim), left);
}
