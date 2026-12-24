// The particles of the 3D view (P8.4fl; notes/P8.4fg-shots-impacts-particles.md): pictures that face the viewer, move and
// fade by themselves. After 0x4a8e60 (new), 0x4a9010 (one tick) and 0x4a8c30 (limits). Render units, y down; no DOM.
import type { Wind } from '../shotPhysics.js';

/** A picture that faces the viewer. */
export interface Sprite {
  x: number;
  y: number;
  z: number;
  /** Half width and half height. */
  w: number;
  h: number;
  /** Bytes; the picture is multiplied by them. */
  r: number;
  g: number;
  b: number;
  a: number;
  /** Number of the picture (effectFiles.ts). */
  kind: number;
}

/** A sprite and what changes on it per tick. */
export interface Particle extends Sprite {
  /** Ticks left. */
  left: number;
  vx: number;
  vy: number;
  vz: number;
  /** Change of the speed. */
  ax: number;
  ay: number;
  az: number;
  /** Growth of both half sizes, or of the width alone where `growH` gives that of the height. */
  grow: number;
  growH?: number;
  dr: number;
  dg: number;
  db: number;
  da: number;
  /** How much of the wind it takes: 0 none, 1 all, 2 a twentieth. */
  drift: 0 | 1 | 2;
}

/** 10000 particles and 1000 flames at a time; the game drops new ones while its list is full. */
const MOST = 10000, MOST_FLAMES = 1000;
/** Render units per tick and unit of wind (0x4a9010). */
const WIND_SHARE = 0.005;
const DRIFT = [0, WIND_SHARE, WIND_SHARE * 0.05] as const;

const RESTING = { vx: 0, vy: 0, vz: 0, ax: 0, ay: 0, az: 0, grow: 0, dr: 0, dg: 0, db: 0, da: 0, drift: 0 } as const;

export type NewParticle = Sprite & Pick<Particle, 'left'> & Partial<Particle>;

export class Particles {
  list: Particle[] = [];

  add(p: NewParticle): void { if (this.list.length < MOST) this.list.push({ ...RESTING, ...p }); }

  tick(wind: Wind): void {
    this.list = this.list.filter((p) => --p.left > 0);
    for (const p of this.list) {
      const drift = DRIFT[p.drift];
      p.vx += p.ax;
      p.vy += p.ay;
      p.vz += p.az;
      p.x += p.vx + wind[0] * drift;
      p.y += p.vy;
      p.z += p.vz + wind[1] * drift;
      p.w += p.grow;
      p.h += p.growH ?? p.grow;
      p.r = (p.r + p.dr) & 0xff;
      p.g = (p.g + p.dg) & 0xff;
      p.b = (p.b + p.db) & 0xff;
      p.a = (p.a + p.da) & 0xff;
    }
  }
}

/** First picture of a flame, and how many there are. */
export const FLAME = 50, FLAME_PICTURES = 8;

/** A flame stands still and runs through its pictures. `T` says what burns. */
export interface Flame<T> extends Sprite { left: number; readonly of: T }

export class Flames<T> {
  list: Flame<T>[] = [];

  add(f: Flame<T>): void { if (this.list.length < MOST_FLAMES) this.list.push(f); }

  tick(): void {
    this.list = this.list.filter((f) => --f.left > 0);
    for (const f of this.list) f.kind = nextFlame(f.kind);
  }

  putOut(gone: (of: T) => boolean): void { this.list = this.list.filter((f) => !gone(f.of)); }
}

export const nextFlame = (kind: number): number => FLAME + ((kind - FLAME + 1) % FLAME_PICTURES);
