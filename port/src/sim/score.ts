// Score at the end of a match (0x4283b0; P8.5ff, notes/P8.5fe-score-and-transporter.md).

import { FREE_CHAPTER_LEVELS } from '../campaign/freePlay.js';
import { FREE_CHAPTER } from '../campaign/goals.js';
import { TICK_SHIFT } from '../turns.js';
import type { Sim, SimRules } from './state.js';
import { hitRate, sampleOf, stands } from './tally.js';

/** What is compared between the castles: the best in each gets points. */
export interface ScoreValues {
  shots: number;
  hits: number;
  /** Percent, or -1 below ten shots. */
  rate: number;
  damage: number;
  income: number;
  gold: number;
  /** Worth of buildings and weapons. */
  castle: number;
  ammunition: number;
  research: number;
  magic: number;
  people: number;
  peopleLost: number;
  /** Units of 16 ticks. */
  time: number;
}
export type ScoreField = keyof ScoreValues;

export interface CastleScore {
  /** Index in sim.castles. */
  castle: number;
  /** Of the winning team and still standing. */
  won: boolean;
  points: number;
  values: ScoreValues;
  /** The fields in which the castle was the best. */
  best: ScoreField[];
  /** Percentage points for winning before the par time, 0..50. */
  timeBonus: number;
  /** What the strength is multiplied with, in percent. */
  percent: number;
  /** Strength before the last sample, or the last one that was not 0. */
  strength: number;
}

const SIDES = 4;
const HOTSEAT_FREE_CHAPTER = 7;
const DEFAULT_PAR = 45;
/** A computer level of 0 (a person) counts as this in the handicap (0x4285a3). */
const PERSON_LEVEL = 5;
const MIN_SHOTS = 10;

/** Minutes below which a winner gets extra points (0x4286f6): by the mode of a free match, else 45. */
export function parMinutes({ action, goals }: SimRules): number {
  if (goals === undefined) return action ? FREE_CHAPTER_LEVELS[0].parMinutes : DEFAULT_PAR;
  const free = goals.chapter === FREE_CHAPTER || goals.chapter === HOTSEAT_FREE_CHAPTER;
  return (free ? FREE_CHAPTER_LEVELS[goals.level - 1]?.parMinutes : undefined) ?? DEFAULT_PAR;
}

const mean = (levels: readonly number[]): number =>
  (levels.length === 0 ? PERSON_LEVEL : Math.trunc(levels.reduce((a, b) => a + b, 0) / levels.length));

/** Scores of all castles, the best first; in a level against the computer the person comes first (0x428f8c). */
export function scoresOf(sim: Sim): CastleScore[] {
  const { castles, tally, inputs: { rules } } = sim;
  const par = parMinutes(rules) * 60;
  const winner = castles.map((castle) => castle.team === tally.winners);
  const won = castles.map((castle, i) => winner[i]! && stands(sim, castle));
  const values = castles.map((castle, i): ScoreValues => {
    const t = tally.castles[i]!;
    const now = sampleOf(sim, i);
    // Research and magic are shown as of the last sample of the match, one before `now`.
    const last = t.samples.at(-1);
    return {
      shots: t.shots, hits: t.hits, rate: t.shots < MIN_SHOTS ? -1 : hitRate(t), damage: t.damage, income: t.income,
      gold: castle.wealth.gold, castle: now.buildings * 10 + now.weapons * 100, ammunition: t.ammunition,
      research: (last?.research ?? 0) * 100, magic: (last?.magic ?? 0) * 10, people: castle.wealth.people,
      peopleLost: castle.wealth.peopleLost + sim.magic.players[i]!.losses,
      // The last sample takes the win from a fallen castle of the winners and stamps its time again (0x4179c7).
      time: winner[i] && !won[i] ? timeOf(sim) : t.time,
    };
  });
  const top = (field: ScoreField): number => Math.max(0, ...values.map((v) => v[field]));
  const longest = top('time');
  // Times up to two units apart count as equal.
  for (const v of values) if (v.time + 2 >= longest) v.time = longest;
  // An empty place has lost nobody.
  const fewest = Math.min(...values.map((v) => v.peopleLost), ...(castles.length < SIDES ? [0] : []));
  const isBest = (v: ScoreValues, field: ScoreField): boolean =>
    (field === 'peopleLost' ? v.peopleLost === fewest : v[field] !== 0 && v[field] === top(field));

  const scores = castles.map((castle, i): CastleScore => {
    const v = values[i]!;
    const best = (Object.keys(v) as ScoreField[]).filter((field) => isBest(v, field));
    const levels = (own: boolean): number[] =>
      castles.filter((c) => (c.team === castle.team) === own).map((c) => c.firstLevel || PERSON_LEVEL);
    const friends = levels(true), enemies = levels(false);
    const { time, samples } = tally.castles[i]!;
    const timeBonus = won[i] && time < par ? Math.trunc(((par - time) * 50) / par) : 0;
    const percent = 150 + (mean(enemies) - mean(friends)) * 10 + timeBonus + best.length * 5
      + ((enemies.length || 1) - friends.length) * 25;
    const strength = samples.map((s) => s.strength).filter((s) => s !== 0).at(-1) ?? 0;
    return {
      castle: i, won: won[i]!, points: Math.max(0, Math.trunc((percent * strength) / 100)), values: v, best, timeBonus, percent, strength,
    };
  });
  scores.sort((a, b) => b.points - a.points);
  const chapter = rules.goals?.chapter;
  if (chapter !== undefined && (chapter < 5 || chapter === FREE_CHAPTER)) {
    const person = scores.findIndex((s) => castles[s.castle]!.firstLevel === 0);
    if (person > 0) scores.unshift(...scores.splice(person, 1));
  }
  return scores;
}

/** Hours, minutes and seconds as the game writes a time; one unit of 16 ticks counts as a second. */
export function timeText(units: number): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${Math.trunc(units / 3600)}h ${two(Math.trunc((units % 3600) / 60))}m ${two(units % 60)}s`;
}

/** Time of the match so far in the same units. */
export const timeOf = (sim: Sim): number => sim.clock >> TICK_SHIFT;
