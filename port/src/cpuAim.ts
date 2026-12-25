// Aim routine of the computer opponent (P8.3md), ported from FUN_00422960 (power and heading), FUN_004256b0
// (correction after an impact), FUN_00412230 (range tables) and FUN_004a02d0 (direction of a vector).
// port/test/cpuAim.test.ts replays results of the original functions (tools_src/cpu_aim_vectors.py).
// The direct aim of the ballistas (types 0x2b and 0x2c) at a zeppelin, the branch at 0x422b45, is aimBallista (P8.3qd).
// Findings: notes/P8.3md-cpu-aim-routine.md; rockets (types 0x30 and 0x33) since P8.3p. No game bytes in this file.
import { FLAG_COUNT, FLAG_OUT_OF_WORLD, HEIGHT_COUNT, collide, type CollisionTables, type ShotRecord } from './collision.js';
import { direction } from './direction.js';
import { movePredicted, straightBall } from './sim/balls.js';
import { CALM, SINE, cdiv, s16, type ShotTables, type Vec3, type Wind } from './shotPhysics.js';

/** Distance of the range tables, in world units: power[type] is the power that carries a shot this far. */
export const RANGE_DISTANCE = 0xa000;
/** The same distance in the 256-unit steps of the aim routine. */
const RANGE_STEPS = 0xa0;
/** Headings are stored in half degrees, 0..719. */
export const HEADING_STEPS = 720;
export { direction };

/** Integer square root of the low 32 bits, as 0x401820 computes it: the squares of a long miss overflow in the game too. */
const isqrt = (n: number): number => Math.floor(Math.sqrt(n >>> 0));
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

// ---- range tables (0x412230) ----

export interface RangeEntry {
  /** Power that carries the type RANGE_DISTANCE far on flat ground (0x2399cfe[type]). */
  power: number;
  /** Turn of the shot by a side wind of 512, 1/4096 turns (0x238541c[type]). */
  drift: number;
}

const FLAT: CollisionTables = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const RANGE_START: Vec3 = [0, -10, -31200];

/** Landing of a shot on flat ground: the middle of the last step, as in 0x406e60. */
function flatLanding(tables: ShotTables, type: number, power: number, gravity: number, wind: Wind): { x: number; z: number; out: boolean } {
  const ball = straightBall(tables, { type, from: RANGE_START, heading: 0, elevation: tables.elevation(type), power });
  const rec: ShotRecord = { prev: ball.pos, cur: ball.pos, hit: [0, 0, 0], flag: 0 };
  for (;;) {
    const prev = movePredicted(tables, ball, wind, gravity);
    rec.prev = prev;
    rec.cur = ball.pos;
    const flag = collide(rec, FLAT, 1);
    if (flag === 0) continue;
    const out = (flag & FLAG_OUT_OF_WORLD) !== 0;
    return { x: cdiv(prev[0] + ball.pos[0], 2), z: cdiv(prev[2] + ball.pos[2], 2), out };
  }
}

/** Range table entry of one weapon type for the match's gravity: ten steps of the game's own secant search. */
export function rangeEntry(tables: ShotTables, type: number, gravity: number): RangeEntry {
  let power = 10, best = 10, bestMiss = 50000, lastPower = 6, lastRange = 7000;
  for (let i = 0; i < 10; i++) {
    const shot = flatLanding(tables, type, power, gravity, CALM);
    let range = shot.out ? 1 : shot.z - RANGE_START[2];
    const miss = Math.abs(RANGE_DISTANCE - range);
    if (miss < bestMiss) { best = power; bestMiss = miss; }
    if (range === 1) {
      range = lastRange;
      power = cdiv(lastPower + power, 2);
    } else if (range === lastRange || i === 0) {
      lastPower = power;
      power = s16(cdiv(power * 39000, range));
    } else {
      const change = cdiv((power - lastPower) * (RANGE_DISTANCE - range), range - lastRange);
      lastPower = power;
      power = s16(power + change);
    }
    lastRange = range;
    power = Math.min(127, power);
  }
  const blown = flatLanding(tables, type, best, gravity, [0x200, 0]);
  return { power: best, drift: s16(direction(blown.x >> 4, (blown.z - RANGE_START[2]) >> 4) - 0xc00) };
}

// ---- aim error ----

/**
 * Size e of the random error: (6 - n)^2 with n = level * 2 / 3, one less at night and one less in fog
 * (`dark` counts those two, 0..2). 36 at level 1, 9 at level 5, 0 at level 10.
 */
export function aimError(level: number, dark = 0): number {
  return (6 - (cdiv(level * 2, 3) - dark)) ** 2;
}

/** The three draws of one aim: factors in percent, 100 - e .. 100 + e - 1, and a turn of -e .. e - 1. */
export interface ErrorDraw { along: number; across: number; turn: number }

export function drawError(e: number, rand: () => number): ErrorDraw {
  if (e < 1) return { along: 100, across: 100, turn: 0 };
  const along = (rand() % (e * 2)) + 100 - e;
  const across = (rand() % (e * 2)) + 100 - e;
  return { along, across, turn: (rand() % (e * 2)) - e };
}

// ---- power and heading (0x422960) ----

/** Memory of one weapon between its shots (the weapon track at 0x237ff00). */
export interface AimTrack {
  /** Power and heading step of the last shot; power 0 before the first. */
  power: number;
  step: number;
  /** Target of the last shot (x, z). */
  target?: readonly [number, number];
  /** Correction from the last impact (track word +0x06), see impactCorrection. */
  turn: number;
  range: number;
  /** Wind at the last shot. */
  wind: Wind;
}

export const newTrack = (): AimTrack => ({ power: 0, step: 0, turn: 0, range: 0, wind: CALM });

export interface AimInput {
  /** Weapon and target position, x and z in world units. */
  from: readonly [number, number];
  target: readonly [number, number];
  /** Ground height of the target's castle minus that of the shooter's (y grows downwards). First shot only. */
  rise: number;
  range: RangeEntry;
  error: ErrorDraw;
  wind?: Wind;
  /** Fog hides the wind, also the one at the last shot (0x425164, 0x425204). */
  fog?: boolean;
  /** Side the castle faces, 0..3 quarter turns. */
  mode?: number;
  /** True when the target belongs to the castle that the last shot aimed at. */
  sameCastle: boolean;
}

export interface AimResult {
  /** 0..255. The game does not fire a shot of power 0. */
  power: number;
  /** Heading in half-degree steps, as stored in the track. */
  step: number;
}

/** Heading in 1/4096 turns of a stored heading step (0x42459e). */
export function stepHeading(headingStep: number, mode = 0): number {
  return (mode * 1024 - cdiv(headingStep * 91, 16)) & 0xfff;
}

/** Heading step whose stepHeading is nearest to a heading. */
export function headingStep(heading: number, mode = 0): number {
  return Math.round((((mode * 1024 - heading) & 0xfff) * 16) / 91) % HEADING_STEPS;
}

/** Push of the wind across (0x425160) and along (0x425200) a heading. */
function windPush(heading: number, [wx, wz]: Wind): { across: number; along: number } {
  const a = (0x1000 - heading) & 0xfff;
  const sin = SINE[a]!, cos = SINE[(a + 0x400) & 0xfff]!;
  const side = ((-wx * cos) >> 12) - ((wz * sin) >> 12);
  const tail = ((-wx * sin) >> 12) + ((wz * cos) >> 12);
  return { across: (side * side) >> 9, along: tail < 1 ? (tail * tail) >> 9 : -((tail * tail) >> 11) };
}

const percent = (v: number, p: number): number => cdiv(v * p, 100);
const toStep = (angle: number): number => cdiv((angle & 0xfff) * 16, 91) % HEADING_STEPS;

/** Shorter turn from angle b to angle a, a quarter of it, held inside -127..127. */
function quarterTurn(a: number, b: number): number {
  const p = a - 0xc00, q = b - 0xc00;
  const plain = p - q;
  const wrapped = (p + 0x1000) % 0x1000 - (q + 0x1000) % 0x1000;
  return clamp((Math.abs(plain) < Math.abs(wrapped) ? plain : wrapped) >> 2, -127, 127);
}

/** Power and heading of the next shot. Changes the correction in `track` when the target moved inside the castle. */
export function aimShot(track: AimTrack, a: AimInput): AimResult {
  const wind = a.fog ? CALM : a.wind ?? CALM;
  const mode = a.mode ?? 0;
  const { power: k, drift } = a.range;
  const last = track.target;
  if (last === undefined || track.power === 0 || !a.sameCastle) {
    // First shot: power from the distance, heading straight at the target.
    const dx = (a.target[0] - a.from[0]) >> 8, dz = (a.target[1] - a.from[1]) >> 8;
    const heading = direction(dx, dz) + 0x400 + a.error.turn;
    const push = windPush((heading + mode * 1024) & 0xfff, wind);
    const steps = percent(isqrt(dx * dx + dz * dz) + (-a.rise >> 8), a.error.along) + (percent(push.along, a.error.along) >> 3);
    const power = steps < 0 ? 0 : cdiv(k * steps, RANGE_STEPS) + ((k * steps) % RANGE_STEPS > 80 ? 1 : 0);
    const turned = heading - ((percent(push.across, a.error.across) * drift) >> 9);
    return { power: Math.min(255, power) & 0xff, step: toStep(mode * 1024 - turned) };
  }
  // Later shots: the last shot plus the correction.
  const moved = last[0] !== a.target[0] || last[1] !== a.target[1];
  let turn: number, steps: number;
  if (moved) {
    // Another cell of the same castle: the difference between both cells replaces the impact.
    const fx = a.from[0] >> 7, fz = a.from[1] >> 7;
    const tx = percent(a.target[0] >> 7, a.error.along) - fx, tz = percent(a.target[1] >> 7, a.error.across) - fz;
    const lx = (last[0] >> 7) - fx, lz = (last[1] >> 7) - fz;
    track.turn = quarterTurn(direction(tx >> 2, tz >> 2), direction(lx >> 2, lz >> 2));
    track.range = clamp(isqrt(tx * tx + tz * tz) - isqrt(lx * lx + lz * lz), -127, 127);
    turn = track.turn * -4;
    steps = track.range >> 1;
  } else {
    turn = track.turn * -4 + a.error.turn;
    steps = percent(track.range >> 1, a.error.along);
  }
  const heading = (turn + mode * 1024) & 0xfff;
  const now = windPush(heading, wind), then = windPush(heading, a.fog ? CALM : track.wind);
  steps += (percent(now.along, a.error.along) - then.along) >> 3;
  const across = percent(now.across, a.error.across) - then.across;
  const up = Math.abs((k * steps) % RANGE_STEPS) > (moved ? 80 : 60) ? Math.sign(steps) : 0;
  return {
    power: Math.min(255, track.power + cdiv(k * steps, RANGE_STEPS) + up) & 0xff,
    step: toStep(turn - ((across * drift) >> 9) + cdiv(track.step * 91, 16)),
  };
}

/** Power of every shot of a computer's ballista. */
const BALLISTA_POWER = 0x7f;

export interface BallistaInput {
  /** Middle of the ballista with the height of its muzzle, and the point to hit. */
  from: Vec3;
  target: Vec3;
  /** Turn of the shot by a side wind (RangeEntry). */
  drift: number;
  /** Lowest and highest elevation step of the type. */
  limits: readonly [number, number];
  error: ErrorDraw;
  wind?: Wind;
  mode: number;
}

/** A computer's ballista points straight at a zeppelin, without a look at gravity (0x422b45). */
export function aimBallista({ from, target, drift, limits, error, wind = CALM, mode }: BallistaInput): AimResult & { elevation: number } {
  const dx = (target[0] - from[0]) >> 4, dz = (target[2] - from[2]) >> 4, rise = target[1] - from[1];
  const heading = direction(dx, dz) + 0x400 + error.turn;
  const { across } = windPush((heading + mode * 0x400) & 0xfff, wind);
  const turned = heading - ((percent(across, error.across) * drift) >> 9);
  const up = rise > 0 ? 0 : cdiv(direction(isqrt(dx * dx + dz * dz), rise >> 4) + 0x21, 11);
  return { power: BALLISTA_POWER, step: toStep(mode * 0x400 - turned), elevation: clamp(up, ...limits) };
}

/** Remembers a fired shot in the track (0x4252c0). */
export function rememberShot(track: AimTrack, shot: AimResult, target?: readonly [number, number], wind: Wind = CALM): void {
  track.power = shot.power;
  track.step = shot.step;
  if (target !== undefined) track.target = [target[0], target[1]];
  track.wind = wind;
}

// ---- correction after the impact (0x4256b0) ----

/** Where a shot ended: the middle of its last step, or for a shot that left the world its last point inside. */
export interface Impact { point: Vec3; left: boolean }

/** Correction from an impact: a quarter of the heading error, and the range error in 128-unit steps plus a height term. */
export function impactCorrection(
  from: readonly [number, number], target: readonly [number, number], targetGround: number, impact: Impact,
): { turn: number; range: number } {
  const above = impact.point[1] - targetGround;
  const shift = impact.left ? 0 : 2;
  const fx = from[0] >> shift, fz = from[1] >> shift;
  const tx = (target[0] >> shift) - fx, tz = (target[1] >> shift) - fz;
  const hx = (impact.point[0] >> shift) - fx, hz = (impact.point[2] >> shift) - fz;
  const turn = quarterTurn(direction(tx >> 6, tz >> 6), direction(hx >> 6, hz >> 6));
  const miss = isqrt(tx * tx + tz * tz) - isqrt(hx * hx + hz * hz);
  let range: number;
  if (impact.left) {
    range = clamp((miss + (miss < 1 && above >= 1 ? -2 : 2) * above) >> 7, -128, 127);
  } else {
    range = miss >> 5;
    if (range < 1) range += above > 0 ? above >> 8 : 0;
    else if (above > -0x40) range += above >> 7;
    range = clamp(range, -127, 127);
  }
  return { turn, range };
}
