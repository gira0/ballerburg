// What the game's result screen shows (P8.4r; notes/P8.4r-result-screen.md): the columns of the statistics table
// (0x4934c0, filled by 0x4283b0) and the six history graphs. Pure data: ui/resultScreen.ts draws it.

import { scoresOf, timeText, type ScoreValues } from '../sim/score.js';
import type { Sim } from '../sim/state.js';
import { stands, type Sample } from '../sim/tally.js';

/** Places of the words in ml_phrasen.dat (the string table at 0x535808). */
export const WORDS = {
  farmers: 100, gold: 126, dash: 236, back: 239, title: 243, rows: 244, tabs: 263, again: 276, next: 277,
  medals: 442, grades: 562, corner: 634, won: 466, lost: 467,
} as const;

/** Where the fourteen rows stand on the 800 x 600 screen: the score stands one row apart. */
export const ROW_Y: readonly number[] = [71, 87, 103, 119, 135, 151, 167, 183, 199, 215, 231, 247, 263, 295];

export type Word = (index: number) => string;

export interface Column {
  /** Index in sim.castles. */
  readonly castle: number;
  /** Still standing: the mark left of the name. */
  readonly survived: boolean;
  /** One text per row of ROW_Y. */
  readonly cells: string[];
  /** Per row without the score: best of all castles, which gets a mark. */
  readonly best: boolean[];
}

type Field = keyof ScoreValues;
const ORDER: readonly Field[] = [
  'shots', 'hits', 'rate', 'damage', 'income', 'gold', 'castle', 'ammunition', 'research', 'magic', 'people',
  'peopleLost', 'time',
];
const IN_GOLD: ReadonlySet<Field> = new Set(['damage', 'income', 'gold', 'castle', 'ammunition', 'research', 'magic']);
const IN_PEOPLE: ReadonlySet<Field> = new Set(['people', 'peopleLost']);
const MIN_SHOTS = 10;

function cell(field: Field, v: ScoreValues, word: Word): string {
  const dash = word(WORDS.dash) || '-';
  const n = v[field];
  if (field === 'time') return timeText(n);
  if (field === 'rate') return v.shots < MIN_SHOTS ? dash : `${n}%`;
  if (field === 'shots' || field === 'hits') return v.shots === 0 ? dash : String(n);
  if (IN_PEOPLE.has(field)) return `${n} ${word(WORDS.farmers)}`.trim();
  if (IN_GOLD.has(field)) return (field === 'castle' ? n < 0 : n === 0) ? dash : `${n} ${word(WORDS.gold)}`.trim();
  return String(n);
}

/** The columns from left to right: by score, against the computer the person first (0x534e94). */
export function statColumns(sim: Sim, word: Word): Column[] {
  return scoresOf(sim).map((s) => ({
    castle: s.castle,
    survived: !sim.castles[s.castle]!.lost && stands(sim, sim.castles[s.castle]!),
    cells: [...ORDER.map((field) => cell(field, s.values, word)), String(s.points)],
    best: ORDER.map((field) => s.best.includes(field)),
  }));
}

/** The six graphs: which value of a sample, by what it is multiplied and which word follows it. */
export const GRAPHS: readonly { readonly key: keyof Sample; readonly times: number; readonly unit?: number }[] = [
  { key: 'strength', times: 1 },
  { key: 'people', times: 1, unit: WORDS.farmers },
  { key: 'buildings', times: 10, unit: WORDS.gold },
  { key: 'research', times: 100, unit: WORDS.gold },
  { key: 'magic', times: 10, unit: WORDS.gold },
  { key: 'weapons', times: 100, unit: WORDS.gold },
];

export const PLOT = { left: 180, width: 448, bottom: 521, height: 147, flat: 447 } as const;

export interface Graph {
  /** Per column the points of its line; empty when there is nothing to draw. */
  readonly lines: readonly (readonly (readonly [number, number])[])[];
  /** The values beside the top and the bottom; none on the first tab. */
  readonly top?: number;
  readonly bottom?: number;
}

export function graphOf(sim: Sim, columns: readonly Column[], tab: number): Graph {
  const { key, times } = GRAPHS[tab]!;
  const series = columns.map((c) => sim.tally.castles[c.castle]!.samples.map((s) => s[key]));
  const all = series.flat();
  // Start values of the original: with no sample at all the scale reads nonsense (0x4934c0, original bug).
  const low = all.reduce((a, b) => Math.min(a, b), 65000), high = all.reduce((a, b) => Math.max(a, b), 0);
  const lines = series.map((values): (readonly [number, number])[] => {
    if (high === low) return [[PLOT.left, PLOT.flat], [PLOT.left + PLOT.width, PLOT.flat]];
    if (values.length < 2) return [];
    const step = PLOT.width / (values.length - 1), scale = PLOT.height / (high - low);
    return values.map((v, i) => [PLOT.left + i * step, PLOT.bottom - (v - low) * scale]);
  });
  return tab === 0 ? { lines } : { lines, top: high * times, bottom: low * times };
}
