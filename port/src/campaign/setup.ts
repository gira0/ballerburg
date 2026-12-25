// Turns a campaign mission or a free-play choice into the castles and rules of a match (P8.5fa;
// notes/P8.5fa-play-missions-and-modes.md): 0x42d600 the player kinds, 0x4a0510 the start values, 0x42a080 and
// 0x42a490 the free play. The numbers come from the user's own level records, plateau lists and start cells; only
// the code's own rules are here. The human is always castle 0 of the match; `side` keeps the slot of the record.

import type { CastleDoc, CastleStart } from '../castles.js';
import { matchGravity } from '../aim.js';
import { START_TAX } from '../sim/economy.js';
import { TYPE_FARM, type CastleSetup, type SimRules } from '../sim/state.js';
import { isWeapon } from '../sim/tables.js';
import { allowance, limitBits, moneyFactor, msvcRand, plateauIndex, plateauWords, thinPlateau, type Mode, type Slot } from './freePlay.js';
import { hotSeatPlan, hotSeatQuery, parseHotSeat, type HotSeatChoice } from './hotSeat.js';
import { FREE_CHAPTER, TUTORIAL_CHAPTER } from './goals.js';
import { ownAllowance, ownMode, ownQuery, ownRecord, parseOwn, type OwnRules } from './ownRules.js';
import { FREE_CREST, NO_PLATEAU, PALACE_BIT, SIDES, parseLevelRecord, type LevelRecord } from './levelRecord.js';
import { recordName, stageCount, type Mission } from './missions.js';
import { freeRecordFile, missionFiles, plateauFile } from './userRecords.js';

/** What the player chose in the menu. */
export type Choice =
  | { readonly kind: 'mission'; readonly mission: Mission }
  /** Tutorial 1..3 (tutorial.ts). */
  | { readonly kind: 'tutorial'; readonly tutorial: number }
  | HotSeatChoice
  | {
    readonly kind: 'free'; readonly mode: Mode;
    /** 1..3 computer castles, all of one team. */
    readonly enemies: number;
    /** Their level, 1..10. */
    readonly cpuLevel: number;
    /** Landscape 0..27, undefined for a random one. */
    readonly map?: number;
    /** The queen the player serves (Wald, Wüste, Eis, Vulkan), undefined for a random one. */
    readonly queen?: number;
    /** The queen of the first opponent, undefined for a random one. */
    readonly rivalQueen?: number;
    /** The rules of the tab Frei; they decide mode, enemies, level and queen as well (ownRules.ts). */
    readonly own?: OwnRules;
  };

/** The user's own files that a level needs. */
export interface LevelSource {
  /** Record name to path (userRecords.ts entryFiles). */
  readonly files: ReadonlyMap<string, string>;
  read(path: string): Promise<Uint8Array>;
  /** castles.json with the start cells of every landscape. */
  readonly castles: CastleDoc;
}

/** Everything a match on a chosen level starts with. */
export interface LevelPlan {
  readonly choice: Choice;
  /** Number of the landscape, 0..27. */
  readonly map: number;
  readonly gravity: number;
  readonly rules: SimRules & { readonly goals: NonNullable<SimRules['goals']> };
  /** The human first, then the other sides in the order of their slots. */
  readonly castles: readonly CastleSetup[];
}

/** Player kind of a record's character (table 0x5192bc, used by 0x42d600 after a record is read). */
const KIND_OF: readonly number[] = [0, 2, 0, 0, 1, 0, 0, 0];
export const kindOf = (character: number): number => KIND_OF[character] ?? 0;

/** Most weapons of a castle, from the bits its research word has at the start (0x4a0d95). */
export function weaponCapOf(research: number): number {
  if (research & 0x80000) return 8;
  if (research & 0x40000) return 6;
  if (research & 0x20000) return 4;
  return research & 0x10000 ? 3 : 2;
}

/** A limit of 200 and more is 199 (0x4a0510). */
const buildingLimit = (rec: LevelRecord): number => Math.min(rec.buildingLimit, 199);

type Piece = readonly [number, number, number];
const piecesOf = (slots: readonly Slot[]): Piece[] => slots.map(({ id, x, y }) => [id, x, y]);
const listed = (words: readonly number[]): Piece[] => words.map((w) => [(w >>> 16) & 0x3f, (w >>> 10) & 0x1f, (w >>> 4) & 0x1f]);

function startOf(doc: CastleDoc, map: number, player: number): CastleStart {
  const castle = doc.levels.find((l) => l.level === map)?.castles.find((c) => c.player === player);
  if (castle?.col === undefined || castle.row === undefined) throw new RangeError(`no start cell for castle ${player} on level ${map}`);
  return { col: castle.col, row: castle.row, type: castle.type };
}

const withHumanFirst = (human: number, present: readonly boolean[]): number[] =>
  [human, ...present.flatMap((there, i) => (there && i !== human ? [i] : []))];

function setupOf(rec: LevelRecord, side: number, start: CastleStart, pieces: readonly Piece[], kind: number): CastleSetup {
  const research = rec.research[side]!;
  return {
    start, pieces, side, kind, research,
    level: side === rec.human ? 0 : rec.cpuLevel[side]!,
    gold: rec.startGold[side]!,
    income: rec.incomeFactor[side]!,
    people: rec.startPeople[side]!,
    tax: START_TAX,
    weaponCap: weaponCapOf(research),
  };
}

async function plateau(source: LevelSource, index: number): Promise<number[]> {
  const path = plateauFile(source.files, index);
  if (path === undefined) throw new Error(`The start castle ${index} is not in the folder.`);
  return plateauWords(await source.read(path));
}

async function planMission(choice: Extract<Choice, { kind: 'mission' }>, source: LevelSource): Promise<LevelPlan> {
  const { chapter, level } = choice.mission;
  const paths = missionFiles(source.files, choice.mission);
  if (paths === null) throw new Error(`The level records of mission ${chapter}.${level} are not in the folder.`);
  const records = await Promise.all(paths.map(async (p) => parseLevelRecord(await source.read(p))));
  if (records.length !== stageCount(choice.mission)) throw new Error('a stage is missing');
  return planRecords(choice, source, chapter, level, records);
}

/** The game sets up a tutorial like a mission, from the one record Lv6_<tutorial>_1 (0x40dac8). */
async function planTutorial(choice: Extract<Choice, { kind: 'tutorial' }>, source: LevelSource): Promise<LevelPlan> {
  const path = source.files.get(recordName(TUTORIAL_CHAPTER, choice.tutorial, 1));
  if (path === undefined) throw new Error('The level record of this tutorial is not in the folder.');
  return planRecords(choice, source, TUTORIAL_CHAPTER, choice.tutorial, [parseLevelRecord(await source.read(path))]);
}

async function planRecords(
  choice: Choice, source: LevelSource, chapter: number, level: number, records: readonly LevelRecord[],
): Promise<LevelPlan> {
  const first = records[0]!;
  const castles = await Promise.all(withHumanFirst(first.human, first.present).map(async (side) => setupOf(
    first, side, startOf(source.castles, first.map, side), listed(await plateau(source, first.plateau[side]!)),
    kindOf(first.character[side]!),
  )));
  return {
    choice, map: first.map, gravity: first.gravity, castles,
    rules: { action: false, buildingLimit: buildingLimit(first), goals: { chapter, level, records } },
  };
}

// ---- free play ----

/** Landscapes of the menu's list, in its order (0x534efc), and the ones a random draw takes (0x5192a8). */
export const FREE_MAPS: readonly number[] = [
  0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 21, 22, 23, 24, 25, 26, 6, 13, 20, 27,
];
const RANDOM_MAPS: readonly number[] = [0, 1, 2, 3, 10, 12, 14, 15, 16, 19, 21, 24, 25, 6, 13, 20, 27];

export const CPU_LEVELS = 10;
const MAGIC_TOWER = 1 << 27;
/** Spell mask of the last of several computer castles (0x42a080). */
const LAST_CPU_SPELLS = 4;

/** Draws slot numbers in a random order. The game draws one of the 24 orders of its table 0x536544. */
function shuffledSlots(draw: number): number[] {
  const left = [0, 1, 2, 3];
  const out: number[] = [];
  for (let n = SIDES, k = draw % 24; n > 0; n--) {
    const block = [1, 1, 2, 6][n - 1]!;
    out.push(...left.splice(Math.floor(k / block), 1));
    k %= block;
  }
  return out;
}

/** The landscape of a free-play match: the chosen one or a random one. */
export const freeMap = (choice: Extract<Choice, { kind: 'free' }>, draw: number): number =>
  choice.map ?? RANDOM_MAPS[draw % RANDOM_MAPS.length]!;

async function planFree(choice: Extract<Choice, { kind: 'free' }>, source: LevelSource, seed: number): Promise<LevelPlan> {
  const { mode, enemies, cpuLevel, own } = choice;
  const rand = msvcRand(seed);
  const path = freeRecordFile(source.files, mode);
  if (path === undefined) throw new Error('The level record of this mode is not in the folder.');
  const base = parseLevelRecord(await source.read(path));
  const map = freeMap(choice, rand());
  const slots = shuffledSlots(rand()).slice(0, enemies + 1);
  const human = slots[0]!;
  const last = enemies > 1 ? slots.at(-1)! : -1;
  const factor = own ? 1 : moneyFactor(mode, enemies);
  const per = <T>(f: (side: number) => T): T[] => Array.from({ length: SIDES }, (_, side) => f(side));
  const present = per((side) => slots.includes(side));
  const wanted = own ? own.players.map((p) => p.queen) : [choice.queen, choice.rivalQueen];
  const queens = per((side) => wanted[slots.indexOf(side)] ?? rand() & 3);
  const lists = per((side) => (present[side] ? plateauIndex(mode, rand()) : NO_PLATEAU));
  const kinds = per(() => rand() % 3);
  const gravity = matchGravity(rand());
  const pieces: Piece[][] = [];
  for (const side of slots) {
    pieces[side] = piecesOf(thinPlateau(await plateau(source, lists[side]!), mode, own ? ownAllowance(own) : allowance(mode, enemies, side !== human), rand, queens[side]));
  }
  // The game writes its choices into the record and starts the level from there; so does the port.
  const money = (values: readonly number[]) => per((side) => Math.trunc(values[side]! * (side === human ? factor : 1)));
  const foes = per((side) => slots.reduce((mask, other) => ((side === human) === (other === human) ? mask : mask | (1 << other)), 0));
  const byMode: LevelRecord = {
    ...base,
    map, human, gravity, present, plateau: lists,
    queen: queens,
    // In the order the slots were drawn, the human first (0x42a1d9).
    crest: per((side) => FREE_CREST + Math.max(0, slots.indexOf(side))),
    cpuLevel: per((side) => (side === human || !present[side] ? 0 : cpuLevel)),
    team: per((side) => (side === human ? 0 : 1)),
    // These masks are empty in the records (inferred: the game fills them from the teams).
    attack: foes,
    enemies: foes,
    keepPalaces: 1 << human,
    keep: per((side) => (mode > 0 && present[side] ? PALACE_BIT : 0)),
    startGold: money(base.startGold),
    incomeFactor: money(base.incomeFactor),
    buildAllowed: per((side) => (base.buildAllowed[queens[side]!]! & (side === last ? ~MAGIC_TOWER : ~0)) >>> 0),
    weaponsAllowed: per((side) => base.weaponsAllowed[queens[side]!]!),
    spellsAllowed: per((side) => (side === last ? LAST_CPU_SPELLS : base.spellsAllowed[queens[side]!]!)),
    researchAllowed: per((side) => base.researchAllowed[queens[side]!]!),
    research: per((side) => (base.research[queens[side]!]!
      | limitBits(mode, side === human ? 0 : cpuLevel, pieces[side]?.filter(([type]) => isWeapon(type)).length ?? 0)) >>> 0),
  };
  const farms = per((side) => pieces[side]?.filter(([type]) => type === TYPE_FARM).length ?? 0);
  const rec = own ? ownRecord(own, byMode, slots, farms) : byMode;
  return {
    choice, map, gravity,
    castles: withHumanFirst(human, present).map((side) => setupOf(rec, side, startOf(source.castles, map, side), pieces[side]!, kinds[side]!)),
    rules: {
      action: mode === 0, buildingLimit: buildingLimit(rec),
      goals: { chapter: FREE_CHAPTER, level: mode + 1, records: [rec] },
    },
  };
}

/** Reads the user's files of the chosen level and sets up its match. `seed` decides the draws of the free play. */
export const planLevel = (choice: Choice, source: LevelSource, seed: number): Promise<LevelPlan> =>
  (choice.kind === 'mission' ? planMission(choice, source)
    : choice.kind === 'tutorial' ? planTutorial(choice, source)
    : choice.kind === 'hotseat' ? hotSeatPlan(choice, (free) => planFree(free, source, seed)) : planFree(choice, source, seed));

/** The choice of a match by own rules. */
export const ownChoice = (own: OwnRules, map?: number): Choice => ({
  kind: 'free', mode: ownMode(own), enemies: own.players.length - 1, cpuLevel: own.players[1]!.level, own, ...(map !== undefined && { map }),
});

// ---- the choice in a link ----

/** Query of the battle page for a choice, for example `mission=1_3` or `mode=2&enemies=3&cpu=5`. */
export function choiceQuery(c: Choice): string {
  if (c.kind === 'mission') return `mission=${c.mission.chapter}_${c.mission.level}`;
  if (c.kind === 'tutorial') return `tutorial=${c.tutorial}`;
  if (c.kind === 'hotseat') return hotSeatQuery(c);
  if (c.own) return new URLSearchParams({ ...ownQuery(c.own), ...(c.map !== undefined && { map: String(c.map) }) }).toString();
  const q = new URLSearchParams({ mode: String(c.mode), enemies: String(c.enemies), cpu: String(c.cpuLevel) });
  if (c.map !== undefined) q.set('map', String(c.map));
  if (c.queen !== undefined) q.set('queen', String(c.queen));
  return q.toString();
}

/** Reads a choice back, or undefined when the link has none or a broken one. */
export function parseChoice(search: string): Choice | undefined {
  const q = new URLSearchParams(search);
  const mission = /^([1-4])_([1-8])$/.exec(q.get('mission') ?? '');
  if (mission) return { kind: 'mission', mission: { chapter: Number(mission[1]), level: Number(mission[2]) } };
  const tutorial = /^[1-3]$/.exec(q.get('tutorial') ?? '');
  if (tutorial) return { kind: 'tutorial', tutorial: Number(tutorial[0]) };
  if (q.has('hotseat')) return parseHotSeat(q);
  const within = (name: string, low: number, high: number): number | undefined => {
    const text = q.get(name) ?? '';
    const n = Number(text);
    return /^\d+$/.test(text) && n >= low && n <= high ? n : undefined;
  };
  const chosenMap = within('map', 0, FREE_MAPS.length - 1);
  if (q.has('rules')) {
    const own = parseOwn(q.get('rules')!, q.get('players') ?? '');
    return own && ownChoice(own, chosenMap);
  }
  const mode = within('mode', 0, 3), enemies = within('enemies', 1, 3), cpuLevel = within('cpu', 1, CPU_LEVELS);
  if (mode === undefined || enemies === undefined || cpuLevel === undefined) return undefined;
  const map = chosenMap, queen = within('queen', 0, 3);
  return {
    kind: 'free', mode: mode as Mode, enemies, cpuLevel,
    ...(map !== undefined && { map }), ...(queen !== undefined && { queen }),
  };
}
