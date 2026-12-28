// The options of the scenario tab "Frei" (P8.5fb; notes/P8.5fb-own-rules-page.md): what a player can set (0x46c910, 0x46cc30), which
// switches pull others along (0x46cef0), the two presets (0x466a20, 0x466bb0) and the level record they make
// (0x49d9f0, 0x477f30). Pure functions; the page is ui/ownRulesPanel.ts.

import { limitBits, type Mode } from './freePlay.js';
import { PALACE_BIT, SIDES, type LevelRecord } from './levelRecord.js';

/** Switches in the order of the bits in a link. */
export const SWITCHES = [
  'treasury', 'mason', 'smithy', 'genius', 'tower', 'repair', 'build', 'magic', 'research', 'zeppelin', 'queenWeapon', 'superweapon',
  'day', 'peaceAtNight', 'restAtNight',
] as const;
export type Switch = (typeof SWITCHES)[number];

/** Numbers that a click changes by one step, each with its values from low to high. */
const steps = (last: number, step = 1): number[] => Array.from({ length: last / step + 1 }, (_, i) => i * step);
export const VALUES = {
  catapults: steps(5), cannons: steps(5), farms: steps(12), farmPeople: steps(10), gold: steps(20000, 500), peace: steps(5),
  /** Minutes until nobody may build or repair any more; 240 is as good as never. */
  suddenDeath: [5, 10, 15, 20, 30, 45, 60, 240],
  windStrength: steps(8), windChange: steps(5),
} as const satisfies Record<string, readonly number[]>;
export type Amount = keyof typeof VALUES;
const AMOUNTS = Object.keys(VALUES) as Amount[];
export const NEVER = 240;
/** Most weapons at the start, both kinds together (0x46c951). */
export const START_WEAPONS = 8;
/** More start gold than this needs a Schatzkammer (0x46ca2e, 0x46cf3a). */
export const GOLD_WITHOUT_TREASURY = 2000;

export interface OwnPlayer {
  /** 0 for the person, else 1..10. */
  readonly level: number;
  /** 0..3, undefined for a random one. */
  readonly queen?: number;
  /** 0..3; castles of one team are allies. */
  readonly team: number;
  /** Start gold and income in halves: 2 is the normal amount, 6 three times as much (table 0x536a50). */
  readonly money: number;
}
export const TEAMS = 4;
export const MONEY = [2, 3, 4, 5, 6] as const;
const TOP_LEVEL = 10;

export type OwnRules = Readonly<Record<Switch, boolean>> & Readonly<Record<Amount, number>> & {
  /** 0 Taktik, 1 Strategie: decides the start castles. */
  readonly preset: 0 | 1;
  /** The person first, then one to three computer castles. */
  readonly players: readonly OwnPlayer[];
};

export const DEFAULT_PLAYERS: readonly OwnPlayer[] = [{ level: 0, team: 0, money: 2 }, { level: 5, team: 1, money: 2 }];
/** Two people on one device (P8.5ha): both castles are persons, in different teams; each has a money factor of its own. */
export const HOTSEAT_PLAYERS: readonly OwnPlayer[] = [{ level: 0, team: 0, money: 2 }, { level: 0, team: 1, money: 2 }];

/** The rules of a HotSeat match by own rules: the two people, their money and their realms (undefined: random). */
export const hotSeatRules = (r: OwnRules, queens: readonly [number | undefined, number | undefined]): OwnRules => ({
  ...r, players: HOTSEAT_PLAYERS.map((p, i) => ({
    ...p, money: r.players[i]?.money ?? p.money, ...(queens[i] !== undefined && { queen: queens[i] }),
  })),
});

/** What the tab shows after a choice of the preset. */
export function presetRules(preset: 0 | 1, players: readonly OwnPlayer[] = DEFAULT_PLAYERS): OwnRules {
  const taktik = preset === 0;
  return {
    preset, players,
    treasury: taktik, mason: true, smithy: taktik, genius: false, tower: false,
    repair: true, build: true, magic: true, research: true, zeppelin: true, queenWeapon: true, superweapon: true,
    day: true, peaceAtNight: false, restAtNight: false,
    catapults: taktik ? 0 : 1, cannons: taktik ? 1 : 0, farms: taktik ? 6 : 3, farmPeople: 5, gold: taktik ? 1500 : 500,
    peace: 0, suddenDeath: NEVER, windStrength: 0, windChange: 0,
  };
}

/** Turns a switch, with everything the game changes along with it (0x46cef0). */
export function toggled(rules: OwnRules, name: Switch): OwnRules {
  const r = { ...rules, [name]: !rules[name] };
  const on = r[name];
  switch (name) {
    case 'treasury':
      if (!on) r.gold = Math.min(r.gold, GOLD_WITHOUT_TREASURY);
      break;
    case 'mason':
      if (!on && r.repair) r.build = true;
      break;
    case 'genius':
      if (on) r.research = true;
      else if (!r.build) r.research = r.zeppelin = r.queenWeapon = r.superweapon = false;
      break;
    case 'tower':
      if (on) r.magic = true;
      else if (!r.build) r.magic = false;
      break;
    case 'repair':
      if (on && !r.build) r.mason = true;
      break;
    case 'build':
      if (on) break;
      if (r.repair) r.mason = true;
      if (r.magic) r.tower = true;
      if (r.research) r.genius = true;
      break;
    case 'magic':
      if (!on) r.tower = false;
      else if (!r.build) r.tower = true;
      break;
    case 'research':
      if (!on) r.genius = r.zeppelin = r.queenWeapon = r.superweapon = false;
      else if (!r.build) r.genius = true;
      break;
    case 'zeppelin':
    case 'queenWeapon':
    case 'superweapon':
      if (on && !r.research) {
        r.research = true;
        if (!r.build) r.genius = true;
      }
      // The game looks at the repairs here, not at the building (0x46d130, 0x46d410, 0x46d49a).
      if (r.research && !r.repair) r.genius = true;
      if (name === 'queenWeapon' && !on) r.superweapon = false;
      if (name === 'superweapon' && on) r.queenWeapon = true;
      break;
    case 'day':
      if (!on) r.peaceAtNight = r.restAtNight = false;
      break;
    case 'peaceAtNight':
      if (on) { r.day = true; r.restAtNight = false; }
      break;
    case 'restAtNight':
      if (on) { r.day = true; r.peaceAtNight = false; }
      break;
    case 'smithy':
      break;
  }
  return r;
}

/** One step up or down; the same rules at an end or when the start weapons are full. */
export function stepped(rules: OwnRules, name: Amount, by: 1 | -1): OwnRules {
  const values: readonly number[] = VALUES[name];
  const next = values[values.indexOf(rules[name]) + by];
  if (next === undefined) return rules;
  const r = { ...rules, [name]: next };
  if (r.catapults + r.cannons > START_WEAPONS) return rules;
  if (r.gold > GOLD_WITHOUT_TREASURY) r.treasury = true;
  return r;
}

/** Why a match cannot start with these players, or undefined. */
export function playersProblem(players: readonly OwnPlayer[]): string | undefined {
  if (players.length < 2 || players.length > SIDES) return 'Choose one to three computer castles.';
  return new Set(players.map((p) => p.team)).size < 2 ? 'All castles are in one team. Put one in another team.' : undefined;
}

/** Whether the page could have made these rules: a match of computer castles, or with `hotSeat` two persons (P8.5ha). */
function sound(r: OwnRules, hotSeat: boolean): boolean {
  return r.catapults + r.cannons <= START_WEAPONS && (r.gold <= GOLD_WITHOUT_TREASURY || r.treasury)
    && (r.research || !(r.genius || r.zeppelin || r.queenWeapon || r.superweapon)) && (r.queenWeapon || !r.superweapon)
    && (r.magic || !r.tower) && (r.day || !(r.peaceAtNight || r.restAtNight)) && !(r.peaceAtNight && r.restAtNight)
    && (r.build || ((r.mason || !r.repair) && (r.tower || !r.magic) && (r.genius || !r.research)))
    && (hotSeat
      ? r.players.length === 2 && r.players.every((p) => p.level === 0) && r.players[0]!.team !== r.players[1]!.team
      : r.players[0]?.level === 0 && r.players.slice(1).every((p) => p.level > 0) && playersProblem(r.players) === undefined);
}

// ---- links and storage ----

/** `rules` and `players` of the battle page's link: numbers with dashes between them, players with dots. */
export function ownQuery(r: OwnRules): { rules: string; players: string } {
  const bits = SWITCHES.reduce((mask, name, i) => (r[name] ? mask | (1 << i) : mask), 0);
  return {
    rules: [r.preset, bits, ...AMOUNTS.map((name) => VALUES[name].indexOf(r[name] as never))].join('-'),
    players: r.players.map((p) => [p.level, p.queen === undefined ? 0 : p.queen + 1, p.team, p.money].join('-')).join('.'),
  };
}

const numbers = (text: string): number[] => text.split('-').map((n) => (/^\d{1,5}$/.test(n) ? Number(n) : NaN));

/** Reads the two texts back; undefined for anything the page could not have made. `hotSeat` reads the options of HotSeat. */
export function parseOwn(rules: string, players: string, hotSeat = false): OwnRules | undefined {
  const [preset, bits, ...at] = numbers(rules);
  if ((preset !== 0 && preset !== 1) || !(bits! < 1 << SWITCHES.length) || at.length !== AMOUNTS.length) return undefined;
  const amounts = AMOUNTS.map((name, i) => VALUES[name][at[i]!]);
  if (amounts.some((v) => v === undefined)) return undefined;
  const list: OwnPlayer[] = [];
  for (const text of players.split('.')) {
    const [level, queen, team, money, ...more] = numbers(text);
    if (more.length > 0 || !(level! <= TOP_LEVEL && queen! <= SIDES && team! < TEAMS && MONEY.includes(money as never))) return undefined;
    list.push({ level: level!, team: team!, money: money!, ...(queen! > 0 && { queen: queen! - 1 }) });
  }
  const r = {
    preset, players: list,
    ...Object.fromEntries(SWITCHES.map((name, i) => [name, ((bits! >> i) & 1) === 1])),
    ...Object.fromEntries(AMOUNTS.map((name, i) => [name, amounts[i]])),
  } as unknown as OwnRules;
  return sound(r, hotSeat) ? r : undefined;
}

// ---- the match ----

/** Mode whose record, start castles and par time the rules go by (0x465d00). */
export const ownMode = (r: OwnRules): Mode => (r.preset === 0 ? 2 : 3);

/** Buildings and weapons at the start, the same for every castle (0x4810d4). */
export const ownAllowance = (r: OwnRules): Map<number, number> => new Map([
  [0x12, r.farms], [0x14, Number(r.mason)], [0x16, Number(r.smithy)], [0x18, Number(r.treasury)], [0x1a, Number(r.genius)],
  [0x1b, Number(r.tower)], [0x22, r.catapults], [0x2e, r.cannons],
]);

/** Masks of the record: +0x134 buildings, +0xcc weapons, +0xb4 research, +0xdc spells. */
const BUILDINGS = 0x137c3fff, MAGIC_TOWER = 1 << 27, GENIUS = 1 << 26;
const WEAPONS = 0x3f81f, AIR_WEAPONS = 0x40600, SUPERWEAPON = 0x80000;
const RESEARCH = 0xf166e, AIR_RESEARCH = 0x101, SUPERWEAPON_RESEARCH = 0x10;
const QUEEN_RESEARCH = [0x2000, 0x800, 0x4000, 0x8000] as const;
const SPELLS = 0x37f, QUEEN_SPELL = 0x1000;
/** The shot delay of a side counts in tens of seconds (0x49de6c). */
const DELAY_PER_MINUTE = 6;

/**
 * The record of a match by own rules. `rec` is the record of the preset with map, sides, start castles and queens filled in.
 * `slots` are the sides of the players in their order.
 */
export function ownRecord(r: OwnRules, rec: LevelRecord, slots: readonly number[]): LevelRecord {
  const per = <T>(empty: T, f: (player: OwnPlayer, side: number) => T): T[] =>
    Array.from({ length: SIDES }, (_, side) => {
      const player = r.players[slots.indexOf(side)];
      return player === undefined ? empty : f(player, side);
    });
  const foes = per(0, ({ team }) => slots.reduce((mask, side, i) => (r.players[i]!.team === team ? mask : mask | (1 << side)), 0));
  const buildings = r.build ? BUILDINGS | (r.magic ? MAGIC_TOWER : 0) | (r.research ? GENIUS : 0) : 0;
  const weapons = r.build ? WEAPONS | (r.zeppelin ? AIR_WEAPONS : 0) | (r.superweapon ? SUPERWEAPON : 0) : 0;
  const bits = ({ level }: OwnPlayer): number => limitBits(ownMode(r), level, r.catapults + r.cannons);
  const research = (r.research ? RESEARCH : 0) | (r.zeppelin ? AIR_RESEARCH : 0) | (r.superweapon ? SUPERWEAPON_RESEARCH : 0);
  const night = { dayTime: r.day ? 0 : 2, peaceAtNight: r.peaceAtNight, nightWork: !r.restAtNight };
  return {
    ...rec,
    ...night,
    team: per(0, (p) => p.team),
    cpuLevel: per(0, (p) => p.level),
    attack: per(0, (_, side) => rec.attack[side]! | foes[side]!),
    enemies: per(0, (_, side) => rec.enemies[side]! | foes[side]!),
    keep: per(0, () => PALACE_BIT),
    // 0x477f30 cuts to the whole number.
    startGold: per(0, (p) => (r.gold * p.money) >> 1),
    incomeFactor: per(0, (p, side) => (rec.incomeFactor[side]! * p.money) >> 1),
    farmPeople: r.farmPeople,
    buildAllowed: per(0, () => buildings),
    weaponsAllowed: per(0, () => weapons),
    spellsAllowed: per(0, (_, side) => (r.magic ? SPELLS | (QUEEN_SPELL << rec.queen[side]!) : 0)),
    researchAllowed: per(0, (p, side) => research | (r.queenWeapon ? QUEEN_RESEARCH[rec.queen[side]! & 3]! : 0) | bits(p)),
    research: per(0, bits),
    wallMinutes: r.build ? r.suddenDeath : 0,
    buildMinutes: r.build ? r.suddenDeath : 0,
    repairMinutes: r.repair ? r.suddenDeath : 0,
    truceMinutes: r.peace,
    attackStart: per(0, () => r.peace * DELAY_PER_MINUTE),
    wind: { ...rec.wind, strength: r.windStrength, change: r.windChange },
  };
}
