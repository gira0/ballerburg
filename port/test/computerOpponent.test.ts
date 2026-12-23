import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { START_CELL, cellToWorld, flight } from '../src/aim.js';
import { ComputerOpponent, Lcg, headingDiff, levelParams, pickWeapon, solvePower, WEAPON_SHARE } from '../src/computerOpponent.js';
import { HEIGHT_COUNT, FLAG_COUNT, type CollisionTables } from '../src/collision.js';
import type { ShotTables } from '../src/shotPhysics.js';

// Shot tables per weapon type as measured in the running game: speed, drag and elevation from
// tools_src/golden/shots.json, muzzle heights from notes/P8.3mc-shot-inputs.md.
interface Measured { type: number; speed: number; drag_num: number; drag_den: number; elev: number; in_match: boolean }
const SHOTS = JSON.parse(
  readFileSync(new URL('../../../tools_src/golden/shots.json', import.meta.url), 'utf8'),
) as Measured[];
const measured = new Map(SHOTS.filter((s) => s.in_match).map((s) => [s.type, s]));
const MUZZLES: Record<number, number> = { 36: 330, 37: 281, 38: 600, 47: 60 };
const tables: ShotTables = {
  speed: (t) => measured.get(t)!.speed,
  drag: (t) => ({ num: measured.get(t)!.drag_num, den: measured.get(t)!.drag_den }),
  muzzle: (t) => MUZZLES[t]!,
  elevation: (t) => measured.get(t)!.elev,
};

/** Synthetic hilly terrain from a seed (no game bytes): random heights, smoothed three times. */
function hills(seed: number): CollisionTables {
  const rng = new Lcg(seed);
  let h = Array.from({ length: HEIGHT_COUNT }, () => -rng.below(400));
  for (let pass = 0; pass < 3; pass++) {
    const next = h.slice();
    for (let r = 1; r < 127; r++) {
      for (let c = 1; c < 127; c++) {
        let s = 0;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) s += h[(r + dr) * 128 + c + dc]!;
        next[r * 128 + c] = Math.round(s / 9);
      }
    }
    h = next;
  }
  return { heights: Int16Array.from(h), flags: new Uint8Array(FLAG_COUNT) };
}

/** Target cell of the simulated match: a cell on the far side of the view from the start. */
const TARGET: readonly [number, number] = [76, 70];

interface RunMetrics { power: number; elev: number; headingChange: number; landingShift: number }

/** One simulated run of `salvos` salvos; medians over the run. */
function run(level: number, seed: number, salvos: number): RunMetrics {
  const terrain = hills(seed);
  const cpu = new ComputerOpponent(level, new Lcg(seed ^ 0x5a5a), tables);
  const shots = [];
  for (let i = 0; i < salvos; i++) shots.push(cpu.fire(terrain, TARGET));
  const median = (xs: number[]): number => {
    const s = xs.slice().sort((a, b) => a - b);
    return s[Math.floor(s.length / 2)]!;
  };
  const headingChange: number[] = [];
  const landingShift: number[] = [];
  for (let i = 1; i < shots.length; i++) {
    headingChange.push(Math.abs(headingDiff(shots[i]!.aim.heading, shots[i - 1]!.aim.heading)));
    const [x0, z0] = cellToWorld(shots[i - 1]!.landing[0], shots[i - 1]!.landing[1]);
    const [x1, z1] = cellToWorld(shots[i]!.landing[0], shots[i]!.landing[1]);
    landingShift.push(Math.hypot(x1 - x0, z1 - z0));
  }
  return {
    power: median(shots.map((s) => s.aim.power)),
    elev: median(shots.map((s) => s.aim.elevation)),
    headingChange: median(headingChange),
    landingShift: median(landingShift),
  };
}

test('the level parameters interpolate between the fitted levels 1, 5 and 10', () => {
  assert.equal(levelParams(1).headingSd, 36);
  assert.equal(levelParams(5).headingSd, 6);
  assert.equal(levelParams(10).headingSd, 4);
  const l3 = levelParams(3).headingSd;
  assert.ok(l3 < 36 && l3 > 6);
  assert.equal(levelParams(0).headingSd, 36);
  assert.equal(levelParams(99).headingSd, 4);
});

test('headingDiff wraps to the shorter way round', () => {
  assert.equal(headingDiff(10, 4090), 16);
  assert.equal(headingDiff(4090, 10), -16);
  assert.equal(headingDiff(2048, 0), -2048);
});

test('the weapon shares add up to one and every draw is one of them', () => {
  const sum = WEAPON_SHARE.reduce((a, [, s]) => a + s, 0);
  assert.ok(Math.abs(sum - 1) < 1e-9);
  const rng = new Lcg(1);
  const types = new Set(WEAPON_SHARE.map(([t]) => t));
  for (let i = 0; i < 1000; i++) assert.ok(types.has(pickWeapon(rng)));
});

test('solvePower lands a flat-terrain shot nearer the target than a weak or a strong power', () => {
  const t = hills(7);
  const p = solvePower(tables, t, 1024, 418, [START_CELL[0] + 30, START_CELL[1]], START_CELL, 36);
  const dist = (power: number): number => {
    const f = flight(tables, t, { heading: 1024, elevation: 418, power }, undefined, START_CELL, 36);
    const last = f.hit ?? f.cells[f.cells.length - 1]!;
    return Math.abs(last[0] - (START_CELL[0] + 30)) + Math.abs(last[1] - START_CELL[1]);
  };
  assert.ok(dist(p) <= dist(1) && dist(p) <= dist(60));
});

test('a far target needs more power than the old limit of 60, and more gravity needs more power', () => {
  const t: CollisionTables = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
  const from: readonly [number, number] = [36, 64], to: readonly [number, number] = [90, 64];
  const low = solvePower(tables, t, 1024, 242, to, from, 47, 33);
  const high = solvePower(tables, t, 1024, 242, to, from, 47, 40);
  assert.ok(low > 60 && high > low, `gravity 33: ${low}, gravity 40: ${high}`);
});

test('every shot without a lob uses the elevation of its weapon', () => {
  const cpu = new ComputerOpponent(1, new Lcg(5), tables);
  const terrain = hills(5);
  const seen = new Map(Array.from({ length: 60 }, () => cpu.fire(terrain, TARGET)).map((s) => [s.weapon, s.aim.elevation]));
  assert.deepEqual([...seen].sort((a, b) => a[0] - b[0]), [[36, 418], [37, 418], [38, 418], [47, 242]]);
});

test('the opponent is deterministic for a seed', () => {
  const a = run(5, 11, 12);
  const b = run(5, 11, 12);
  assert.deepEqual(a, b);
});

test('the opponent corrects its plan: the landings come nearer the target on average', () => {
  const terrain = hills(3);
  const cpu = new ComputerOpponent(10, new Lcg(9), tables);
  const dist = (c: [number, number]): number => Math.hypot(c[0] - TARGET[0], c[1] - TARGET[1]);
  const shots = Array.from({ length: 30 }, () => cpu.fire(terrain, TARGET));
  const first = shots.slice(0, 10).reduce((s, x) => s + dist(x.landing), 0) / 10;
  const last = shots.slice(-10).reduce((s, x) => s + dist(x.landing), 0) / 10;
  assert.ok(last <= first + 1, `first ${first.toFixed(1)} last ${last.toFixed(1)}`);
});

// Band test: the simulated runs of levels 1, 5 and 10 must have their median (over the runs) of each metric
// inside the range of the game's per-run medians in tools_src/golden/ai_stats.json. Salvo rate and salvo gap
// are not checked (no time model yet, P8.3e). Impact counts are not checked (they depend on the match).
const STATS = JSON.parse(
  readFileSync(new URL('../../../tools_src/golden/ai_stats.json', import.meta.url), 'utf8'),
) as Record<string, { per_run_band: Record<string, [number, number]> }>;

for (const level of [1, 5, 10]) {
  test(`band test: level ${level} medians fall inside the game's per-run bands`, () => {
    const band = STATS[String(level)]!.per_run_band;
    const runs = Array.from({ length: 5 }, (_, i) => run(level, 101 + i * 37, 40));
    const med = (xs: number[]): number => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;
    const got = {
      median_power: med(runs.map((r) => r.power)),
      median_elev: med(runs.map((r) => r.elev)),
      median_heading_change: med(runs.map((r) => r.headingChange)),
      median_landing_shift: med(runs.map((r) => r.landingShift)),
    };
    for (const [key, value] of Object.entries(got)) {
      const [lo, hi] = band[key]!;
      assert.ok(value >= lo && value <= hi, `${key} ${value} outside [${lo}, ${hi}]`);
    }
  });
}
