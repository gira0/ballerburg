// What a match keeps for the computer opponent (P8.3qa; notes/P8.3qa-cpu-in-match.md): its memory between two decisions,
// and what a castle may do. Every castle has both, as in the game; only computer castles use the memory.

import { castleGridToWorld, type CastleStart } from '../castles.js';
import type { CpuRules } from '../cpuPlannerState.js';
import { newTargetMemory, type TargetMemory, type TargetRules } from '../cpuTargets.js';
import { GRID_COLS, GRID_ROWS } from '../removal.js';

export interface CpuMemory {
  /** Castle it attacks; its own number before the first choice (0x237f4b3). */
  opponent: number;
  /** Bit per living enemy (0x237f4b4). */
  enemies: number;
  /** 0..2 (0x237f49a). */
  alarm: number;
  /** How far the list of economy buildings was read (0x237f441). */
  economyStage: number;
  /** Which way leads away from each other castle, four bits each (0x237f484). */
  directions: number;
  targets: TargetMemory;
  /** Where walls (1) and towers (2) were built, per tile; never cleared (0x2380704). */
  readonly marks: Uint8Array;
}

export const newCpuMemory = (owner: number): CpuMemory => ({
  opponent: owner, enemies: 0, alarm: 0, economyStage: 0, directions: 0, targets: newTargetMemory(),
  marks: new Uint8Array(GRID_ROWS * GRID_COLS),
});

/**
 * What the level record allows one castle. Research changes the masks of buildings and weapons. A match does not
 * read `spells` and `spellStart` here, but what sim.magic has (cpuMagic.ts).
 */
export type CastleRules = CpuRules & Omit<TargetRules, 'action'>;

// One bit per queen: her weapon (type - 0x22) and the research for it (id - 0x5a).
const QUEEN_WEAPON = [1 << 4, 1 << 11, 1 << 15, 1 << 16] as const;
const QUEEN_RESEARCH = [1 << 13, 1 << 11, 1 << 14, 1 << 15] as const;
const ZEPPELIN_WEAPON = 1 << 18;
const ZEPPELIN_RESEARCH = 1;

/** The match cannot fly a zeppelin yet (P8.3pg), so nobody may research or build one. */
export const withoutZeppelin = (rules: CastleRules): CastleRules => ({
  ...rules, weapons: (rules.weapons & ~ZEPPELIN_WEAPON) >>> 0, research: (rules.research & ~ZEPPELIN_RESEARCH) >>> 0,
});

/**
 * Rules of a Freies Spiel for the castle `side`, which serves the queen of the same number: the masks and limits of the
 * records Lv8_2_1 (`quick`, Schnellspiel) and Lv8_3_1 (Taktik; Strategie has the same). `research` is what is known at the
 * start. Two things differ from the records: no zeppelin (the match cannot fly one) and no spells (P8.3rb).
 */
export function freePlayRules(side: number, quick = false): { rules: CastleRules; research: number } {
  const queen = side & 3;
  const others = 0xf & ~(1 << side);
  const research = quick ? 0xf1408 | QUEEN_RESEARCH[queen]! : 0;
  return {
    research,
    rules: {
      buildings: 0x1f7c3041,
      weapons: ((quick ? 0xe660c : 0xe760f) | QUEEN_WEAPON[queen]!) & ~ZEPPELIN_WEAPON,
      research: (0xf177f | QUEEN_RESEARCH[queen]!) & ~ZEPPELIN_RESEARCH,
      spells: 0,
      bigWeapon: queen,
      nightWork: false,
      maxBuildings: 150,
      maxFarms: 12,
      wallMinutes: 240,
      buildMinutes: 240,
      repairMinutes: 240,
      spellStart: 0,
      spellMinutes: quick ? 2 : 1,
      // The records leave these empty; the game fills them from the teams (inferred). Here everybody is an enemy.
      attack: others,
      enemies: others,
      chooseMinutes: 60,
    },
  };
}

/**
 * World box of a castle's grid (0x237f47c, 0x480a93): lowest and highest x, then z. The highest is the last point inside,
 * except x of type 0.
 */
export function castleBox(start: CastleStart): [number, number, number, number] {
  const [x0, z0] = castleGridToWorld(start, 0, 0);
  const [x1, z1] = castleGridToWorld(start, GRID_ROWS, GRID_COLS);
  return [Math.min(x0, x1), Math.max(x0, x1) - (start.type === 0 ? 0 : 1), Math.min(z0, z1), Math.max(z0, z1) - 1];
}

const LAST_WALL = 0x0b;
const LAST_TOWER = 0x0e;

/** Remembers the place of a new wall or tower (0x408100). */
export function markFortification(marks: Uint8Array, type: number, b: number, c: number): void {
  if (type <= LAST_TOWER) marks[b * GRID_COLS + c]! |= type <= LAST_WALL ? 1 : 2;
}
