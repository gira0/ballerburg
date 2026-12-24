// Tables of the computer opponent's target choice (P8.3qb; notes/P8.3qa-cpu-in-match.md), read from the user's own EXE.
// tools_src/cpu_target_vectors.py --selfcheck compares them with the EXE. The columns are the three personalities.

/** Worth of a cell or weapon type 0..0x35 as a target (bytes at 0x5352e8 + 3 * type). */
export const TARGET_WEIGHT: readonly (readonly [number, number, number])[] = [
  [7, 7, 7], [7, 7, 7], [7, 7, 7], [7, 7, 7], [7, 7, 7], [7, 7, 7],
  [5, 5, 5], [5, 5, 5], [5, 5, 5], [5, 5, 5], [5, 5, 5], [5, 5, 5],
  [6, 6, 6], [4, 4, 4], [11, 11, 11], [0, 0, 0], [35, 35, 35], [100, 100, 100],
  [30, 30, 30], [10, 14, 14], [30, 25, 25], [20, 15, 12], [13, 13, 13], [15, 15, 15],
  [5, 11, 11], [5, 15, 15], [15, 10, 10], [34, 34, 34], [0, 0, 0], [25, 23, 23],
  [0, 0, 0], [4, 4, 4], [4, 4, 4], [0, 0, 0],
  [14, 11, 14], [13, 12, 12], [16, 15, 14], [17, 17, 18], [20, 20, 18], [0, 15, 15],
  [0, 15, 15], [0, 15, 15], [0, 15, 15], [3, 3, 3], [3, 7, 7], [20, 20, 18],
  [6, 6, 6], [9, 9, 9], [10, 10, 5], [20, 20, 18], [20, 20, 20], [10, 10, 10],
  [30, 30, 30], [0, 0, 0]
];

/** Most weapons of one castle on its best target (0x5353cf); the twelfth target gets one. */
export const WEAPONS_PER_TARGET: readonly number[] = [3, 4, 2];

/** A tenth of the price of all enemy weapons over this counts for a cell that carries a weapon (0x5353ba). */
export const WEAPON_VALUE_DIVISOR: readonly number[] = [8, 10, 5];

/** Weapon types in the order in which they get their targets (0x534ea4). */
export const ASSIGN_ORDER: readonly number[] = [17, 49, 50, 45, 38, 51, 37, 47, 36, 52, 46, 48, 35, 34];

/** Weapons that set fire (byte at 0x535236 + type of 50 or more). They only take targets that burn. */
export const FIRE_WEAPONS: readonly number[] = [35, 37, 44, 45, 49];

/** How well a cell type 0..0x22 burns (bytes at 0x535190). */
export const BURN: readonly number[] = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 3, 1, 3, 1, 2, 1, 2, 2, 0, 2, 0, 0, 3, 1, 0, 0
];
