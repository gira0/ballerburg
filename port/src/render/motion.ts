// What moves without the match's doing (P8.4fe): sails, flags, clouds, the magician's gem; and how a weapon moves after
// a shot. After FUN_0044e850 (per picture), 0x43b86f..0x43b8ac (clouds) and FUN_0044f2a0 (weapons).

export interface Wind {
  /** Where the wind blows to, world axes. */
  readonly x: number;
  readonly z: number;
  /** The game's strength byte (0x2399970): it only sets how fast the sails turn. */
  readonly strength: number;
}

/** Everything a picture needs of the moving parts, in radians. */
export interface MotionState {
  /** Direction flags and mill heads turn to, about the upright axis. */
  readonly wind: number;
  readonly sails: number;
  readonly gem: number;
  readonly propeller: number;
  /** Flag picture 0..10. */
  readonly flag: number;
  /** Turn of the three cloud layers. */
  readonly clouds: readonly [number, number, number];
}

export const STILL: MotionState = { wind: 0, sails: 0, gem: 0, propeller: 0, flag: 0, clouds: [0, 0, 0] };

export const FLAG_PICTURES = 11;
/** The game shows the next flag picture with every frame it draws; the port fixes that at 30 per second. */
const FLAGS_PER_SECOND = 30;
/** Radians per second (0x4edd50, 0x4edd4c, 0x4edd48). */
const CLOUD_SPEEDS = [0.006, 0.004, 0.002] as const;
const TURN = 2 * Math.PI;

/** Moves everything on by `seconds`. */
export function advance(s: MotionState, seconds: number, wind: Wind): MotionState {
  return {
    wind: wind.x === 0 && wind.z === 0 ? s.wind : -Math.atan2(wind.z, wind.x),
    sails: (s.sails - (0.8 * wind.strength + 0.5) * seconds) % TURN,
    gem: (s.gem + 0.5 * seconds) % TURN,
    propeller: (s.propeller + 16 * seconds) % TURN,
    flag: (s.flag + FLAGS_PER_SECOND * seconds) % FLAG_PICTURES,
    clouds: [0, 1, 2].map((i) => (s.clouds[i]! + CLOUD_SPEEDS[i]! * seconds) % TURN) as [number, number, number],
  };
}

/** Pose of the moving parts of a weapon. */
export interface WeaponPose {
  /** 0 at rest and loaded, 1 right after the shot: arm swung, string or sledge forward. */
  readonly swing: number;
  readonly loaded: boolean;
  /** Turn of the winding drum. */
  readonly drum: number;
  /** Muzzle flash: length and brightness, null when there is none. */
  readonly flash: { readonly length: number; readonly glow: number } | null;
  /** Organ gun: the barrel that fires, how far it jumped back, and the turn of the barrels. */
  readonly barrel: number;
  readonly recoil: number;
  readonly barrels: number;
}

export const AT_REST: WeaponPose = { swing: 0, loaded: true, drum: 0, flash: null, barrel: -1, recoil: 0, barrels: 0 };

const FLASH_TICKS = 3;
/** Ticks before the reload ends at which the crew starts to wind back. */
const WINDING = 47;
/** Organ gun: five barrels, nine ticks each, and the way a barrel jumps back (0x51a840). */
const BARRELS = 5, BARREL_TICKS = 9;
const RECOIL = [0, -0.21, -0.42, -0.35, -0.28, -0.21, -0.14, -0.07, 0];

const flashAt = (tick: number, size: number): WeaponPose['flash'] => {
  const length = (tick / FLASH_TICKS) * size;
  return tick < FLASH_TICKS ? { length, glow: 1 - length } : null;
};

/**
 * Pose `tick` ticks after the shot (0 is the shot) of a weapon that reloads in `reload` ticks. Throwing arms overshoot
 * and swing out, stay forward, and are wound back at the end.
 */
export function weaponPose(type: number, tick: number, reload: number): WeaponPose {
  if (tick < 0) return AT_REST;
  switch (type) {
    case 0x22: case 0x23: case 0x24: case 0x25: case 0x26: return wound(tick, reload, true);
    case 0x2b: case 0x2c: case 0x2d: return wound(tick, reload, false);
    case 0x2e: case 0x2f: return { ...AT_REST, flash: flashAt(tick, 0.6) };
    case 0x31: return { ...AT_REST, flash: flashAt(tick, 1) };
    case 0x30: case 0x33: return { ...AT_REST, loaded: tick >= reload };
    case 0x32: {
      const barrel = Math.floor(tick / BARREL_TICKS), t = tick % BARREL_TICKS;
      if (barrel >= BARRELS) return AT_REST;
      return { ...AT_REST, flash: flashAt(t, 0.6), barrel, recoil: RECOIL[t]!, barrels: -(tick / (BARRELS * BARREL_TICKS)) * TURN };
    }
    default: return AT_REST;
  }
}

function wound(tick: number, reload: number, arm: boolean): WeaponPose {
  const degrees = (d: number): number => (d * Math.PI) / 180;
  const start = reload - WINDING;
  let swing = 1;
  if (tick < 3) swing = 1 - Math.cos(degrees(30 * tick));
  else if (arm && tick < 11) swing = 1 - 0.1512 * Math.sin(degrees(22.5 * (tick - 3)));
  else if (arm && tick < 19) swing = 1 - 0.0786 * Math.sin(degrees(22.5 * (tick - 11)));
  else if (tick >= reload + 2) swing = 0;
  else if (tick >= start) swing = 1 - 0.02 * (tick - start);
  const wind = Math.min(WINDING + 2, Math.max(0, tick - start + 1));
  const drum = arm ? 0.5 * Math.min(3, tick + 1) + 0.15 * wind : 0.5 * wind;
  return { ...AT_REST, swing, loaded: tick < 3 || tick >= reload + 2, drum };
}
