// Smoke and dust of a castle (P8.4fl; notes/P8.4fg-shots-impacts-particles.md): building sites, damaged buildings and the
// crater of the volcano (0x464490), and weapons after a shot (0x44f2a0). Render units, y down.
import type { PlacedModel } from './castleModels.js';
import type { NewParticle } from './particles.js';
import { COLOURS, type Rand } from './shotEffects.js';

const DUST = 16, THIN = 0, THICK = 1;
const CRATER = 0x10;
/** Buildings smoke below half of their durability (in 256ths). */
const SMOKES_BELOW = 0x80;

export interface SmokingBuilding {
  readonly type: number;
  /** Middle on the castle ground. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Footprint in castle cells. */
  readonly size: number;
  readonly underConstruction: boolean;
  /** Durability left, 0..256, and whether the building shows a damaged model. */
  readonly share: number;
  readonly damaged: boolean;
}

/** What a building gives off in one tick. */
export function buildingSmoke(b: SmokingBuilding, clock: number, rand: Rand): NewParticle[] {
  const near = (spread: number): number => (rand() - 0x4000) * b.size * spread;
  if (b.underConstruction) {
    const [r, g, bl] = COLOURS.dust;
    return [{ x: b.x + near(2.25e-4), y: b.y - 0.3, z: b.z + near(2.25e-4), w: 0.5, h: 0.5, r, g, b: bl, a: 0xf0, kind: DUST,
      left: 30, grow: 0.3, da: -8 }];
  }
  const out: NewParticle[] = [];
  if (b.damaged && b.share < SMOKES_BELOW && clock % Math.max(2, b.share >> 3) === 0) {
    const [r, g, bl] = COLOURS.smoke;
    out.push({ x: b.x + near(1.25e-4), y: b.y - 0.3, z: b.z + near(1.25e-4), w: 0.5, h: 0.5, r, g, b: bl, a: 0xf0, kind: DUST,
      left: 30, vy: -0.4, grow: 0.2, da: -8 });
  }
  if (b.type === CRATER && clock % 3 === 0) {
    const [r, g, bl] = COLOURS.lava;
    out.push({ x: b.x + near(1.2e-4), y: b.y + 0.3, z: b.z + near(1.2e-4), w: 1, h: 1, r, g, b: bl, a: 0xb5, kind: DUST,
      left: 45, vy: -0.3, grow: 0.1, da: -4 });
  }
  return out;
}

interface Muzzle {
  /** The part whose models smoke, and the places on it. */
  readonly part: string;
  readonly at: readonly (readonly [number, number, number])[];
  readonly big: boolean;
}
const O = 'objects\\objects\\';
const gun = (part: string, at: Muzzle['at'], big = false): Muzzle => ({ part: `${O}${part}.7do`, at, big });
const GUNS: Readonly<Record<number, Muzzle>> = {
  0x2e: gun('kanone_rohr', [[0, 0, 1.52]]), 0x2f: gun('doppelkanone_rohr', [[0.25, 0, 1.5], [-0.25, 0, 1.5]]),
  0x31: gun('dickeluise_rohr', [[0, 0, 2.18]], true), 0x32: gun('hoellenorgel_kanone', [[0, -0.57, 0.31]], true),
};
const LAUNCHERS: Readonly<Record<number, Muzzle>> = {
  0x30: gun('raketenwerfermkii_gefaess', [[0, 0, 0.67]]), 0x33: gun('raketenwerfer_gefaess', [[0, 0, 1.1]]),
};
const ORGAN = 0x32, BARREL_TICKS = 9, BARRELS = 5;
/** Puffs of a shot, each faster than the one before. */
const PUFFS = 4;

/** Irregular pauses of the thin smoke: the game divides a fixed number by the ticks since the shot. */
const guns = (tick: number): boolean => ((0x7cfd % tick) & 2) === 0;
const launchers = (tick: number): boolean => ((0x7d01 % tick) & 2) === 0;

/** Whether a weapon of `type` smokes `tick` ticks after its shot. Cheap, so that its models are only placed when needed. */
export function smokes(type: number, tick: number): boolean {
  if (LAUNCHERS[type]) return tick > 1 && launchers(tick);
  if (type === ORGAN) return (tick < BARRELS * BARREL_TICKS && tick % BARREL_TICKS === 0) || (tick >= BARREL_TICKS && guns(tick));
  return GUNS[type] !== undefined && (tick === 1 || (tick > 2 && guns(tick)));
}

/** Smoke of a weapon `tick` ticks after its shot. `models` are the weapon's own, as they stand. */
export function weaponSmoke(type: number, tick: number, models: readonly PlacedModel[], rand: Rand): NewParticle[] {
  if (!smokes(type, tick)) return [];
  const launcher = LAUNCHERS[type], muzzle = launcher ?? GUNS[type]!, { big } = muzzle;
  const parts = models.filter((m) => m.model === muzzle.part);
  const places = parts.map(({ at: m }) => muzzle.at.map(([x, y, z]) => ({
    x: m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, y: m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, z: m[8]! * x + m[9]! * y + m[10]! * z + m[11]!,
  })));
  const thin = (at: { x: number; y: number; z: number }): NewParticle => {
    const [spread, up] = launcher ? [1.93e-7, -0.025] : big ? [1.23e-7, -0.03] : [9.3e-8, -0.025];
    const half = launcher ? 0.25 : big ? 0.1 : 0.05;
    return { ...at, w: half, h: half, r: 255, g: 255, b: 255, a: big ? 0x48 : 0x3e, kind: THIN, left: big ? 70 : 60,
      vx: rand() * spread, vy: up, vz: rand() * spread, grow: launcher || big ? 0.0062 : 0.0032, da: -1, drift: 2 };
  };
  const shot = (at: { x: number; y: number; z: number }): NewParticle[] => {
    // The barrel looks along its z axis; the puffs fly level and rise.
    const m = parts[0]!.at, n = Math.hypot(m[2]!, m[10]!) || 1, [along, up] = big ? [0.17, -0.05984] : [0.05, -0.0176];
    return Array.from({ length: PUFFS }, (_, i) => {
      const vx = (m[2]! / n) * i * along, vy = up * i, vz = (m[10]! / n) * i * along;
      return { ...at, w: big ? 1.6 : 0.6, h: big ? 1.6 : 0.6, r: 255, g: 255, b: 255, a: 0xdc, kind: THICK, left: 30,
        vx, vy, vz, ax: -0.03 * vx, ay: -0.03 * vy, az: -0.03 * vz, grow: big ? 0.17 : 0.05, da: -7, ...(type === ORGAN && { drift: 2 as const }) };
    });
  };
  if (type === ORGAN) {
    const barrel = Math.floor(tick / BARREL_TICKS), fires = barrel < BARRELS && tick % BARREL_TICKS === 0;
    return [...(fires ? places[barrel]?.flatMap(shot) ?? [] : []),
      ...(tick > 0 && guns(tick) ? places.slice(0, barrel).flat().map(thin) : [])];
  }
  return places.flat().flatMap((at) => (tick === 1 && !launcher ? shot(at) : [thin(at)]));
}
