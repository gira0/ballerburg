// Where the game puts its camera on each battle screen (P8.4i; notes/P8.4i-camera.md). Pure functions on castles and
// weapons; gameViews.ts decides which one counts. Results equal the original's (tools_src/camera_view_vectors.py).
import { castleGridToWorld, type CastleStart } from '../castles.js';
import { direction } from '../direction.js';
import { footprint } from '../removal.js';
import { BLOCK_TOP } from '../sim/tables.js';
import type { Ground } from './camera.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

type V3 = readonly [number, number, number];
const TURN = 2 * Math.PI, STEPS = 4096;

/** A camera in render units (y down). Yaw 0 looks along +z and grows towards -x, against OrbitCamera.yaw. Pitch looks down. */
export interface Pose { readonly at: V3; readonly pitch: number; readonly yaw: number }

/** A castle's place: SimCastle has it. */
export interface CastleSpot { readonly start: CastleStart; readonly ground: number }

const wrap = (a: number): number => (a < 0 ? a + TURN : a > TURN ? a - TURN : a);

/** A camera that stands `back`, `side` (to its right) and `up` (negative) away from a point. */
function beside([x, y, z]: V3, pitch: number, yaw: number, { back = 0, side = 0, up = 0 }): Pose {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return { at: [x + s * back + c * side, y + up, z - c * back + s * side], pitch, yaw: wrap(yaw) };
}

/** A camera at a distance that looks at a point. */
const around = (point: V3, pitch: number, yaw: number, distance: number): Pose =>
  beside(point, pitch, yaw, { back: distance * Math.cos(pitch), up: -distance * Math.sin(pitch) });

function gridPoint({ start, ground }: CastleSpot, b: number, c: number, above = 0): V3 {
  const [x, z] = castleGridToWorld(start, b, c);
  return [x / WORLD_PER_UNIT, (ground - above) / WORLD_PER_UNIT, z / WORLD_PER_UNIT];
}

/** Yaw of the look from one point (x, z) to another. The factor keeps the game's arc cosine in its range (0x43b134). */
export function yawTo([x, z]: readonly [number, number], [tx, tz]: readonly [number, number]): number {
  const dx = tx - x, dz = tz - z, way = Math.hypot(dx, dz);
  const a = way === 0 ? 0 : Math.acos((0.99999 * dz) / way);
  return dx > 0 ? TURN - a : a;
}

// ---- castle view (screen 2) and ghost mode (screen 16) ----

/** Pixels of a drag to radians and to distance (0x45e4e0), on a picture 768 pixels high. */
export const DRAG_HEIGHT = 768;
const DRAG_TURN = 0.004, DRAG_ZOOM = 0.5, AIM_DRAG = 0.003;
const FLATTEST = Math.PI / 16, STEEPEST = Math.PI / 2;
const NEAREST = 60;
/** Per second (0x40f542): pitch and yaw in radians, distance. */
const KEY_PITCH = 1, KEY_YAW = 2, KEY_ZOOM = 80;

/** What the player sets of the castle view. It stays when other screens come between. */
export class Orbit {
  pitch = 0.5;
  distance = 150;

  /** `farthest` comes from the table at 0x536410, per level and castle. */
  constructor(public yaw: number, private readonly farthest: number) {}

  turn(yaw: number, pitch: number): void {
    this.yaw = wrap(this.yaw + yaw);
    this.pitch = Math.min(STEEPEST, Math.max(FLATTEST, this.pitch + pitch));
  }

  move(by: number): void { this.distance = Math.min(this.farthest, Math.max(NEAREST, this.distance + by)); }

  /** The scene follows the pointer. `zoom` is the drag with both buttons. */
  drag(dx: number, dy: number, zoom = false): void {
    if (zoom) this.move(DRAG_ZOOM * dy);
    else this.turn(DRAG_TURN * dx, -DRAG_TURN * dy);
  }

  /** Camera keys held for a time. Signs: +1 raises the camera, turns it clockwise seen from above, takes it away. */
  keys(raise: number, turn: number, away: number, seconds: number): void {
    this.turn(turn * KEY_YAW * seconds, raise * KEY_PITCH * seconds);
    this.move(away * KEY_ZOOM * seconds);
  }
}

/** First yaw of the castle view, from the middle of the castle's buildings in world units (0x43638f); `ghost`: 0x498dd6. */
export function firstYaw([x, z]: readonly [number, number], ghost = false): number {
  return (direction(x, -z) * TURN) / STEPS + (ghost ? Math.PI / 2 : Math.PI);
}

/** Half the grid of 32 x 24 cells. */
const MIDDLE = [16, 12] as const;

export const castleView = (castle: CastleSpot, { pitch, yaw, distance }: Pick<Orbit, 'pitch' | 'yaw' | 'distance'>): Pose =>
  around(gridPoint(castle, ...MIDDLE), pitch, yaw, distance);

// ---- placing (screen 3) ----

/** Straight down on the castle, its grid upright in the picture. */
export const placingView = (castle: CastleSpot): Pose =>
  around(gridPoint(castle, ...MIDDLE), STEEPEST, TURN - (castle.start.type * Math.PI) / 2, 200);

// ---- weapon view (screen 4) ----

/** Place of the camera at each weapon from type 0x22 on: to its right, above (y down) and behind it (0x431b34). */
const BESIDE_WEAPON: readonly (V3 | undefined)[] = [
  [1.4, -1.35, 6.24], [1.4, -1.35, 6.24], [1.62, -1.9, 6.9], [1.53, -1.89, 6.98], [1.68, -2.05, 8.82],
  undefined, undefined, undefined, undefined, undefined, undefined, // 0x27..0x2a are no weapons; the ballistas follow below
  [1.09, -1.95, 8.5], [0.44, -1.23, 3.6], [0.73, -1.26, 3.69], [0.68, -2.02, 3.57],
  [1.34, -2.68, 8.47], [1.801, -2.87, 5.25], [0.77, -1.67, 3.9],
];
const FIRST_WEAPON = 0x22;
/** On the ballistas the camera sits behind the bolt and tilts with it (0x43a8b2). */
const BALLISTAS: readonly number[] = [0x2b, 0x2c];
const BOLT = { back: 3, up: -0.6, axle: -1.53 };
const elevationAngle = (step: number): number => (-(step + 5) * 11 * TURN) / STEPS;

export interface WeaponSpot {
  readonly type: number;
  readonly b: number;
  readonly c: number;
  /** Type of the wall, tower or gate it stands on. */
  readonly below: number | undefined;
}

/**
 * `heading` is where the weapon should point (1/4096 turns as barrel() gives it), `wantElevation` its wanted elevation
 * step, `elevation` the present one. Undefined for a type without a weapon view.
 */
export function weaponView(castle: CastleSpot, w: WeaponSpot, heading: number, wantElevation: number, elevation: number): Pose | undefined {
  const n = footprint(w.type);
  const top = n === 1 && w.below !== undefined ? BLOCK_TOP[w.below] ?? 0 : 0;
  const point = gridPoint(castle, w.b + n / 2, w.c + n / 2, top);
  const yaw = (-heading * TURN) / STEPS;
  if (BALLISTAS.includes(w.type)) {
    const a = elevationAngle(elevation), s = Math.sin(a), c = Math.cos(a);
    return beside(point, elevationAngle(wantElevation), yaw, { back: BOLT.back * c + BOLT.up * s, up: BOLT.up * c + BOLT.axle - BOLT.back * s });
  }
  const place = BESIDE_WEAPON[w.type - FIRST_WEAPON];
  return place && beside(point, 0, yaw, { side: place[0], up: place[1], back: place[2] });
}

const LOWEST_LOOK = -Math.PI / 4;

/** Looking around in the weapon view with the button held (0x45e7e0). The look goes back when the button comes up. */
export function lookAround(type: number, { at, pitch, yaw }: Pose, dx: number, dy: number): Pose {
  const highest = (footprint(type) === 1 ? 0.25 : 0.03) * Math.PI; // small weapons stand on walls
  const p = pitch > Math.PI ? pitch - TURN : pitch;
  return { at, pitch: Math.min(highest, Math.max(LOWEST_LOOK, p + AIM_DRAG * dy)), yaw: wrap(yaw - AIM_DRAG * dx) };
}

/** The place where a shot came down, seen from the weapon's side (0x43b153). Points in world units. */
export function impactView(weapon: readonly [number, number], [x, y, z]: V3): Pose {
  return around([x / WORLD_PER_UNIT, y / WORLD_PER_UNIT, z / WORLD_PER_UNIT], 0.35, yawTo(weapon, [x, z]), 170);
}

// ---- zeppelin (screen 6) and magic tower (screen 10) ----

/** Behind the zeppelin. `far` is the wide view for the bomb. `at` in render units, `heading` in 1/4096 turns from +x to +z. */
export function zeppelinView(at: V3, heading: number, far: boolean): Pose {
  const yaw = (((heading - 0x400) & 0xfff) * TURN) / STEPS;
  return far ? beside(at, 0.63, yaw, { back: 121, up: -45 }) : beside(at, 0.4, yaw, { back: 21, up: -11 });
}

export const TYPE_MAGIC_TOWER = 0x1b;

/** From the top of the magic tower at grid corner (b, c) to a rival, whose middle is a world point. */
export function towerView(castle: CastleSpot, b: number, c: number, rival: readonly [number, number]): Pose {
  const half = footprint(TYPE_MAGIC_TOWER) / 2, [x, y, z] = gridPoint(castle, b + half, c + half);
  return beside([x, y, z], 0, yawTo([x * WORLD_PER_UNIT, z * WORLD_PER_UNIT], rival), { back: -2, up: -16.5 });
}

// ---- from one place to the next ----

/** The least height above the ground, in world units (0x43994e). */
const LEAST_HEIGHT = 50;

/** Lifts a camera that would be in the ground (0x439906). */
export function aboveGround(pose: Pose, ground: Ground): Pose {
  const [x, y, z] = pose.at, floor = ground(x, z) - LEAST_HEIGHT / WORLD_PER_UNIT;
  return y > floor ? { ...pose, at: [x, floor, z] } : pose;
}

/** Way from one angle to another, the short way round. */
const between = (from: number, to: number): number => {
  const d = to - from;
  return d > Math.PI ? d - TURN : d < -Math.PI ? d + TURN : d;
};

/** Takes the camera to a new place in one second, fast at first (0x4395a0). */
export class Glide {
  shown: Pose | undefined;
  private from: Pose | undefined;
  private time = 0;

  /** The next `follow` starts to glide from the place shown now, or from `here`. */
  start(here = this.shown): void {
    this.from = here && { ...here, pitch: wrap(here.pitch), yaw: wrap(here.yaw) };
    this.time = 0;
  }

  stop(): void { this.from = undefined; }

  follow(goal: Pose, seconds: number): Pose {
    const to = { ...goal, pitch: wrap(goal.pitch), yaw: wrap(goal.yaw) };
    const { from } = this;
    this.shown = to;
    if (!from || this.time >= 1) {
      this.from = undefined;
      return to;
    }
    this.time = Math.min(1, this.time + seconds);
    const part = 1 - (1 - this.time) ** 6;
    const at = to.at.map((v, k) => from.at[k]! + part * (v - from.at[k]!)) as unknown as V3;
    this.shown = { at, pitch: from.pitch + part * between(from.pitch, to.pitch), yaw: from.yaw + part * between(from.yaw, to.yaw) };
    return this.shown;
  }
}
