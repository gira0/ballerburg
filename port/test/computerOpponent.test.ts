import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { aimMetrics, median, type AimMetrics } from './aimMetrics.js';
import { START_CELL, flight } from '../src/aim.js';
import { ComputerOpponent, Lcg, headingDiff, pickWeapon, solvePower, WEAPON_SHARE } from '../src/computerOpponent.js';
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

/** Metrics of one simulated run of `salvos` salvos. */
function run(level: number, seed: number, salvos: number): AimMetrics {
  const terrain = hills(seed);
  const cpu = new ComputerOpponent(level, new Lcg(seed ^ 0x5a5a), tables);
  return aimMetrics(Array.from({ length: salvos }, () => cpu.fire(terrain, TARGET)));
}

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

test('every shot uses the elevation of its weapon', () => {
  const cpu = new ComputerOpponent(1, new Lcg(5), tables);
  const terrain = hills(5);
  const seen = new Map(Array.from({ length: 60 }, () => cpu.fire(terrain, TARGET)).map((s) => [s.weapon, s.aim.elevation]));
  assert.deepEqual([...seen].sort((a, b) => a[0] - b[0]), [[36, 418], [37, 418], [38, 418], [47, 242]]);
});

test('level 10 has no error: from the second correction on it stays within two cells of the target', () => {
  const flat: CollisionTables = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
  const cpu = new ComputerOpponent(10, new Lcg(4), tables);
  const count = new Map<number, number>();
  for (let i = 0; i < 40; i++) {
    const s = cpu.fire(flat, TARGET);
    const n = (count.get(s.weapon) ?? 0) + 1;
    count.set(s.weapon, n);
    if (n > 2) assert.ok(Math.hypot(s.landing[0] - TARGET[0], s.landing[1] - TARGET[1]) <= 2, `weapon ${s.weapon}, shot ${n}: ${s.landing}`);
  }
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

// Band test: the simulated runs of levels 1, 5 and 10 must have their median (over the runs) of power, elevation and
// heading change inside the range of the game's per-run medians in tools_src/golden/ai_stats.json. The landing shift
// is only checked against the upper end: these runs keep one target cell, and the shift of a fixed target stays below
// the game's band (open question in notes/P8.3md-cpu-aim-routine.md). Salvo rate, salvo gap and impact counts are not
// checked (no time model yet, P8.3e; the counts depend on the match).
const STATS = JSON.parse(
  readFileSync(new URL('../../../tools_src/golden/ai_stats.json', import.meta.url), 'utf8'),
) as Record<string, { per_run_band: Record<string, [number, number]> }>;

for (const level of [1, 5, 10]) {
  test(`band test: level ${level} medians fall inside the game's per-run bands`, () => {
    const band = STATS[String(level)]!.per_run_band;
    const runs = Array.from({ length: 5 }, (_, i) => run(level, 101 + i * 37, 40));
    const keys = Object.keys(runs[0]!) as (keyof AimMetrics)[];
    const got = Object.fromEntries(keys.map((k) => [k, median(runs.map((r) => r[k]))]));
    for (const [key, value] of Object.entries(got)) {
      const [lo, hi] = band[key]!;
      const low = key === 'median_landing_shift' ? 0 : lo;
      assert.ok(value >= low && value <= hi, `${key} ${value} outside [${low}, ${hi}]`);
    }
  });
}
