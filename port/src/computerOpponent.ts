// Computer opponent for one CPU castle (P8.3m). Each salvo: plan a heading toward the target cell, choose the
// power that lands nearest the target with the flight model of aim.ts, add the level's aim noise, fire, and
// correct the plan from the landing (P4.7c: a quarter of the heading error, clamped to +-127).
// The per-level numbers are fitted to the bands in tools_src/golden/ai_stats.json (levels 1, 5, 10; others are
// interpolated). Not decoded and therefore NOT modelled: the game's weapon and target choice (P4.7, P4.20), the
// time between salvos (time unit unknown, P8.3e), and the way the game's aim noise is produced.
// No game bytes in this file.
import { START_CELL, clampAim, flight, headingToward, POWER_MAX, POWER_MIN, GRAVITY, type Aim, type Flight } from './aim.js';
import type { CollisionTables } from './collision.js';
import type { ShotTables } from './shotPhysics.js';

const TURN = 4096;
/** High arc used for the occasional lob. Only its chance per salvo is fitted. */
export const ELEVATION_LOB = 3500;

/** Weapon types of the statistics (ai_stats.json weapon_type_share, pooled over levels 1, 5, 10). */
export const WEAPON_SHARE: readonly [number, number][] = [[36, 0.40], [37, 0.06], [38, 0.31], [47, 0.23]];

/** Game-style LCG (same as FUN_00411ef0, P4.7): state = state * 0x343fd + 0x269ec3, rand = (state >> 16) & 0x7fff. */
export class Lcg {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  /** 0..32767, as rand(). */
  next(): number {
    this.s = (Math.imul(this.s, 0x343fd) + 0x269ec3) >>> 0;
    return (this.s >>> 16) & 0x7fff;
  }
  /** 0 <= x < 1. */
  unit(): number { return this.next() / 32768; }
  /** Integer in 0..n-1. */
  below(n: number): number { return this.next() % n; }
  /** Approximate normal with standard deviation sd (sum of four uniforms, rounded). */
  gauss(sd: number): number {
    return Math.round((this.unit() + this.unit() + this.unit() + this.unit() - 2) * sd * Math.sqrt(3));
  }
}

export interface LevelParams {
  /** Standard deviation of the aim noise, 1/4096 turns. Fitted, not decoded. */
  headingSd: number;
  /** Standard deviation of the power noise, power units. Fitted, not decoded. */
  powerSd: number;
  /** Chance per salvo of a lob (ELEVATION_LOB instead of the weapon's own elevation). */
  lobChance: number;
}

const ANCHORS: readonly { level: number; p: LevelParams }[] = [
  { level: 1, p: { headingSd: 36, powerSd: 3, lobChance: 0 } },
  { level: 5, p: { headingSd: 6, powerSd: 1.5, lobChance: 0.03 } },
  { level: 10, p: { headingSd: 4, powerSd: 0.8, lobChance: 0.08 } },
];

/** Parameters of a CPU level 1..10, linearly interpolated between the fitted levels 1, 5 and 10. */
export function levelParams(level: number): LevelParams {
  const l = Math.min(10, Math.max(1, Math.round(level)));
  const [a, b] = l <= 5 ? [ANCHORS[0]!, ANCHORS[1]!] : [ANCHORS[1]!, ANCHORS[2]!];
  const t = (l - a.level) / (b.level - a.level);
  const mix = (x: number, y: number): number => x + (y - x) * t;
  return {
    headingSd: mix(a.p.headingSd, b.p.headingSd),
    powerSd: mix(a.p.powerSd, b.p.powerSd),
    lobChance: mix(a.p.lobChance, b.p.lobChance),
  };
}

/** Signed difference of two headings, in -2048..2047. */
export function headingDiff(a: number, b: number): number {
  return ((((a - b) % TURN) + TURN + TURN / 2) % TURN) - TURN / 2;
}

/** Cell where a shot ends: the hit cell, or the last cell it passed. */
export function landingCell(f: Flight): [number, number] {
  return f.hit ?? f.cells[f.cells.length - 1]!;
}

/** Power (POWER_MIN..POWER_MAX) whose landing is nearest the target, with the given heading and elevation. */
export function solvePower(
  tables: ShotTables, terrain: CollisionTables, heading: number, elevation: number,
  target: readonly [number, number], from: readonly [number, number] = START_CELL, type?: number,
  gravity: number = GRAVITY,
): number {
  let left = false; // the last shot tried left the view
  const miss = (power: number): number => {
    const f = flight(tables, terrain, { heading, elevation, power }, gravity, from, type);
    left = f.end === 'left-view';
    const [c, r] = landingCell(f);
    return (c - target[0]) ** 2 + (r - target[1]) ** 2;
  };
  // coarse scan, then the cells next to the best coarse power
  let best = POWER_MIN;
  let bestMiss = Infinity;
  for (let p = POWER_MIN; p <= POWER_MAX; p += 3) {
    const m = miss(p);
    if (m < bestMiss) { bestMiss = m; best = p; }
    if (left) break; // more power only leaves the view earlier
  }
  for (let p = Math.max(POWER_MIN, best - 2); p <= Math.min(POWER_MAX, best + 2); p++) {
    const m = miss(p);
    if (m < bestMiss) { bestMiss = m; best = p; }
  }
  return best;
}

export interface Salvo {
  weapon: number;
  /** The aim that was fired (with the level's noise). */
  aim: Aim;
  flight: Flight;
  landing: [number, number];
}

/** One CPU castle. Keeps its planned heading between salvos, as the game's AI keeps its aim correction. */
export class ComputerOpponent {
  readonly params: LevelParams;
  private planned: number | undefined;

  constructor(
    readonly level: number,
    private readonly rng: Lcg,
    private readonly tables: ShotTables,
    private readonly from: readonly [number, number] = START_CELL,
    private readonly gravity: number = GRAVITY,
  ) {
    this.params = levelParams(level);
  }

  /** Plans, fires and corrects one salvo at `target` (a view cell). */
  fire(terrain: CollisionTables, target: readonly [number, number]): Salvo {
    const toTarget = headingToward(this.from, target) ?? 0;
    if (this.planned === undefined) this.planned = toTarget;
    const planned = this.planned;
    const lob = this.rng.unit() < this.params.lobChance;
    const weapon = pickWeapon(this.rng);
    const elevation = lob ? ELEVATION_LOB : this.tables.elevation(weapon);
    const power = solvePower(this.tables, terrain, planned, elevation, target, this.from, weapon, this.gravity);
    const aim = clampAim({
      heading: planned + this.rng.gauss(this.params.headingSd),
      elevation,
      power: power + this.rng.gauss(this.params.powerSd),
    });
    const f = flight(this.tables, terrain, aim, this.gravity, this.from, weapon);
    const landing = landingCell(f);
    // correction from the impact: a quarter of the heading error, clamped to +-127 (P4.7c)
    const seen = headingToward(this.from, landing);
    if (seen !== undefined) {
      const corr = Math.min(127, Math.max(-127, Math.trunc(headingDiff(toTarget, seen) / 4)));
      this.planned = (((planned + corr) % TURN) + TURN) % TURN;
    }
    return { weapon, aim, flight: f, landing };
  }
}

/** Weapon type drawn with the shares in WEAPON_SHARE. */
export function pickWeapon(rng: Lcg): number {
  const r = rng.unit();
  let acc = 0;
  for (const [type, share] of WEAPON_SHARE) {
    acc += share;
    if (r < acc) return type;
  }
  return WEAPON_SHARE[WEAPON_SHARE.length - 1]![0];
}
