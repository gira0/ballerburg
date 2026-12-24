// What a shot shows (P8.4fg; notes/P8.4fg-shots-impacts-particles.md): the model of the ball, the smoke it leaves, and
// what an impact sets off. After 0x43f220 (trail), 0x43f790 (impacts), 0x4491d0 and 0x449390 (fires); checked against
// the original functions in an emulator (tools_src/shot_effect_vectors.py). Hit types are weapon ids - 0x22.
import type { Vec3 } from '../shotPhysics.js';
import type { Placement } from './castleModels.js';
import { FLAME, FLAME_PICTURES, type Flame, type NewParticle } from './particles.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

type Rgb = readonly [number, number, number];
/** Random number 0..32767. */
export type Rand = () => number;

/** Colours of the game's table 0x51a448, by their place in it. */
export const COLOURS = {
  dust: [180, 180, 180], white: [255, 255, 255], smoke: [60, 65, 70], brown: [120, 100, 80], blue: [40, 60, 80],
  pale: [200, 200, 200], steel: [100, 110, 120], light: [230, 230, 240], reddish: [100, 80, 80], earth: [93, 72, 40],
  ash: [80, 80, 80], lava: [194, 128, 56], glow: [255, 133, 0],
} as const satisfies Record<string, Rgb>;

const units = (v: number): number => v / WORLD_PER_UNIT;

// ---- balls ----

const O = 'objects\\objects\\';
const STONE = `${O}stein1.7do`, POT = `${O}flammentopf.7do`, BOLT = `${O}ballista_geschoss.7do`, IRON = `${O}kanonenkugel.7do`;
/** Model per hit type (table 0x221eb50). */
const BALLS: Readonly<Record<number, string>> = {
  0: STONE, 1: POT, 2: STONE, 3: POT, 4: STONE, 9: BOLT, 0xa: BOLT, 0xb: `${O}atlantischeballista_geschoss.7do`,
  0xc: IRON, 0xd: IRON, 0xe: `${O}raketemkii.7do`, 0xf: IRON, 0x10: IRON, 0x11: `${O}rakete.7do`, 0x12: IRON, 0x17: IRON, 0x18: IRON,
};
export const BALL_MODELS: readonly string[] = [...new Set(Object.values(BALLS))];
/** These look where they fly. */
const POINTED = new Set([9, 0xa, 0xb, 0xe, 0x11]);

/** Model of a ball and its place; `at` in world units. */
export function ballModel(type: number, at: Vec3, speed: Vec3): { model: string; at: Placement } | undefined {
  const model = BALLS[type];
  if (model === undefined) return undefined;
  const [x, y, z] = at.map(units) as [number, number, number];
  if (!POINTED.has(type)) return { model, at: [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z] };
  const flat = Math.hypot(speed[0], speed[2]), n = Math.hypot(flat, speed[1]);
  if (n === 0) return { model, at: [1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z] };
  const [s, c] = flat === 0 ? [0, 1] : [speed[0] / flat, speed[2] / flat], up = speed[1] / n, along = flat / n;
  // The model's z axis turns into the direction of flight.
  return { model, at: [c, -s * up, s * along, x, 0, along, up, y, -s, -c * up, c * along, z] };
}

interface Trail {
  readonly colour: Rgb;
  readonly alpha: number;
  readonly fade: number;
  /** Smallest half size, and the random part per step of rand(). */
  readonly size: number;
  readonly spread: number;
}
const trail = (colour: Rgb, size: number, spread: number, alpha = 0x3f, fade = -2): Trail => ({ colour, alpha, fade, size, spread });
const ROCK = trail(COLOURS.brown, 0.3, 3.3e-5), FIRE = trail(COLOURS.blue, 0.1, 9.3e-5, 0x5f, -3);
const THIN = trail(COLOURS.pale, 0.2, 1.3e-5), GUN = trail(COLOURS.white, 0.3, 3.3e-5), ROCKET = trail(COLOURS.light, 0.5, 9.3e-5);
const HEAVY = trail(COLOURS.steel, 0.3, 3.3e-5);
const TRAILS: Readonly<Record<number, Trail>> = {
  0: ROCK, 1: FIRE, 2: ROCK, 3: FIRE, 4: ROCK, 9: THIN, 0xa: FIRE, 0xb: THIN, 0xc: GUN, 0xd: GUN, 0xe: ROCKET, 0xf: HEAVY,
  0x10: GUN, 0x11: ROCKET, 0x17: HEAVY, 0x18: trail(COLOURS.light, 0.3, 3.3e-5),
};
/** Burning shots pull a tail of fire. */
const BURNING = new Set([1, 3, 0xa]);
const PUFFS = 8;
const SMOKE = 0, THICK_SMOKE = 1;

/** Particles that a ball leaves between two ticks. Places in world units. */
export function trailParticles(type: number, from: Vec3, to: Vec3, rand: Rand): NewParticle[] {
  const look = TRAILS[type];
  if (!look) return [];
  const out: NewParticle[] = [];
  // `share` in 1 / 2^bits of the way, rounded down as in the game.
  const place = (share: number, bits: number): { x: number; y: number; z: number } => {
    const [x, y, z] = [0, 1, 2].map((k) => units((((to[k]! - from[k]!) * share) >> bits) + from[k]!)) as [number, number, number];
    return { x, y, z };
  };
  if (BURNING.has(type)) {
    for (let i = 0; i < PUFFS; i++) {
      rand(); // the game draws a number here and does not use it
      const fire = 0x79 + 5 * i;
      out.push({ ...place(i, 3), w: 2, h: 2, r: 0xf7 + i, g: fire, b: 0, a: fire, kind: SMOKE, left: 4, grow: 0.06, dr: -8, dg: -40, da: -40 });
    }
  }
  const [r, g, b] = look.colour;
  for (let i = 0; i < PUFFS; i++) {
    const at = place(rand() & 0xff, 8), half = rand() * look.spread + look.size;
    out.push({ ...at, w: half, h: half, r, g, b, a: look.alpha, kind: SMOKE, left: 30, grow: 0.06, da: look.fade });
  }
  return out;
}

// ---- impacts ----

/** Where a shot ends: on dry ground, on a building, in water or in the lava of the volcano levels. */
export type Struck = 'ground' | 'castle' | 'liquid' | 'lava';
/** A recorded effect (0..10) with its first picture, size and colour. */
export interface EffectStart { readonly effect: number; readonly kind: number; readonly size: number; readonly colour: Rgb }
export interface Impact { readonly effects: readonly EffectStart[]; readonly flash: boolean }

/** Pictures: clods of earth, small clouds, explosion, spray, column of water, stones. */
const CLODS = 20, CLOUD = 24, BLAST = 33, SPRAY = 44, COLUMN = 45, STONES = 46;
const start = (effect: number, kind: number, size: number, colour: Rgb = COLOURS.white): EffectStart =>
  ({ effect: effect - 1, kind, size, colour });
const impact = (effects: readonly EffectStart[], flash = false): Impact => ({ effects, flash });
const { earth, reddish, ash, pale, white } = COLOURS;

const gunHit = impact([start(1, CLOUD, 3, earth), start(2, CLODS, 3), start(2, CLODS, 3)]);
const dustHit = impact([start(1, CLOUD, 3, earth)]);
const explosion = impact([start(6, BLAST, 6), start(1, CLOUD, 5, earth), start(2, CLODS, 5), start(4, CLOUD, 5)], true);
const ON_GROUND: Readonly<Record<number, Impact>> = {
  0: impact([start(5, CLOUD, 2, earth), start(10, CLODS, 3)]),
  1: impact([start(3, CLOUD, 4, ash), start(5, CLOUD, 2, reddish), start(6, BLAST, 1), start(6, BLAST, 0.75)]),
  2: impact([start(5, CLOUD, 4, earth), start(10, CLODS, 3)]),
  3: impact([start(3, CLOUD, 4, ash), start(5, CLOUD, 2.5, reddish), start(6, BLAST, 2), start(6, BLAST, 2.5)]),
  4: impact([start(1, CLOUD, 4, earth), start(5, CLOUD, 3, earth), start(10, CLODS, 4), start(2, CLODS, 3)]),
  9: dustHit,
  0xa: impact([start(5, CLOUD, 2.5, reddish), start(6, BLAST, 2)]),
  0xb: impact([start(1, CLOUD, 5, earth)]),
  0xc: gunHit, 0xd: gunHit, 0xe: dustHit,
  0xf: impact([start(6, BLAST, 3), start(1, CLOUD, 4, earth), start(2, CLODS, 3), start(4, CLOUD, 4)], true),
  0x10: gunHit, 0x11: dustHit, 0x14: explosion,
  0x15: impact([start(5, CLOUD, 2), start(1, CLOUD, 3)]),
  0x16: explosion, 0x17: explosion,
  0x18: impact([start(1, CLOUD, 4, earth), start(2, CLODS, 4), start(4, CLOUD, 4)], true),
};

const stones = (first: number, second: number, dust: number): EffectStart[] =>
  [start(11, STONES, first, pale), start(11, STONES, second, pale), start(1, CLOUD, dust, pale)];
const rubble = impact(stones(1, 1.5, 2)), flashOnly = impact([], true);
const ON_CASTLE: Readonly<Record<number, Impact>> = {
  0: rubble, 1: flashOnly, 2: rubble, 3: flashOnly, 4: rubble,
  9: impact([start(11, STONES, 1.25, pale), start(1, CLOUD, 1, pale)]),
  0xa: flashOnly,
  0xb: impact(stones(1.25, 1.75, 1.25)),
  0xc: rubble, 0xd: rubble,
  0xf: impact([start(6, BLAST, 1.5), ...stones(1.5, 1, 2)]),
  0x10: rubble,
  0x14: impact(stones(2, 1.5, 3)),
  0x17: impact([...stones(2, 1.5, 3), start(6, BLAST, 6)], true),
  0x18: impact(stones(1, 1, 2)),
};

/** A splash is spray, high spray and a column. Two weapons take the picture before the right one, as in the game. */
function inLiquid(type: number, lava: boolean): readonly EffectStart[] {
  const colour = lava ? COLOURS.glow : white;
  const splash = (size = 3, off = 0): EffectStart[] =>
    [start(7, SPRAY - off, size, colour), start(9, SPRAY - off, size, colour), start(8, COLUMN - off, size, colour)];
  const spray = start(9, SPRAY, 3, colour), steam = start(3, CLOUD, 4, colour);
  switch (type) {
    case 0: case 2: case 4: case 0xd: case 0xf: case 0x10: case 0x14: case 0x15: case 0x16: case 0x17: return splash();
    case 3: return [...splash(), steam];
    case 9: case 0xb: return [spray];
    case 1: case 0xa: case 0xe: case 0x11: return [spray, steam];
    case 0xc: return lava ? splash(3, 1).slice(2) : splash(3, 1);
    case 0x18: return lava ? splash(4, 1).slice(2) : splash(4, 1);
    default: return [];
  }
}

const NOTHING = impact([]);

export function impactOf(type: number, struck: Struck): Impact {
  if (struck === 'ground') return ON_GROUND[type] ?? NOTHING;
  if (struck === 'castle') return ON_CASTLE[type] ?? NOTHING;
  return impact(inLiquid(type, struck === 'lava'));
}

/** Levels 21 to 26 have lava in place of water. */
export const hasLava = (level: number): boolean => level >= 21 && level <= 26;

// ---- fires ----

const FLAMES_PER_FIRE = 20;
/** Ticks a fire burns, per kind. */
const BURNS = [600, 1200] as const;
/** World units around the middle of a fire. */
const around = (middle: number, rand: Rand): number => (rand() & 0x1ff) - 0xff + middle;
/** Ground height in world units. */
export type Ground = (x: number, z: number) => number;

/** The flames of a new fire: the farther out, the smaller and the sooner gone. */
export function fireFlames<T extends { readonly x: number; readonly z: number; readonly kind: number }>(fire: T, ground: Ground, rand: Rand): Flame<T>[] {
  return Array.from({ length: FLAMES_PER_FIRE }, () => {
    const x = around(fire.x, rand), z = around(fire.z, rand);
    const far = Math.hypot(x - fire.x, z - fire.z) * 0.27624309, h = 3 - far * 0.01;
    return { of: fire, x: units(x), y: units(ground(x, z)) - 3 + far * 0.01, z: units(z), w: 1.5, h, r: 255, g: 255, b: 255, a: 255,
      kind: FLAME + (rand() % FLAME_PICTURES), left: BURNS[fire.kind === 0 ? 0 : 1] - Math.trunc(far) };
  });
}

/** Smoke of a fire in one tick: every second time, and less often in its last 150 ticks. */
export function fireSmoke(fire: { readonly x: number; readonly z: number; readonly left: number }, ground: Ground, rand: Rand): NewParticle | undefined {
  const chance = rand();
  if ((chance & 1) !== 0 || (fire.left < 150 && chance % 150 > fire.left)) return undefined;
  const x = around(fire.x, rand), z = around(fire.z, rand), [r, g, b] = COLOURS.smoke;
  return { x: units(x), y: units(ground(x, z)) - 1, z: units(z), w: 3, h: 3, r, g, b, a: 0x78, kind: THICK_SMOKE, left: 120,
    vy: -1.2, grow: 0.3, da: -1, drift: 1 };
}
