// Turns a campaign mission or a free-play choice into the castles and rules of a match (P8.5fa;
// notes/P8.5fa-play-missions-and-modes.md): 0x42d600 the player kinds, 0x4a0510 the start values, 0x42a080 and
// 0x42a490 the free play. The numbers come from the user's own level records, plateau lists and start cells; only
// the code's own rules are here. The human is always castle 0 of the match; `side` keeps the slot of the record.

import type { CastleDoc, CastleStart } from '../castles.js';
import { matchGravity } from '../aim.js';
import { START_TAX } from '../sim/economy.js';
import { TYPE_FARM, type CastleSetup, type SimRules } from '../sim/state.js';
import { allowance, limitBits, moneyFactor, msvcRand, placementOrder, plateauIndex, plateauWords, thinPlateau, type Mode, type Piece } from './freePlay.js';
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

/** Rain, which every castle may cast, and the Katapult, which a castle that knows the Doppelkatapult no longer builds. */
const RAIN = 4, CATAPULT = 1, DOUBLE_CATAPULT = 0x400;

/** What the game writes into the records of a level when it starts (0x4a0510): the building limit is at most 199. */
function atStart(records: readonly LevelRecord[]): LevelRecord[] {
  return records.map((rec, stage) => ({
    ...rec,
    spellsAllowed: rec.spellsAllowed.map((mask) => (mask | RAIN) >>> 0),
    ...(stage === 0 && {
      buildingLimit: Math.min(rec.buildingLimit, 199),
      weaponsAllowed: rec.weaponsAllowed.map((mask, side) => (rec.research[side]! & DOUBLE_CATAPULT ? mask & 0xfffff & ~CATAPULT : mask)),
    }),
  }));
}

function startOf(doc: CastleDoc, map: number, player: number): CastleStart {
  const castle = doc.levels.find((l) => l.level === map)?.castles.find((c) => c.player === player);
  if (castle?.col === undefined || castle.row === undefined) throw new RangeError(`no start cell for castle ${player} on level ${map}`);
  return { col: castle.col, row: castle.row, type: castle.type };
}

const withHumanFirst = (human: number, present: readonly boolean[]): number[] =>
  [human, ...present.flatMap((there, i) => (there && i !== human ? [i] : []))];

/** `list` is the start castle's list. `settled`: the record's start people count, which they do in missions and the four modes (0x4a0707). */
function setupOf(rec: LevelRecord, side: number, start: CastleStart, list: readonly number[], kind: number, settled: boolean): CastleSetup {
  const research = rec.research[side]!;
  const weaponCap = weaponCapOf(research);
  const pieces: readonly Piece[] = placementOrder(list, weaponCap, rec.buildingLimit);
  const farms = pieces.filter(([type]) => type === TYPE_FARM).length;
  return {
    start, pieces, side, kind, research, weaponCap,
    level: side === rec.human ? 0 : rec.cpuLevel[side]!,
    gold: rec.startGold[side]!,
    income: rec.incomeFactor[side]!,
    // Every Bauernhaus of the start castle is finished like a new one and brings its people (0x4087fa), room or not.
    people: (settled ? rec.startPeople[side]! : 0) + farms * rec.farmPeople,
    tax: START_TAX,
    lastIndexFirst: true,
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
  choice: Choice, source: LevelSource, chapter: number, level: number, read: readonly LevelRecord[],
): Promise<LevelPlan> {
  const records = atStart(read);
  const first = records[0]!;
  const castles = await Promise.all(withHumanFirst(first.human, first.present).map(async (side) => setupOf(
    first, side, startOf(source.castles, first.map, side), await plateau(source, first.plateau[side]!),
    kindOf(first.character[side]!), chapter !== TUTORIAL_CHAPTER,
  )));
  return {
    choice, map: first.map, gravity: first.gravity, castles,
    rules: { action: false, buildingLimit: first.buildingLimit, goals: { chapter, level, records } },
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

/** One of the 24 orders of the four sides, as in the game's table 0x536544. */
function shuffledSlots(draw: number): number[] {
  const left = [0, 1, 2, 3];
  const out: number[] = [];
  for (let n = SIDES, k = draw % 24; n > 0; n--) {
    const block = [1, 1, 2, 6][n - 1]!;
    out.push(...left.splice(Math.floor(k / block), 1));
    k %= block;
  }
  return out.reverse();
}

/** The landscape of a free-play match: the chosen one or a random one. */
export const freeMap = (choice: Extract<Choice, { kind: 'free' }>, draw: number): number =>
  choice.map ?? RANDOM_MAPS[draw % RANDOM_MAPS.length]!;

/** Weapons a start castle is allowed, whether the list has room for them or not (0x2378ca4). */
const startWeapons = (allowed: ReadonlyMap<number, number>): number =>
  [...allowed].reduce((n, [type, count]) => n + (type >= 0x22 ? count : 0), 0);

async function planFree(choice: Extract<Choice, { kind: 'free' }>, source: LevelSource, seed: number): Promise<LevelPlan> {
  const { mode, enemies, cpuLevel, own } = choice;
  const rand = msvcRand(seed);
  const path = freeRecordFile(source.files, mode);
  if (path === undefined) throw new Error('The level record of this mode is not in the folder.');
  const base = parseLevelRecord(await source.read(path));
  const per = <T>(f: (side: number) => T): T[] => Array.from({ length: SIDES }, (_, side) => f(side));
  // Every draw has its place in the game's order: 0x42a080 for the modes, 0x49d9f0 for own rules.
  const drawnGravity = own && matchGravity(rand());
  const order = shuffledSlots(rand());
  const slots = order.slice(0, enemies + 1);
  const human = slots[0]!;
  const last = enemies > 1 ? slots.at(-1)! : -1;
  const factor = own ? 1 : moneyFactor(mode, enemies);
  const present = per((side) => slots.includes(side));
  const queens = per(() => 0), kinds = per(() => 0), lists = per(() => NO_PLATEAU);
  for (const [i, side] of slots.entries()) {
    queens[side] = (own ? own.players[i]!.queen : i === 0 ? choice.queen : i === 1 ? choice.rivalQueen : undefined) ?? rand() & 3;
    if (own) lists[side] = plateauIndex(mode, rand());
    else kinds[side] = i === 0 ? kindOf(base.character[side]!) : rand() % 3;
  }
  const map = choice.map ?? freeMap(choice, rand());
  const gravity = drawnGravity ?? matchGravity(rand());
  if (!own) {
    for (const [i, side] of order.entries()) {
      const list = plateauIndex(mode, rand());
      if (i <= enemies) lists[side] = list;
    }
  }
  const allowed = (side: number): Map<number, number> => (own ? ownAllowance(own) : allowance(mode, enemies, side !== human));
  const pieces: number[][] = per(() => []);
  for (const side of [...slots].sort()) {
    pieces[side] = thinPlateau(await plateau(source, lists[side]!), mode, allowed(side), rand, queens[side]);
  }
  // The page of own rules has no box for the character, so it is drawn, after all draws of the game.
  if (own) for (const side of slots) kinds[side] = rand() % 3;
  const bits = per((side) => limitBits(mode, side === human ? 0 : cpuLevel, startWeapons(allowed(side))));
  // The game writes its choices into the record and starts the level from there; so does the port.
  const money = (values: readonly number[]) => per((side) => Math.trunc(values[side]! * (side === human ? factor : 1)));
  // The masks of the record stay: for side 3 they have a bit that does nothing (0x4a1475). Own rules add their teams in ownRecord.
  const foes = per((side) => slots.reduce((mask, other) => ((side === human) === (other === human) ? mask : mask | (1 << other)), 0));
  const byMode: LevelRecord = {
    ...base,
    map, human, gravity, present, plateau: lists,
    queen: queens,
    // The computers in the order the slots were drawn (0x42a1d9); the human keeps the record's, by own rules theirs come first.
    crest: per((side) => (side === human && !own ? base.crest[side]! : FREE_CREST + Math.max(0, slots.indexOf(side)))),
    cpuLevel: per((side) => (side === human || !present[side] ? 0 : cpuLevel)),
    team: per((side) => (side === human ? 0 : 1)),
    attack: per((side) => base.attack[side]! | (own ? 0 : foes[side]!)),
    enemies: per((side) => base.enemies[side]! | (own ? 0 : foes[side]!)),
    // By own rules the palace counts through `keep`.
    keepPalaces: own ? base.keepPalaces : 1 << human,
    keep: per((side) => (mode > 0 && present[side] ? PALACE_BIT : 0)),
    startGold: money(base.startGold),
    incomeFactor: money(base.incomeFactor),
    buildAllowed: per((side) => (base.buildAllowed[queens[side]!]! & (side === last ? ~MAGIC_TOWER : ~0)) >>> 0),
    weaponsAllowed: per((side) => base.weaponsAllowed[queens[side]!]!),
    spellsAllowed: per((side) => (side === last ? LAST_CPU_SPELLS : base.spellsAllowed[queens[side]!]!)),
    // The steps of the weapon limit count as known and as allowed (0x42a490).
    researchAllowed: per((side) => (base.researchAllowed[queens[side]!]! | bits[side]!) >>> 0),
    research: per((side) => (base.research[queens[side]!]! | bits[side]!) >>> 0),
  };
  const [rec] = atStart([own ? ownRecord(own, byMode, slots) : byMode]) as [LevelRecord];
  return {
    choice, map, gravity,
    castles: withHumanFirst(human, present).map((side) => setupOf(rec, side, startOf(source.castles, map, side), pieces[side]!, kinds[side]!, own === undefined)),
    rules: {
      action: mode === 0, buildingLimit: rec.buildingLimit,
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
