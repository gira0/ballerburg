// HotSeat: two people take turns on one device (P8.5h; notes/P8.5h-hotseat-page.md). The game runs it as chapter 5, level 9
// (0x477fe7) with the turns of turns.ts. The castles and rules are those of a free match with one opponent, who is a
// person here. The game's page for own rules is not offered yet (P8.5ha).

import { TURN_CHAPTER, TURN_MIN_LEVEL_EXCLUSIVE } from '../turns.js';
import { FREE_CHAPTER_LEVELS, type Mode } from './freePlay.js';
import { loadProfiles, type KeyValue, PROFILE_SLOTS } from './profiles.js';
import { hotSeatRules, ownMode, ownQuery, parseOwn, type OwnRules } from './ownRules.js';
import { FREE_MAPS, type Choice, type LevelPlan } from './setup.js';

export interface HotSeatChoice {
  readonly kind: 'hotseat';
  readonly mode: Mode;
  /** The two people, as numbers of their profiles. The first one begins. */
  readonly players: readonly [number, number];
  /** The queens they serve, undefined for a random one. */
  readonly queens: readonly [number | undefined, number | undefined];
  /** Landscape 0..27, undefined for a random one. */
  readonly map?: number;
  /** The rules of the options page (P8.5ha); then `mode` is the one they give (Taktik or Strategie). */
  readonly own?: OwnRules;
}

const HOTSEAT_LEVEL = TURN_MIN_LEVEL_EXCLUSIVE + 1;
/** A person gets the weapon limit that the free play gives a computer castle of this level (0x42a490). */
const LIKE_A_PERSON = 1;

type FreeChoice = Extract<Choice, { kind: 'free' }>;

/** The match of a HotSeat choice; `free` plans a free match. */
export async function hotSeatPlan(choice: HotSeatChoice, free: (choice: FreeChoice) => Promise<LevelPlan>): Promise<LevelPlan> {
  const { mode, map, queens: [queen, rivalQueen], own } = choice;
  const plan = own
    ? await free({ kind: 'free', mode: ownMode(own), enemies: 1, cpuLevel: 0, own: hotSeatRules(own, choice.queens), ...(map !== undefined && { map }) })
    : await free({
      kind: 'free', mode, enemies: 1, cpuLevel: LIKE_A_PERSON,
      ...(map !== undefined && { map }), ...(queen !== undefined && { queen }), ...(rivalQueen !== undefined && { rivalQueen }),
    });
  const records = plan.rules.goals.records.map((rec) => ({ ...rec, cpuLevel: rec.cpuLevel.map(() => 0) }));
  return {
    ...plan, choice,
    castles: plan.castles.map((castle) => ({ ...castle, level: 0, kind: 0, limitMinutes: records[0]!.loseMinutes })),
    rules: { ...plan.rules, goals: { chapter: TURN_CHAPTER, level: HOTSEAT_LEVEL, records } },
  };
}

/** What ends a HotSeat match, for the person on turn. */
export const hotSeatGoals = (mode: Mode): { win: string[]; lose: string[] } => (mode === 0
  ? { win: ['Destroy every weapon of the other player.'], lose: ['You lose your last weapon.'] }
  : { win: ["Destroy the other player's palace."], lose: ['Your palace falls.'] });

/** Names of the two people; a profile that is gone has a plain one. */
export function playerNames(store: KeyValue, players: readonly number[]): string[] {
  const { list } = loadProfiles(store);
  return players.map((p, i) => list[p]?.name ?? `Player ${i + 1}`);
}

/** Query of the battle page. It holds the numbers of the profiles, not the names. */
export function hotSeatQuery({ mode, players, queens, map, own }: HotSeatChoice): string {
  const q = new URLSearchParams({ hotseat: String(mode), players: players.join('_') });
  queens.forEach((queen, i) => { if (queen !== undefined) q.set(`queen${i + 1}`, String(queen)); });
  if (map !== undefined) q.set('map', String(map));
  if (own) {
    const { rules, players: rulePlayers } = ownQuery(hotSeatRules(own, queens));
    q.set('rules', rules);
    q.set('rulePlayers', rulePlayers);
  }
  return q.toString();
}

export function parseHotSeat(q: URLSearchParams): HotSeatChoice | undefined {
  const number = (text: string | null | undefined, limit: number): number | undefined =>
    (text && /^\d+$/.test(text) && Number(text) < limit ? Number(text) : undefined);
  const mode = number(q.get('hotseat'), FREE_CHAPTER_LEVELS.length);
  const [first, second, ...more] = (q.get('players') ?? '').split('_').map((p) => number(p, PROFILE_SLOTS));
  if (mode === undefined || first === undefined || second === undefined || first === second || more.length > 0) return undefined;
  const map = number(q.get('map'), FREE_MAPS.length);
  const queens: [number | undefined, number | undefined] = [number(q.get('queen1'), 4), number(q.get('queen2'), 4)];
  const own = q.has('rules') ? parseOwn(q.get('rules')!, q.get('rulePlayers') ?? '', true) : undefined;
  if (q.has('rules') && (own === undefined || ownMode(own) !== mode)) return undefined;
  return {
    kind: 'hotseat', mode: mode as Mode, players: [first, second], queens,
    ...(map !== undefined && { map }), ...(own && { own: hotSeatRules(own, queens) }),
  };
}
