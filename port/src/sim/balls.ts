// Launch and flight of the balls of one shot (P8.3p): 0x407a80 (balls, spread, start values), 0x4a0090 (one tick of
// flight, with the thrust and spiral of the rockets) and 0x40a450 (the balls a rocket sheds at its highest point).
// Checked against the original functions in an emulator (tools_src/match_queue_vectors.py).

import type { Lcg } from '../computerOpponent.js';
import { direction } from '../direction.js';
import { SINE, cdiv, launch, s16, step, type ShotTables, type Vec3, type Wind } from '../shotPhysics.js';
import {
  BALLS, BALL_DELAY, FIRST_WEAPON, SPREAD, TYPE_ORGAN, TYPE_ROCKET, TYPE_ROCKET_BALL, TYPE_ROCKET_SPLIT, of,
} from './tables.js';

const sin = (a: number): number => SINE[a & 0xfff]!;
const cos = (a: number): number => SINE[(a + 0x400) & 0xfff]!;

/** Extra state of a rocket: thrust ticks left (-1 when it has ended), heading and elevation. */
export interface Thrust { left: number; heading: number; elevation: number }

export interface Ball {
  /** Weapon id of the hit record: the weapon's type, or TYPE_ROCKET_BALL. */
  type: number;
  pos: Vec3;
  vel: Vec3;
  drag: { num: number; den: number };
  thrust?: Thrust;
}

export interface Launch {
  type: number;
  from: Vec3;
  /** 1/4096 turns. */
  heading: number;
  elevation: number;
  power: number;
}

/** Research bit Zielgenauigkeit of 0x237f42c: halves the spread (0x407dd6). */
export const RESEARCH_ACCURACY = 4;
const ROCKET_DRAG = 55;
const THRUST = 45;

function newBall(tables: ShotTables, l: Launch, heading: number, elevation: number): Ball {
  const { type, from, power } = l;
  const rocket = type === TYPE_ROCKET || type === TYPE_ROCKET_SPLIT;
  const drag = tables.drag(type);
  return {
    type,
    pos: from,
    vel: launch(rocket ? tables.speed(type) : tables.speed(type) * power, elevation, heading),
    drag: rocket ? { num: drag.num, den: 2 * power + ROCKET_DRAG } : { num: drag.num, den: drag.den },
    ...(rocket && { thrust: { left: power, heading, elevation } }),
  };
}

/** The shot without any random turn: what the game's own aim routines fly (0x406e60). */
export function straightBall(tables: ShotTables, l: Launch): Ball {
  return newBall(tables, l, l.heading, l.elevation);
}

/**
 * All balls of a shot with the ticks each waits after the launch. Draws four numbers per ball. `weapon` is the type of the
 * weapon by now: a research that ends between order and launch makes it another one. The balls are still those of `l.type`,
 * but number, spread, wait and flight go by the new type.
 */
export function launchBalls(
  tables: ShotTables, l: Launch, research: number, rng: Lcg, weapon = l.type,
): { wait: number; ball: Ball }[] {
  const base = of(SPREAD, weapon);
  const spread = (research & RESEARCH_ACCURACY) !== 0 ? base >> 1 : base;
  // Elevations of 22 and 38 steps scatter more than the others (0x407e0c, 0x407e24).
  const lift = l.elevation === 0xf2 ? 5 : l.elevation === 0x1a2 ? 15 : 4;
  const count = of(BALLS, weapon);
  return Array.from({ length: count }, (_, i) => {
    const draw = (): number => rng.below(spread + 1);
    const heading = (draw() + draw() + l.heading - spread) & 0xfff;
    const up = (draw() - spread) * lift + draw();
    const elevation = (cdiv(up, 4) + l.elevation) & 0xfff;
    const wait = of(BALL_DELAY, weapon) + 1 + (weapon === TYPE_ORGAN ? (count - 1 - i) * 9 : 0);
    return { wait, ball: { ...newBall(tables, { ...l, type: weapon }, heading, elevation), type: l.type } };
  });
}

function thrust(ball: Ball, t: Thrust): void {
  let [vx, vy, vz] = ball.vel;
  if (t.left < 1) {
    if (t.left === 0) {
      ball.vel = [vx >> 1, vy >> 1, vz >> 1];
      t.left = -1;
    }
    return;
  }
  const flat = (cos(t.elevation) * THRUST) >> 12;
  vx = s16(vx + ((sin(t.heading) * flat) >> 12));
  vy = s16(vy + ((sin(t.elevation) * -THRUST) >> 12));
  vz = s16(vz + ((cos(t.heading) * flat) >> 12));
  t.heading = (direction(vx, vz) + 0x400) & 0xfff;
  t.elevation = direction((cos(-t.heading) * vz - sin(-t.heading) * vx) >> 12, vy);
  t.left -= 1;
  ball.drag.den -= 2;
  ball.vel = [vx, vy, vz];
}

/** One tick of flight. Returns the position before it. */
export function moveBall(ball: Ball, wind: Wind, gravity: number): Vec3 {
  const before = ball.pos;
  // step() moves with the new velocity at once; a rocket changes it again before it moves.
  ({ pos: ball.pos, vel: ball.vel } = step(before, ball.vel, ball.drag, wind, gravity));
  if (ball.thrust) {
    thrust(ball, ball.thrust);
    const [vx, vy, vz] = ball.vel;
    ball.pos = [s16(before[0] + vx), s16(before[1] + vy), s16(before[2] + vz)];
  }
  return before;
}

/**
 * One tick of the flight that the aim routines predict (0x406e60). A rocket whose thrust has ended goes on as one shed
 * ball with twice its speed there.
 */
export function movePredicted(tables: ShotTables, ball: Ball, wind: Wind, gravity: number): Vec3 {
  const before = moveBall(ball, wind, gravity);
  if (ball.thrust?.left === -1) {
    const [vx, vy, vz] = ball.vel;
    ball.vel = [s16(vx * 2), s16(vy * 2), s16(vz * 2)];
    ball.type = TYPE_ROCKET_BALL;
    ball.drag = { ...tables.drag(TYPE_ROCKET_BALL) };
    delete ball.thrust;
  }
  return before;
}

/** Side offsets (x, z) of the balls a rocket sheds, in the game's order (seeded at 0x40a5c2 and 0x40a6ed). */
const SHED: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  [TYPE_ROCKET]: [[-7, 3]],
  [TYPE_ROCKET_SPLIT]: [[-7, 3], [3, 3], [3, -7], [-7, -7]],
};

/**
 * The balls that a rocket sheds on the tick its thrust ends, or none. The game seeds its random numbers with the
 * rocket's height for them, so the caller passes a function that seeds the generator of the match.
 */
export function shedBalls(tables: ShotTables, ball: Ball, seeded: (seed: number) => Lcg): Ball[] {
  if (ball.thrust?.left !== -1) return [];
  const rng = seeded(ball.pos[1]);
  const type = TYPE_ROCKET_BALL;
  const [vx, vy, vz] = ball.vel;
  const word = (v: number): number => s16((rng.next() & 7) + v * 2);
  return SHED[ball.type]!.map(([dx, dz]) => {
    const x = word(vx + dx), y = word(vy - 2), z = word(vz + dz);
    return { type, pos: ball.pos, vel: [x, y, z] as Vec3, drag: { ...tables.drag(type) } };
  });
}

/** Hit type of a ball, the index into the damage tables (damage.ts). */
export const hitType = (ball: Ball): number => ball.type - FIRST_WEAPON;
