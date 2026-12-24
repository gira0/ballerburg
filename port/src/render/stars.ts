// Stars and moon (P8.4fl), after 0x435203..0x43537e (where they stand) and 0x44d7f1..0x44d8f0 (when they shine).
import { Lcg } from '../computerOpponent.js';
import type { Sprite } from './particles.js';

const COUNT = 1024, DISTANCE = 3000, HALF_SIZE = 20;
/** Pictures of the sky: the moon and four stars. Numbers of their own, apart from the particles'. */
export const MOON = 0x100, FIRST_STAR = 0x101;
const MOON_AT = { x: 1500, y: 0, z: -1000, half: 100 } as const;

/** Moon first, then the stars. They are the same in every match: the game seeds rand() with 0 for them. */
export function starSky(): Sprite[] {
  const rng = new Lcg(0);
  const out: Sprite[] = [{ x: MOON_AT.x, y: MOON_AT.y, z: MOON_AT.z, w: MOON_AT.half, h: MOON_AT.half, r: 255, g: 255, b: 255, a: 255, kind: MOON }];
  for (let i = 1; i < COUNT; i++) {
    const a = rng.next() * 0.001, b = rng.next() * 0.001, kind = FIRST_STAR + (rng.next() & 3);
    rng.next(); // a number the game keeps and never reads
    out.push({ x: DISTANCE * Math.cos(a), y: DISTANCE * Math.sin(b) * Math.sin(a), z: DISTANCE * Math.cos(b) * Math.sin(a),
      w: HALF_SIZE, h: HALF_SIZE, r: 255, g: 255, b: 255, a: 255, kind });
  }
  return out;
}

/** Brightness 0..255 at an hour tile (0x40 noon, 0xc0 midnight): stars come out after 0x90 and are gone at 0xf0. */
export function starLight(hour: number): number {
  if (hour < 0x90 || hour > 0xef) return 0;
  if (hour < 0xa8) return Math.floor(((hour - 0x90) * 0x100) / 0x18);
  if (hour < 0xd9) return 0xff;
  return Math.floor(((0xf0 - hour) * 0x100) / 0x18);
}

/** What to draw at an hour. The moon does not fade. */
export function starsAt(sky: readonly Sprite[], hour: number): Sprite[] {
  const light = starLight(hour);
  if (light === 0) return [];
  return sky.map((s) => (s.kind === MOON ? s : { ...s, r: light, g: light, b: light, a: light }));
}
