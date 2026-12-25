// What the game keeps after a round (0x4290b0; P8.5fh, notes/P8.5fh-records-and-medals.md): the best time of a mission
// with its score, the nine records of each of the two lists, and the medals of the selected player. keepRound is the
// port of the original function and tested against it; keepRecords feeds it from a finished match and stores the result.

import { FREE_CHAPTER, TUTORIAL_CHAPTER } from './goals.js';
import { LEVELS, isUnlocked } from './missions.js';
import { loadProfiles, saveProfiles, type KeyValue, type Profile } from './profiles.js';
import { scoresOf } from '../sim/score.js';
import type { Sim } from '../sim/state.js';

export const RECORDS_KEY = 'ballerburg.records.v1';
export const CATEGORIES = 15;
export const SIDES = 4;
/** "No time yet": 9h 59m 59s. */
export const NO_TIME = 35999;
/** Start values of the nine records: shots, hits, hit rate, damage, taxes, ammunition, magic, people lost, time. */
export const RECORD_DEFAULTS: readonly number[] = [10, 10, 10, 500, 500, 500, 500, 50, NO_TIME];
/** The one record where less is better. */
const TIME_FIELD = 8;
const MIN_SHOTS = 10;

/** 0 none, 1 bronze, 2 silver, 3 gold. */
export type Band = 0 | 1 | 2 | 3;

export interface RoundSide {
  name: string;
  /** Computer level, 0 for a person. */
  level: number;
  won: boolean;
  team: number;
  shots: number;
  hits: number;
  damage: number;
  /** Damage done by zeppelin bombs. */
  airDamage: number;
  ammunition: number;
  income: number;
  magic: number;
  peopleLost: number;
  /** Units of 16 ticks. */
  time: number;
  /** Score (sim/score.ts). */
  points: number;
}

export interface Round {
  /** Mode byte of the game (0x2378c75): 1..4 campaigns, 5 and 7 multiplayer, 6 tutorial, 8 free play. */
  chapter: number;
  /** Mission of a campaign, 1..8. */
  level: number;
  /** Free play: 0 Action, 1 Schnellspiel, 2 Taktik, 3 Strategie; its number of enemies and their level. */
  mode: number;
  enemies: number;
  cpuLevel: number;
  /** Castle of the player at this device. */
  me: number;
  sides: readonly (RoundSide | undefined)[];
}

export interface RecordEntry {
  value: number;
  /** The winner who set it, then the others in the order of the castles. */
  holders: { name: string; team: number }[];
}

export interface MissionRecord {
  units: number;
  points: number;
  name: string;
}

export interface Records {
  /** By mission index (missions.ts), for all players. */
  missions: Record<number, MissionRecord>;
  /** Nine entries each: single player, multiplayer. */
  lists: [RecordEntry[], RecordEntry[]];
}

export interface Gained {
  category: number;
  band: Band;
}

const newList = (): RecordEntry[] => RECORD_DEFAULTS.map((value) => ({ value, holders: [] }));
export const newRecords = (): Records => ({ missions: {}, lists: [newList(), newList()] });

/** Band of a category in a player's medal word, two bits each. */
export const medalOf = (word: number, category: number): Band => ((word >>> (2 * category)) & 3) as Band;

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Categories that a round of each mode can give (the masks of 0x4290b0). */
export function categoriesOf(chapter: number): number[] {
  if (chapter >= 1 && chapter <= 4) return [chapter - 1, ...range(8, 11)];
  if (chapter === 5 || chapter === 7) return range(12, 14);
  return chapter === FREE_CHAPTER ? range(4, 11) : [];
}

/** Band by thresholds for bronze, silver and gold. */
const atLeast = (value: number, bronze: number, silver: number, gold: number): Band =>
  (value >= gold ? 3 : value >= silver ? 2 : value >= bronze ? 1 : 0);

/** Sum of the best times of a chapter for gold and for silver, chapter 1..4. */
const CHAPTER_TIMES: readonly (readonly [number, number])[] = [[2400, 3600], [5400, 7200], [8400, 10800], [6000, 7800]];

/** Free play (categories 4..7): by the number of enemies, the lowest computer level for bronze, silver and gold. */
const FREE_BANDS: readonly (readonly [number, number, number])[] = [[4, 99, 99], [3, 5, 99], [2, 4, 6]];

const hitRate = ({ shots, hits }: RoundSide): number => (shots < MIN_SHOTS ? 0 : Math.trunc((hits * 100) / shots));

function bandOf(category: number, round: Round, me: RoundSide, profile: Profile): Band {
  if (category <= 3) {
    const first = category * LEVELS;
    const sum = range(first, first + LEVELS - 1).reduce((s, m) => s + (profile.best[m] ?? NO_TIME), 0);
    const [gold, silver] = CHAPTER_TIMES[category]!;
    if (sum <= gold) return 3;
    if (sum <= silver) return 2;
    return ((profile.mask >>> first) & 0xff) === 0xff ? 1 : 0;
  }
  if (category <= 7) {
    const bands = FREE_BANDS[round.enemies - 1];
    return round.mode === category - 4 && bands ? atLeast(round.cpuLevel, ...bands) : 0;
  }
  switch (category) {
    case 8: case 13: return atLeast(hitRate(me), 35, 55, 75);
    case 9: case 12: return atLeast(me.points, 300, 600, 1000);
    case 10: return atLeast(me.airDamage, 1000, 2000, 3500);
    default: return atLeast(me.magic, 900, 2000, 3500);
  }
}

/** The values of a side in the order of the record list, -1 for a hit rate below ten shots. */
const recordValues = (s: RoundSide): number[] => [
  s.shots, s.hits, s.shots < MIN_SHOTS ? -1 : hitRate(s), s.damage, s.income, s.ammunition, s.magic, s.peopleLost, s.time,
];

function keepList(list: readonly RecordEntry[], round: Round): RecordEntry[] {
  const out = [...list];
  for (const [i, side] of round.sides.entries()) {
    // Only people who won set records.
    if (side === undefined || side.level !== 0 || !side.won) continue;
    const holders = [side, ...round.sides.filter((_, k) => k !== i)]
      .map((s) => ({ name: s?.name ?? '', team: s?.team ?? 0 }));
    for (const [field, value] of recordValues(side).entries()) {
      const old = out[field]!.value;
      // The game compares the whole number and keeps its low 16 bits.
      if (field === TIME_FIELD ? value < old : value > old) out[field] = { value: value & 0xffff, holders };
    }
  }
  return out;
}

export interface Kept {
  records: Records;
  /** The selected player with the medals and the mission of this round; undefined without one. */
  profile: Profile | undefined;
  /** Medals that are new or better than before. */
  gained: Gained[];
}

/** Keeps a finished round (0x4290b0). Nothing given is changed. */
export function keepRound(records: Records, profile: Profile | undefined, round: Round): Kept {
  const { chapter, level } = round;
  const me = round.sides[round.me];
  let { missions } = records;
  let next = profile;
  if (chapter >= 1 && chapter <= 4 && me?.won && next !== undefined) {
    const m = (chapter - 1) * LEVELS + level - 1;
    next = {
      ...next,
      mask: (next.mask | (1 << m)) >>> 0,
      best: { ...next.best, [m]: Math.min(me.time, next.best[m] ?? NO_TIME) },
    };
    if (me.time < (missions[m]?.units ?? NO_TIME)) {
      missions = { ...missions, [m]: { units: me.time, points: me.points & 0xffff, name: next.name } };
    }
  }
  const tab = (chapter >= 1 && chapter <= 4) || chapter === FREE_CHAPTER ? 0 : 1;
  const lists: Records['lists'] = [records.lists[0], records.lists[1]];
  if (chapter !== TUTORIAL_CHAPTER) lists[tab] = keepList(records.lists[tab], round);
  const gained: Gained[] = [];
  if (me?.won && next !== undefined) {
    let word = next.medals ?? 0;
    for (const category of categoriesOf(chapter)) {
      const band = bandOf(category, round, me, next);
      if (band <= medalOf(word, category)) continue;
      word = ((word & ~(3 << (2 * category))) | (band << (2 * category))) >>> 0;
      gained.push({ category, band });
    }
    if (gained.length > 0) next = { ...next, medals: word };
  }
  return { records: { missions, lists }, profile: next, gained };
}

/** Stored records. Missing or damaged storage gives the start values. */
export function loadRecords(store: KeyValue): Records {
  const fresh = newRecords();
  try {
    const raw = JSON.parse(store.getItem(RECORDS_KEY) ?? 'null') as Partial<Records> | null;
    const list = (tab: number): RecordEntry[] => fresh.lists[tab]!.map((entry, i) => {
      const e = raw?.lists?.[tab]?.[i];
      return Number.isInteger(e?.value) && Array.isArray(e?.holders) ? e! : entry;
    });
    return {
      missions: typeof raw?.missions === 'object' && raw.missions !== null ? raw.missions : {},
      lists: [list(0), list(1)],
    };
  } catch {
    return fresh;
  }
}

/** The round of a finished match as the device's player `me` sees it. */
export function roundOf(sim: Sim, me: number, name: (castle: number) => string): Round {
  const goals = sim.inputs.rules.goals;
  const scores = scoresOf(sim);
  // A match without a level record is a network match.
  const chapter = goals?.chapter ?? 5;
  const cpu = sim.castles.find((c) => c.level > 0);
  return {
    chapter,
    level: goals?.level ?? 1,
    mode: chapter === FREE_CHAPTER ? goals!.level - 1 : 0,
    enemies: sim.castles.length - 1,
    cpuLevel: cpu?.level ?? 0,
    me,
    sides: Array.from({ length: SIDES }, (_, i) => {
      const castle = sim.castles[i];
      if (castle === undefined) return undefined;
      const t = sim.tally.castles[i]!;
      const score = scores.find((s) => s.castle === i)!;
      return {
        name: name(i), level: castle.level, won: score.won, team: castle.team,
        shots: t.shots, hits: t.hits, damage: t.damage, airDamage: t.airDamage, ammunition: t.ammunition,
        income: t.income, magic: sim.magic.players[i]!.magicSpent,
        peopleLost: castle.wealth.peopleLost + sim.magic.players[i]!.losses, time: t.time, points: score.points,
      };
    }),
  };
}

/**
 * Keeps a finished match in the browser's storage. `name` gives the other castles' names; the player's own is the
 * profile's: the selected one, or profile number `player` in HotSeat. Calling it again for the same match changes nothing. Returns the new medals.
 */
export function keepRecords(store: KeyValue, sim: Sim, me: number, name: (castle: number) => string, player?: number): Gained[] {
  const profiles = loadProfiles(store);
  const index = player ?? profiles.active, profile = profiles.list[index];
  const round = roundOf(sim, me, (i) => (i === me ? profile?.name ?? name(i) : name(i)));
  // A mission that is still locked does not count (keepWin).
  const locked = profile !== undefined && round.chapter >= 1 && round.chapter <= 4
    && !isUnlocked(profile.mask, { chapter: round.chapter, level: round.level });
  if (locked) return [];
  const kept = keepRound(loadRecords(store), profile, round);
  store.setItem(RECORDS_KEY, JSON.stringify(kept.records));
  if (kept.profile !== undefined && kept.profile !== profile) {
    saveProfiles(store, { ...profiles, list: profiles.list.map((p, i) => (i === index ? kept.profile! : p)) });
  }
  return kept.gained;
}
