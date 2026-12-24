// Computer opponent for one CPU castle (P8.3m). Each salvo: aim with the game's own routine (cpuAim.ts, P8.3md), fire,
// and correct the weapon's memory from the impact. Every weapon type keeps its own memory, as the game's weapon track.
// Not decoded and therefore NOT modelled: the game's weapon and target choice (P4.7, P4.20), the time between salvos
// (time unit unknown, P8.3e). This opponent plays without wind, night and fog; the one of a match is in sim/sim.ts.
// No game bytes in this file.
import { START_CELL, cellToWorld, clampAim, flight, POWER_MAX, POWER_MIN, GRAVITY, type Aim, type Flight } from './aim.js';
import { surfaceAt, type CollisionTables } from './collision.js';
import {
  aimError, aimShot, drawError, impactCorrection, newTrack, rangeEntry, rememberShot, stepHeading, type AimTrack, type RangeEntry,
} from './cpuAim.js';
import type { ShotTables } from './shotPhysics.js';

const TURN = 4096;
/** Weapon types of the statistics (ai_stats.json weapon_type_share, pooled over levels 1, 5, 10). */
export const WEAPON_SHARE: readonly [number, number][] = [[36, 0.40], [37, 0.06], [38, 0.31], [47, 0.23]];

/** Game-style LCG (same as FUN_00411ef0, P4.7): state = state * 0x343fd + 0x269ec3, rand = (state >> 16) & 0x7fff. */
export class Lcg {
  private s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  /** The generator's 32 bits (0x53c3b8). */
  get word(): number { return this.s; }
  /** 0..32767, as rand(). */
  next(): number {
    this.s = (Math.imul(this.s, 0x343fd) + 0x269ec3) >>> 0;
    return (this.s >>> 16) & 0x7fff;
  }
  /** 0 <= x < 1. */
  unit(): number { return this.next() / 32768; }
  /** Integer in 0..n-1. */
  below(n: number): number { return this.next() % n; }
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
  /** The aim that was fired (with the level's error). */
  aim: Aim;
  flight: Flight;
  landing: [number, number];
}

/** One CPU castle. */
export class ComputerOpponent {
  private readonly tracks = new Map<number, AimTrack>();
  private readonly ranges = new Map<number, RangeEntry>();

  constructor(
    readonly level: number,
    private readonly rng: Lcg,
    private readonly tables: ShotTables,
    private readonly from: readonly [number, number] = START_CELL,
    private readonly gravity: number = GRAVITY,
  ) {}

  /** Aims, fires and corrects one salvo at `target` (a view cell). All targets count as cells of one enemy castle. */
  fire(terrain: CollisionTables, target: readonly [number, number]): Salvo {
    const weapon = pickWeapon(this.rng);
    const track = memo(this.tracks, weapon, newTrack);
    const range = memo(this.ranges, weapon, () => rangeEntry(this.tables, weapon, this.gravity));
    const from = cellToWorld(this.from[0], this.from[1]);
    const to = cellToWorld(target[0], target[1]);
    const ground = surfaceAt(terrain, to[0], to[1]);
    const shot = aimShot(track, {
      from,
      target: to,
      rise: ground - surfaceAt(terrain, from[0], from[1]),
      range,
      error: drawError(aimError(this.level), () => this.rng.next()),
      sameCastle: true,
    });
    // The game holds back a shot of power 0; the port fires it with the smallest power.
    const aim = clampAim({ heading: stepHeading(shot.step), elevation: this.tables.elevation(weapon), power: shot.power });
    const f = flight(this.tables, terrain, aim, this.gravity, this.from, weapon);
    rememberShot(track, { power: aim.power, step: shot.step }, to);
    Object.assign(track, impactCorrection(from, to, ground, { point: f.impact, left: f.end !== 'hit' }));
    return { weapon, aim, flight: f, landing: landingCell(f) };
  }
}

function memo<V>(map: Map<number, V>, key: number, make: () => V): V {
  let v = map.get(key);
  if (v === undefined) map.set(key, (v = make()));
  return v;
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
