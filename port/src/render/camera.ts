// Camera of the 3D view (P8.4f): circles a point on the ground, or stands where one of the game's views puts it (P8.4i).
// Render units, y down; free of the DOM.
import type { Pose } from './gameCamera.js';
import { HALF } from './terrainMesh.js';

export type V3 = readonly [number, number, number];
/** Ground height (y, down) at x, z. */
export type Ground = (x: number, z: number) => number;

/** The game's lens: half the picture is this wide and high at distance 1 (zoom factor 640 on 640 x 480, 0x51a824). */
const HALF_WIDTH = 0.5, HALF_HEIGHT = 0.375;
/** A picture higher than wide shows more above and below than the game, up to this much. */
const MOST_HEIGHT = 0.75;
const NEAR = 2, FAR = 14000;
const MIN_PITCH = 0.03, MAX_PITCH = 1.5;
const MIN_DISTANCE = 25, MAX_DISTANCE = 2600;
/** The eye stays this far above the ground. */
const CLEARANCE = 6;
/** Leaving a view that looks at the horizon: how far ahead the camera then circles, and how steep it looks at least. */
const AHEAD = 220, LEAST_DROP = Math.PI / 16;

const clamp = (v: number, low: number, high: number): number => Math.min(high, Math.max(low, v));

export class OrbitCamera {
  x = 0;
  z = 0;
  /** 0 looks along +z. */
  yaw = 0;
  /** Angle below the horizon. */
  pitch = 0.45;
  distance = 1500;
  /** Moves the eye and the point looked at together, for one picture (camera shake). */
  shift: V3 = [0, 0, 0];

  private near = NEAR;
  private shown: Pose | undefined;

  constructor(private readonly ground: Ground) {}

  /** The game's view the camera is in, undefined while it circles freely. */
  get pose(): Pose | undefined { return this.shown; }

  /** Stands where a view of the game puts it, until it is moved. `yaw` and `pitch` follow. */
  show(pose: Pose, near = NEAR): void {
    this.shown = pose;
    this.near = near;
    this.yaw = -pose.yaw % (2 * Math.PI);
    this.pitch = pose.pitch > Math.PI ? pose.pitch - 2 * Math.PI : pose.pitch;
  }

  /** From a view of the game to free circling, around the point in the middle of the picture. */
  release(): void {
    const { shown } = this;
    if (!shown) return;
    const f = this.forward(), [x, y, z] = shown.at;
    let way = f[1] > 0.05 ? 0 : MAX_DISTANCE;
    while (way < MAX_DISTANCE && y + way * f[1] < this.ground(x + way * f[0], z + way * f[2])) way += 2;
    if (way >= MAX_DISTANCE) way = AHEAD;
    this.lookAt(x + way * f[0], z + way * f[2], way);
  }

  /** Where the camera is now, as a view to glide away from. */
  current(): Pose {
    if (this.shown) return this.shown;
    const at = this.eye();
    return { at, pitch: Math.asin(this.frame(at).forward[1]), yaw: -this.yaw };
  }

  /** Circles this point from now on. */
  lookAt(x: number, z: number, distance = this.shown ? AHEAD : this.distance): void {
    if (this.shown) {
      this.shown = undefined;
      this.near = NEAR;
      this.pitch = clamp(this.pitch, LEAST_DROP, MAX_PITCH);
    }
    this.x = clamp(x, -HALF, HALF);
    this.z = clamp(z, -HALF, HALF);
    this.distance = clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
  }

  turn(yaw: number, pitch: number): void {
    this.release();
    this.yaw = (this.yaw + yaw) % (2 * Math.PI);
    this.pitch = clamp(this.pitch + pitch, MIN_PITCH, MAX_PITCH);
  }

  /** Factor below 1 goes nearer. */
  zoom(factor: number): void {
    this.release();
    this.lookAt(this.x, this.z, this.distance * factor);
  }

  /** Moves the point looked at, as a share of the visible height: right and forward along the ground. */
  pan(right: number, forward: number): void {
    this.release();
    const step = 2 * HALF_HEIGHT * this.distance;
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    this.lookAt(this.x + step * (right * c + forward * s), this.z + step * (forward * c - right * s));
  }

  private forward(): V3 {
    const c = Math.cos(this.pitch);
    return [c * Math.sin(this.yaw), Math.sin(this.pitch), c * Math.cos(this.yaw)];
  }

  eye(): V3 {
    const [sx, sy, sz] = this.shift;
    if (this.shown) {
      const [x, y, z] = this.shown.at;
      return [x + sx, y + sy, z + sz];
    }
    const f = this.forward();
    const x = this.x + sx - f[0] * this.distance, z = this.z + sz - f[2] * this.distance;
    const y = this.ground(this.x, this.z) + sy - f[1] * this.distance;
    // Off the map there is no ground, only the backdrop.
    const inside = Math.abs(x) <= HALF && Math.abs(z) <= HALF;
    return [x, inside ? Math.min(y, this.ground(x, z) - CLEARANCE) : y, z];
  }

  /** Directions of the picture's right and lower edge in the world, for the eye's real direction of view. */
  private frame(eye: V3): { forward: V3; right: V3; down: V3 } {
    if (this.shown) return this.axesOf(this.forward());
    const [sx, sy, sz] = this.shift;
    const d: V3 = [this.x + sx - eye[0], this.ground(this.x, this.z) + sy - eye[1], this.z + sz - eye[2]];
    const n = Math.hypot(...d);
    return this.axesOf([d[0] / n, d[1] / n, d[2] / n]);
  }

  private axesOf(f: V3): { forward: V3; right: V3; down: V3 } {
    const right: V3 = [Math.cos(this.yaw), 0, -Math.sin(this.yaw)];
    const down: V3 = [f[1] * right[2] - f[2] * right[1], f[2] * right[0] - f[0] * right[2], f[0] * right[1] - f[1] * right[0]];
    return { forward: f, right, down };
  }

  axes(): { right: V3; down: V3 } { return this.frame(this.eye()); }

  /**
   * Column-major clip matrix. The game's axes (x right, y down, z forward) turn into WebGL's (y up, z back) without
   * mirroring.
   */
  matrix(aspect: number): Float32Array {
    const eye = this.eye();
    const { forward: f, right, down } = this.frame(eye);
    const dot = (a: V3): number => a[0] * eye[0] + a[1] * eye[1] + a[2] * eye[2];
    const { near } = this;
    const sy = 1 / clamp(HALF_WIDTH / aspect, HALF_HEIGHT, MOST_HEIGHT), sx = sy / aspect;
    const a = (FAR + near) / (FAR - near), b = (-2 * FAR * near) / (FAR - near);
    const out = new Float32Array(16);
    for (let k = 0; k < 3; k++) {
      out[4 * k] = sx * right[k]!;
      out[4 * k + 1] = -sy * down[k]!;
      out[4 * k + 2] = a * f[k]!;
      out[4 * k + 3] = f[k]!;
    }
    out[12] = -sx * dot(right);
    out[13] = sy * dot(down);
    out[14] = b - a * dot(f);
    out[15] = -dot(f);
    return out;
  }
}
