// Win and loss test of one level (P8.5f), the port of FUN_004163f0 (0x416693..0x416e11; the Action branch before it
// is in freePlay.ts). The match supplies the state; the level record supplies every goal. The order of the tests
// is the game's: loss first, then the last palace, then the level's goals.

import { BUILDING_BITS, FIRST_BUILDING, SIDES, type LevelRecord } from './levelRecord.js';

/** Research bit of the Langer Fritz upgrade asked in Wald 2 (hard-coded at 0x416866). */
export const WALD2_RESEARCH_BIT = 0x400;
/** Chapter of the free-play records, Lv8_*. */
export const FREE_CHAPTER = 8;
/** Mode byte 6 of the game (0x2378c75): the tutorials, records Lv6_<tutorial>_1. */
export const TUTORIAL_CHAPTER = 6;

export interface SideState {
  /** The palace (type 0x1d) stands. */
  palace: boolean;
  /** Type ids of the standing buildings. */
  buildings: readonly number[];
}

export interface GoalState {
  /** Elapsed time units, tick >> 4 (about one second each). */
  units: number;
  sides: readonly SideState[];
  /** The human's values. */
  gold: number;
  people: number;
  research: number;
  /** Current gold still owed, [from][to]; negative = owed. Defaults to the record's start values. */
  owed?: readonly (readonly number[])[];
}

export type Outcome = 'open' | 'won' | 'lost';
export type Reason = 'time' | 'palace-kept' | 'own-buildings' | 'enemy-goal' | 'last-palace' | 'goals';

export interface Verdict {
  /** From the human's side. */
  outcome: Outcome;
  reason?: Reason;
}

/** Mask of the building types a side has standing: bit n = type 0x12 + n. */
export function buildingMask(buildings: readonly number[]): number {
  let mask = 0;
  for (const type of buildings) {
    const bit = type - FIRST_BUILDING;
    if (bit >= 0 && bit < BUILDING_BITS) mask |= 1 << bit;
  }
  return mask;
}

export function judge(rec: LevelRecord, state: GoalState, chapter: number, level: number): Verdict {
  const human = rec.human;
  const standing = Array.from({ length: SIDES }, (_, i) => state.sides[i]);
  const palaces = standing.reduce((m, s, i) => (s?.palace ? m | (1 << i) : m), 0);
  const have = standing.map((s) => buildingMask(s?.buildings ?? []));
  const lost = (i: number): number => ~have[i]! & rec.keep[i]!;

  if (state.units > rec.loseMinutes * 60) return { outcome: 'lost', reason: 'time' };
  if ((palaces & rec.keepPalaces) !== rec.keepPalaces) return { outcome: 'lost', reason: 'palace-kept' };
  if (rec.keep[human] !== 0 && lost(human) === rec.keep[human]) return { outcome: 'lost', reason: 'own-buildings' };

  // What the human has of the buildings each entry asks for. An empty or absent entry can never be met.
  const goalOf = (i: number): { asked: boolean; met: boolean } => {
    const asked = (rec.need[i] !== 0 || i === human) && rec.present[i] === true;
    let got = have[human]! & rec.need[i]!;
    if (i === human && chapter === 1 && level === 2 && (state.research & WALD2_RESEARCH_BIT) === 0) got = 0;
    return { asked, met: asked && got === rec.need[i] };
  };
  for (let i = 0; i < SIDES; i++) {
    if (i !== human && goalOf(i).met) return { outcome: 'lost', reason: 'enemy-goal' };
  }

  // Campaign and free play: the only palace left wins at once, whatever else the level asks. From chapter 5 the side
  // that holds the only palace wins, also a computer's.
  if (chapter < 5 || chapter === FREE_CHAPTER) {
    if (palaces === 1 << human) return { outcome: 'won', reason: 'last-palace' };
  } else if (palaces !== 0 && (palaces & (palaces - 1)) === 0) {
    return { outcome: palaces === 1 << human ? 'won' : 'lost', reason: 'last-palace' };
  }

  let beaten = 0;
  for (let i = 0; i < SIDES; i++) {
    if (i !== human && (lost(i) === rec.keep[i] || rec.team[i] === rec.team[human])) beaten++;
  }
  const owed = state.owed ?? rec.owed;
  const paid = (owed[human] ?? []).every((v) => v >= 0);
  const met = state.gold >= rec.winGold
    && state.people >= rec.winPeople
    && state.units >= rec.winMinutes * 60
    && goalOf(human).met
    && beaten === SIDES - 1
    && paid;
  return met ? { outcome: 'won', reason: 'goals' } : { outcome: 'open' };
}

/** Names of the goal-mask building types (P4.6f). The game's own name of type 0x17 is "-", and no level asks for it (P4.6g). */
export const BUILDING_NAMES: readonly string[] = [
  'Bauernhaus', 'Schänke', 'Steinmetz', 'Munitionsfabrik', 'Waffenschmiede', 'type 23', 'Schatzkammer', 'Windmühle',
  'Universalgenie', 'Magierturm', 'Götterstatue', 'Palast',
];

export const maskNames = (mask: number): string[] => BUILDING_NAMES.filter((_, i) => mask & (1 << i));

/** The level's goal in our own words, built from the record alone (no game text). */
export function describeGoals(
  rec: LevelRecord, nameOf: (side: number) => string = (side) => `side ${side + 1}`,
): { win: string[]; lose: string[] } {
  const human = rec.human;
  const win: string[] = [];
  const lose: string[] = [];
  const need = rec.need[human]!;
  if (need !== 0) win.push(`Own: ${maskNames(need).join(', ')}.`);
  if (rec.winPeople > 0) win.push(`Have ${rec.winPeople} people.`);
  if (rec.winGold > 0) win.push(`Have ${rec.winGold} gold.`);
  (rec.owed[human] ?? []).forEach((v, i) => {
    if (v < 0) win.push(`Give ${nameOf(i)} ${-v * 100} gold.`);
  });
  for (let i = 0; i < SIDES; i++) {
    if (i === human || !rec.present[i] || rec.team[i] === rec.team[human] || rec.keep[i] === 0) continue;
    win.push(`Destroy ${nameOf(i)}'s: ${maskNames(rec.keep[i]!).join(', ')}.`);
  }
  if (rec.winMinutes > 0) win.push(`Last ${rec.winMinutes} minutes.`);
  for (let i = 0; i < SIDES; i++) {
    if (rec.keepPalaces & (1 << i)) lose.push(i === human ? 'Your palace falls.' : `The palace of ${nameOf(i)} falls.`);
  }
  if (rec.keep[human] !== 0) lose.push(`You lose all of: ${maskNames(rec.keep[human]!).join(', ')}.`);
  if (rec.loseMinutes < 240) lose.push(`More than ${rec.loseMinutes} minutes pass.`);
  return { win, lose };
}
