// Weapon tables of the match core (P8.3p; notes/P8.3p-real-time-match-core.md). Index 0 is type 0x22, index 19 is 0x35.
// port/test/simTables.test.ts compares every table with the user's own EXE. No game bytes are copied here, only the
// numbers printed by the EXE reader.

export const FIRST_WEAPON = 0x22;
export const LAST_WEAPON = 0x35;

/** Gold per shot: int16 at 0x534fc4 + 2 * type. */
export const SHOT_COST = [35, 100, 90, 150, 150, 10, 10, 10, 10, 15, 100, 200, 60, 100, 300, 150, 220, 100, 150, 0] as const;
/** Gold per weapon: int16 at 0x534f88 + 2 * type. */
export const WEAPON_COST = [
  600, 750, 600, 750, 850, 1500, 1500, 1500, 1500, 400, 400, 850, 750, 750, 800, 850, 850, 800, 700, 0,
] as const;
/** Reload time in units of 16 ticks: byte at 0x535192 + type. */
export const RELOAD = [18, 24, 18, 24, 18, 14, 14, 14, 14, 15, 15, 18, 22, 22, 30, 22, 22, 30, 1, 1] as const;
/** Ticks between the launch and the first ball: byte at 0x5351b6 + type. */
export const BALL_DELAY = [3, 3, 3, 3, 3, 255, 255, 255, 255, 3, 3, 3, 0, 0, 1, 0, 0, 1, 0, 0] as const;
/** Balls per shot: byte at 0x5351ee + type. */
export const BALLS = [1, 1, 3, 1, 5, 1, 1, 1, 1, 1, 1, 4, 1, 2, 1, 1, 5, 1, 1, 1] as const;
/** Largest random turn of a ball, 1/4096 turns: byte at 0x5352b2 + type. */
export const SPREAD = [16, 11, 16, 11, 16, 11, 11, 11, 11, 8, 8, 14, 11, 11, 20, 11, 14, 20, 0, 0] as const;
/** Lowest and highest elevation step (11/4096 turns each): two bytes at 0x535268 + 2 * type. */
export const ELEVATION_RANGE = [
  [38, 38], [38, 38], [38, 38], [38, 38], [38, 38], [20, 40], [20, 40], [20, 40], [20, 40], [5, 65], [5, 65],
  [20, 20], [22, 22], [22, 22], [68, 68], [38, 38], [22, 22], [68, 68], [10, 70], [0, 0],
] as const;
/** Muzzle position: height (y grows downwards) and distance ahead of the centre, two int16 at 0x534eb0 + 4 * type. */
export const MUZZLE = [
  [-130, -20], [-130, -20], [-330, 25], [-281, -20], [-600, -32], [-50, 0], [-50, 0], [-50, 0], [-50, 0], [-70, 0],
  [-70, 0], [-150, 260], [-60, 40], [-60, 40], [-110, 13], [-130, 80], [-80, 80], [-110, 25], [-3484, 0], [-3800, 0],
] as const;
/** Height of a wall, tower or gate (types 0..14) under a weapon: int16 at 0x534f18 + 2 * type. */
export const BLOCK_TOP = [751, 751, 751, 751, 751, 751, 1023, 1023, 1023, 1023, 1023, 1023, 945, 1266, 945] as const;
/**
 * Planning period of a computer castle per level 1..10, in units of 16 ticks: byte at 0x519293 + 2 * level. Player p
 * plans on the ticks with tick % (period * 16) == 2 * p (0x415631..0x415654).
 */
export const PLAN_PERIOD = [0, 15, 13, 11, 10, 9, 7, 7, 6, 6, 5] as const;
/** Largest share of its gold a computer castle spends on one shot, percent per kind 0..2: byte at 0x5354d7 + 20 * kind. */
export const SHOT_GOLD_SHARE = [50, 70, 60] as const;

/** Rockets that thrust and spiral after the launch (0x407a80). */
export const TYPE_ROCKET_SPLIT = 0x30;
export const TYPE_ROCKET = 0x33;
/** Organ gun: its balls leave 9 ticks apart (0x407a80). */
export const TYPE_ORGAN = 0x32;
/** Hit record type of the balls a rocket sheds (0x18), as a weapon id. */
export const TYPE_ROCKET_BALL = FIRST_WEAPON + 0x18;

export function isWeapon(type: number): boolean {
  return Number.isInteger(type) && type >= FIRST_WEAPON && type <= LAST_WEAPON;
}

/** Table entry of a weapon type. Throws for a type outside 0x22..0x35. */
export function of<T>(table: readonly T[], type: number): T {
  const v = table[type - FIRST_WEAPON];
  if (v === undefined) throw new RangeError(`type ${type} is not a weapon`);
  return v;
}
