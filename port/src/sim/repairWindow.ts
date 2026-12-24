// What the automatic repair window of the original shows and sets (P8.3t; notes/P8.3t-automatic-repair-window.md):
//   0x438fd0  the five values when the window opens      0x439030  writing them back after a button
//   0x4563d0  the count and condition of each row        0x45a48e  when the panel button is off
// Checked against the emulated original (tools_src/repair_window_vectors.py).

import { fullDurability } from '../damage.js';
import type { SimCastle } from './state.js';

/** The window's rows, in the order shown: palace, walls and towers, farmhouses and masons, other buildings, weapons. */
export const ROWS = 5;
export type Priorities = readonly [number, number, number, number, number];
export const MAX_PRIORITY = 3, MAX_GOLD_RESERVE = 99;

/** Row of each building type (bytes at 0x51a960). Types without a row are never repaired once a button was pressed. */
const ROW_TYPES: readonly (readonly number[])[] = [
  [29], [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], [18, 20], [19, 21, 22, 24, 25, 26, 27], [31, 32],
];
/** The type whose value a row shows when the window opens. */
const SHOWN_TYPE = [29, 0, 20, 24, 31] as const;
/** Platforms are not counted by themselves, their weapons are. */
const PLATFORMS: ReadonlySet<number> = new Set([31, 32]);
const WEAPON_ROW = 4;
const ZEPPELIN_HITS = 4;

export const isPriority = (v: number): boolean => Number.isInteger(v) && v >= 0 && v <= MAX_PRIORITY;

/** The value of each row, from the two bits per type that the match keeps. */
export function readPriorities(words: readonly number[]): Priorities {
  return SHOWN_TYPE.map((type) => (words[type >> 4]! >>> (2 * (type & 15))) & 3) as unknown as Priorities;
}

/** The three words that a button leaves behind: every type gets its row's value, all others 0. */
export function writePriorities(values: Priorities): [number, number, number] {
  const words: [number, number, number] = [0, 0, 0];
  ROW_TYPES.forEach((types, row) => {
    for (const type of types) words[type >> 4] = (words[type >> 4]! | (values[row]! << (2 * (type & 15)))) >>> 0;
  });
  return words;
}

/** Count and average condition (0..255, undefined for an empty row) of what each row stands for. */
export function repairRows(castle: Pick<SimCastle, 'cells' | 'weapons'>): { count: number; health: number | undefined }[] {
  const count = new Array<number>(ROWS).fill(0), sum = new Array<number>(ROWS).fill(0);
  const condition = (type: number, durability: number): number => Math.trunc((durability * 255) / fullDurability(type));
  const add = (row: number, value: number): void => {
    count[row] = count[row]! + 1;
    sum[row] = sum[row]! + value;
  };
  for (const cell of castle.cells) {
    if (!cell || PLATFORMS.has(cell.type)) continue;
    const row = ROW_TYPES.findIndex((types) => types.includes(cell.type));
    if (row >= 0) add(row, condition(cell.type, cell.durability));
  }
  for (const weapon of castle.weapons) {
    if (!weapon) continue;
    if (weapon.flight) {
      add(WEAPON_ROW, Math.trunc(((ZEPPELIN_HITS - weapon.flight.damage) * 255) / ZEPPELIN_HITS));
    } else {
      const under = castle.cells.find((c) => c && c.b === weapon.b && c.c === weapon.c);
      add(WEAPON_ROW, under ? condition(under.type, under.durability) : 0);
    }
  }
  return count.map((n, row) => ({ count: n, health: n > 0 ? Math.trunc(sum[row]! / n) : undefined }));
}

/** What the original looks at before its panel button works. */
export interface RepairGate {
  chapter: number;
  level: number;
  /** Freies Spiel in the Action mode. */
  action: boolean;
  /** Finished Steinmetz buildings of the castle. */
  masons: number;
  /** Seconds of the match and minutes of the level for which repair is allowed. */
  seconds: number;
  minutes: number;
}

const HOTSEAT_CHAPTER = 5, LAST_LEVEL = 8;
const FREE_CHAPTERS: ReadonlySet<number> = new Set([7, 8]);

export function repairLocked({ chapter, level, action, masons, seconds, minutes }: RepairGate): boolean {
  return masons === 0 || seconds > minutes * 60 || chapter === HOTSEAT_CHAPTER || level > LAST_LEVEL
    || (action && FREE_CHAPTERS.has(chapter));
}
