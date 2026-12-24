// Tables of the computer opponent's planner (P8.3q; notes/P8.3q-cpu-planner.md), read from the user's own EXE.
// tools_src/cpu_planner_vectors.py --selfcheck compares them with the EXE. Costs are in economy.ts (buildings) and here.

/** Prices per id (int16 at 0x534f88 + 2 * id) of everything the planner can order. */
export const COST_TABLE_VA = 0x534f88;
/** Ids 0..0x35: buildings, platforms (free) and weapons. */
export const ITEM_COST: readonly number[] = [
  100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 500, 500, 1200, 150, 0, 5000, 500, 500, 700, 600, 700, 1200,
  300, 300, 900, 900, 700, 2000, 0, 0, 0, 0, 600, 750, 600, 750, 850, 1500, 1500, 1500, 1500, 400, 400, 850, 750, 750,
  800, 850, 850, 800, 700, 0,
];
/** Ids 0x5a..0x6d: research. */
export const FIRST_RESEARCH = 0x5a;
export const RESEARCH_COST: readonly number[] = [
  400, 700, 500, 800, 4000, 600, 600, 0, 400, 800, 800, 800, 800, 800, 800, 800, 600, 900, 1200, 1500,
];
/** Ids 0x6e..0x7d: spells (0x535064). A spell bit is id - 0x6e. */
export const FIRST_SPELL = 0x6e;
export const SPELL_COST: readonly number[] = [
  300, 300, 300, 300, 400, 500, 400, 0, 500, 500, 0, 0, 700, 700, 700, 700,
];
/** Seconds a mage needs before the next spell, by the spell being charged (bytes at 0x53515a + id). */
export const SPELL_CHARGE_VA = 0x53515a;
export const SPELL_CHARGE: readonly number[] = [
  100, 100, 60, 90, 120, 150, 90, 60, 150, 120, 60, 60, 200, 200, 200, 200,
];
/** The same table read with id 0: no spell is being charged. */
export const SPELL_CHARGE_NONE = 50;

/** Tower height per cell type 0..0x21, int16 at 0x534f18; the planner prefers high places for small weapons. */
export const CELL_TOP_VA = 0x534f18;
export const CELL_TOP: readonly number[] = [
  751, 751, 751, 751, 751, 751, 1023, 1023, 1023, 1023, 1023, 1023, 945, 1266, 945, 0, -130, -20, -130, -20, -330, 25,
  -281, -20, -600, -32, -50, 0, -50, 0, -50, 0, -50, 0,
];

/**
 * Bytes at 0x535210 + type and 0x535274 + type for weapon types 0x22..0x35, as spells 0 and 1 read them (0x415cda,
 * 0x415cc5). Both tables are meant for the hit type (type - 0x22), so the game reads past the intended entries here.
 */
export const WEAPON_THREAT_VA = 0x535210;
export const WEAPON_CLASS_VA = 0x535274;
export const FIRST_WEAPON = 0x22;
export const WEAPON_THREAT: readonly number[] = [1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1];
export const WEAPON_CLASS: readonly number[] = [0, 0, 0, 16, 16, 16, 56, 56, 16, 95, 56, 16, 0, 0, 0, 0, 0, 112, 80, 88];

/** Population wanted before walls are built, by wall class (0x5353d5). */
export const WALL_POPULATION_VA = 0x5353d5;
export const WALL_POPULATION: readonly number[] = [30, 30, 30, 100, 100, 100, 140, 140];

export const LIST_END = 0x11;
export const RESEARCH_LIST_END = 0x6e;

/** One row per personality (20 bytes from 0x5354d2 + 20 * k). Money shares are in income.ts. */
export const PERSONALITY_ROWS_VA = 0x5354d2;
export interface Personality {
  /** Largest part of the cash that one repair may cost, percent (+4). */
  repairPercent: number;
  /** Index into WALL_POPULATION (+6). */
  wallClass: number;
  /** Economy buildings in the wanted order (pointer at +10), closed by LIST_END. */
  economy: readonly number[];
  /** Weapons in the wanted order (pointer at +14), closed by LIST_END. */
  weapons: readonly number[];
}
const WEAPON_LIST: readonly number[] = [38, 38, 38, 34, 46, 34, 46, 35, 43, 51, 34, 52, 34, 46, 35, 43, LIST_END];
export const PERSONALITIES: readonly Personality[] = [
  {
    repairPercent: 50, wallClass: 0, weapons: WEAPON_LIST,
    economy: [
      18, 18, 18, 18, 20, 18, 22, 21, 18, 26, 27, 18, 24, 18, 19, 18, 20, 19, 18, 18, 18, 22, 18, 24, 19, 18, 25, 18, 18,
      28, 18, 18, LIST_END,
    ],
  },
  {
    repairPercent: 40, wallClass: 1, weapons: WEAPON_LIST,
    economy: [
      18, 18, 18, 18, 20, 18, 22, 18, 26, 18, 21, 27, 24, 18, 19, 18, 20, 19, 18, 18, 18, 22, 18, 24, 19, 18, 25, 18, 18,
      28, 18, 18, LIST_END,
    ],
  },
  {
    repairPercent: 60, wallClass: 2, weapons: WEAPON_LIST,
    economy: [
      18, 18, 18, 18, 20, 26, 18, 22, 27, 18, 21, 25, 19, 24, 18, 28, 18, 28, 18, 20, 18, 28, 18, 18, 18, 18, 18, LIST_END,
    ],
  },
];

/** Research in the wanted order, one list per research kind (pointers at 0x5354c0), closed by RESEARCH_LIST_END. */
export const RESEARCH_LISTS_VA = 0x5354c0;
export const RESEARCH_LISTS: readonly (readonly number[])[] = [
  [100, 95, 91, 92, 103, 93, 98, 96, 90, 102, 99, 94, RESEARCH_LIST_END],
  [100, 92, 90, 102, 101, 91, 93, 95, 98, 99, 96, 94, RESEARCH_LIST_END],
  [93, 100, 104, 95, 92, 90, 96, 91, 99, 98, 102, 94, RESEARCH_LIST_END],
  [93, 92, 91, 102, 105, 99, 96, 100, 90, 98, 95, 94, RESEARCH_LIST_END],
];

/**
 * Period of a CPU castle's turns in units of 16 ticks, by CPU level 1..10 (byte pairs at 0x519292 + 2 * level):
 * [planner and upkeep, repair and income].
 */
export const PERIOD_VA = 0x519292;
export const PERIODS: readonly (readonly [plan: number, repair: number])[] = [
  [0, 0], [8, 15], [7, 13], [6, 11], [5, 10], [4, 9], [4, 7], [3, 7], [3, 6], [2, 6], [1, 5],
];
