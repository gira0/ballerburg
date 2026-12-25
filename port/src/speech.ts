// Which speech clip the cannonball carriers say in the browser match, and whether they say it at all
// (P8.4c, P8.4d; notes/P8.4c-match-speech.md, notes/P8.4d-match-speech-periodic.md). The lines of the missions, the Genie and
// the Magier are in speechCampaign.ts. Pure functions and one small state class: no DOM, no audio, no game bytes.
// The comment level and length of each clip are read from the user's own EXE, the clips from their Sound folder.

import { fullDurability } from './damage.js';
import { FIRST_EVENT_RECORD } from './talkingHead.js';

/** One speech event of the game: `variants` clips that follow each other, `id` is the id of the first. */
export interface SpeechEvent {
  id: number;
  name: string;
  variants: number;
  /** Folder of the speaker below Sound/Speech. */
  folder: string;
  /** A line cuts off a running one of lower priority: 1 the carriers, 2 Genie and Magier, 3 the campaign. */
  priority: number;
}

export const line = (id: number, name: string, variants: number, folder = 'kugelschlepper', priority = 1): SpeechEvent =>
  ({ id, name, variants, folder, priority });

/** Hint lines, looked at once a second (FUN_0042a6a0; notes/P5.6d-speech-triggers-loops.md section 1). */
export const HINTS = {
  fewPeople: line(165, 'H201', 4),
  noTreasury: line(169, 'H202', 2),
  fullPurse: line(171, 'H203', 2),
  zeppelin: line(173, 'H206', 2),
  noMason: line(175, 'H207', 2),
  noUpgrade: line(177, 'H208', 2),
  queenWeapon: line(179, 'H209', 2),
} as const;

/** Comparisons with a computer enemy: `behind` when it has more than twice as much, `ahead` when the player has. */
export const COMPARISONS = {
  people: { behind: line(297, 'C101', 2), ahead: line(306, 'C105', 2) },
  weapons: { behind: line(299, 'C102', 2), ahead: line(308, 'C106', 2) },
  research: { behind: line(301, 'C103', 2), ahead: line(310, 'C107', 2) },
  damage: { behind: line(303, 'C104', 3), ahead: line(312, 'C108', 2) },
} as const;

/** Idle chatter: one of them every second. */
export const CHATTER = {
  noShot: line(480, 'F201', 7),
  longMatch: line(487, 'F202', 3),
  calm: line(314, 'C203', 9),
  bored: line(490, 'F203', 9),
} as const;

/** The player's shot damages or destroys an enemy building (FUN_00403820: 0x403c62, 0x403e0a). */
export const ENEMY_DAMAGED = line(323, 'D201', 9);
export const ENEMY_ONE_SHOT = line(332, 'D203', 8);

/** What is said when a building falls. `onlyLast`: the line needs that no other building of the type is left. */
interface LossLine { line: SpeechEvent; onlyLast?: boolean; last?: SpeechEvent }

/** Enemy building lost (FUN_0042c5a0, first switch), by cell type. */
const ENEMY_BUILDINGS: Readonly<Record<number, LossLine>> = {
  0x0f: { line: line(413, 'D409', 2), onlyLast: true },
  0x10: { line: line(383, 'D312', 2) },
  0x11: { line: line(379, 'D311', 4) },
  0x12: { line: line(385, 'D401', 6), last: line(421, 'D502', 5) },
  0x13: { line: line(393, 'D404', 2), onlyLast: true },
  0x14: { line: line(395, 'D405', 7), onlyLast: true },
  0x15: { line: line(408, 'D408', 5), onlyLast: true },
  0x16: { line: line(402, 'D406', 2), onlyLast: true },
  0x18: { line: line(391, 'D402', 2) },
  0x19: { line: line(415, 'D410', 2), onlyLast: true },
  0x1b: { line: line(404, 'D407', 4), onlyLast: true },
  0x1c: { line: line(181, 'A403', 2) }, // the chance rule never lets this id pass
};

/** Own building lost (FUN_0042c5a0, second switch). */
const OWN_BUILDINGS: Readonly<Record<number, LossLine>> = {
  0x0f: { line: line(258, 'B307', 2) },
  0x11: { line: line(233, 'B212', 2) },
  0x12: { line: line(235, 'B301', 7), last: line(202, 'B102', 3) },
  0x13: { line: line(242, 'B302', 4) },
  0x14: { line: line(246, 'B303', 3) },
  0x15: { line: line(255, 'B306', 3) },
  0x16: { line: line(249, 'B304', 2) },
  0x18: { line: line(260, 'B308', 2) },
  0x19: { line: line(262, 'B309', 3) },
  0x1b: { line: line(251, 'B305', 4) },
  0x1c: { line: line(265, 'B310', 3) },
};

const D309 = line(371, 'D309', 4);
const D308 = line(366, 'D308', 5);
const D307 = line(363, 'D307', 3);
const D310 = line(375, 'D310', 4);
const D306 = line(360, 'D306', 3);
const B207 = line(217, 'B207', 4);
const B210 = line(229, 'B210', 2);
const B209 = line(225, 'B209', 4);
const B211 = line(231, 'B211', 2);

/** Asked before the line of a lost weapon while the owner's weapon counter is 0. */
const ENEMY_DISARMED = line(417, 'D501', 4);
const OWN_DISARMED = line(198, 'B101', 4);

/** Weapon lost, by cost id (FUN_0042c220). */
const ENEMY_WEAPONS: Readonly<Record<number, SpeechEvent>> = {
  0x22: D309, 0x23: D308, 0x24: D309, 0x25: D308, 0x26: line(347, 'D302', 3), 0x2b: D307, 0x2c: D307,
  0x2d: line(353, 'D304', 4), 0x2e: D310, 0x2f: D310, 0x30: D306, 0x31: line(344, 'D301', 3),
  0x32: line(350, 'D303', 3), 0x33: D306, 0x34: line(357, 'D305', 3),
};
const OWN_WEAPONS: Readonly<Record<number, SpeechEvent>> = {
  0x22: B207, 0x23: line(221, 'B208', 4), 0x24: B207, 0x25: line(215, 'B206', 2), 0x26: line(207, 'B202', 2),
  0x2b: B210, 0x2c: B210, 0x2d: line(211, 'B204', 2), 0x2e: B209, 0x2f: B209, 0x30: B211,
  0x31: line(205, 'B201', 2), 0x32: line(209, 'B203', 2), 0x33: B211, 0x34: line(213, 'B205', 2),
};

/** Every event of this module (for the check against the disc). */
export function speechEvents(): SpeechEvent[] {
  const all = [
    ENEMY_DAMAGED, ENEMY_ONE_SHOT, ENEMY_DISARMED, OWN_DISARMED, ...Object.values(ENEMY_WEAPONS), ...Object.values(OWN_WEAPONS),
    ...Object.values(HINTS), ...Object.values(CHATTER),
    ...Object.values(COMPARISONS).flatMap((c) => [c.behind, c.ahead]),
  ];
  for (const loss of [...Object.values(ENEMY_BUILDINGS), ...Object.values(OWN_BUILDINGS)]) {
    all.push(loss.line);
    if (loss.last) all.push(loss.last);
  }
  return [...new Map(all.map((e) => [e.id, e])).values()].sort((a, b) => a.id - b.id);
}

/**
 * The line for a lost building or weapon. `left` is what the game's counter of the lost building's type still holds
 * (types 0x0f share one counter). Weapons have a line whatever is left.
 */
export function lossLine(own: boolean, type: number, left: number): SpeechEvent | undefined {
  if (type >= 0x22) return (own ? OWN_WEAPONS : ENEMY_WEAPONS)[type];
  const loss = (own ? OWN_BUILDINGS : ENEMY_BUILDINGS)[type];
  if (loss === undefined || (loss.onlyLast && left > 0)) return undefined;
  return left === 0 && loss.last ? loss.last : loss.line;
}

/**
 * The line for an empty weapon counter (0x237f495) when a weapon falls. A weapon still counts itself then, so this is for
 * the gold transporter (type 0x35), which never counts (0x413fc1): it is shot down and its owner has no weapon. The other way
 * is a counter that is too low (removal.ts cancelActions).
 */
export const disarmedLine = (own: boolean, weaponsLeft: number): SpeechEvent | undefined =>
  (weaponsLeft > 0 ? undefined : own ? OWN_DISARMED : ENEMY_DISARMED);

/** The request for a hit of the player on an enemy building, made before any line about a lost one. */
export function hitSpeech(type: number, damage: number, removed: boolean): SpeechEvent | undefined {
  if (!removed) return type > 0x10 ? ENEMY_DAMAGED : undefined;
  // Damage of a removed cell is its whole remaining durability, so this means that it was undamaged.
  return damage === fullDurability(type) ? ENEMY_ONE_SHOT : undefined;
}

/** Highest comment level of the options slider (0x2399e07, 0..5), which is also the game's default. */
export const MAX_COMMENT_LEVEL = 5;
/** Action never goes above this level (0x42c104). */
export const ACTION_COMMENT_LEVEL = 4;

const IMAGE_BASE = 0x400000;
const EVENT_COUNT = 499;
/** Comment level of each id (notes/P5.7c-comment-gate.md). */
const LEVEL_TABLE = 0x536a58;
/** Sound records of 8 bytes; word 0 is the clip length in ticks (notes/P5.7f-speech-base-index.md). */
const RECORD_TABLE = 0x51a9d0;
export interface SpeechTables {
  level(id: number): number;
  /** Length in ticks of the clip `id` (event id + variant). */
  length(id: number): number;
}

/** Reads the speech tables from the bytes of the user's Ballerburg.exe; null when the file is too short. */
export function readSpeechTables(exe: Uint8Array): SpeechTables | null {
  const levels = LEVEL_TABLE - IMAGE_BASE;
  const records = RECORD_TABLE - IMAGE_BASE + FIRST_EVENT_RECORD * 8;
  if (exe.length < levels + EVENT_COUNT) return null;
  const view = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  return {
    level: (id) => view.getInt8(levels + id),
    length: (id) => view.getInt16(records + id * 8, true),
  };
}

/** Quiet time since the last line, in steps of 160 ticks: 0, 1 (from 1), 2 (from 4), 3 (from 8). Kept in a byte. */
function quietBucket(ticks: number): number {
  const t = Math.trunc(ticks / 0xa0) & 0xff;
  return t >= 8 ? 3 : t >= 4 ? 2 : t > 0 ? 1 : 0;
}

/** Ids below 181 that are not said only once: these always pass, and H101..H104 get rarer with each time. */
const ALWAYS: ReadonlySet<number> = new Set([3, 6, 9, 13, 17, 20, 24]);
const SHOT_LINES: ReadonlySet<number> = new Set([132, 141, 149, 157]);

/**
 * Chance in percent that a request passes (FUN_0042bc60, notes/P5.7d-comment-chance-rule.md). `count` is how often
 * the id was already accepted. Only the ids of speechEvents(), campaignEvents() and orderEvents() are here.
 */
export function speechChance(id: number, count: number, bucket: number): number {
  // Hints: once, and no quiet time is needed.
  if (ALWAYS.has(id)) return 100;
  if (SHOT_LINES.has(id)) return Math.max(0, 100 - 5 * count);
  if (id < 181) return count === 0 ? 100 : 0;
  if (bucket === 0) return 0;
  if (id === 181 || id === 182) return 0;
  if (id >= 183 && id <= 197) return Math.trunc(100 / (count + 1));
  if (id >= 198 && id <= 204) return bucket >= 2 ? Math.max(0, 100 - 20 * count) : 0;
  if (id >= 205 && id <= 296) return bucket >= 2 ? Math.trunc(100 / (count + 1)) : 0;
  if (id >= 297 && id <= 313) return bucket === 3 && count === 0 ? 100 : 0;
  if (id >= 314 && id <= 322) return bucket === 3 ? 100 : 0;
  if (id >= 323 && id <= 343) return Math.max(0, 100 - 20 * count);
  if (id >= 344 && id <= 416) return Math.trunc(100 / (count + 1));
  if (id >= 417 && id <= 432) return 100;
  if (id >= 433 && id <= 444) return Math.trunc(100 / (count + 1));
  if (id >= 445 && id <= 467) return bucket >= 2 && count === 0 ? 100 : 0;
  if (id >= 468 && id <= 479) return bucket >= 2 ? Math.trunc(100 / (count + 1)) : 0;
  if (id >= 480 && id <= 498) return bucket === 3 ? 100 : 0;
  throw new RangeError(`no chance rule for speech event ${id}`);
}

/** Lines whose accepted requests count towards the reset of the per-line counters (0x42c180..0x42c20b). */
const isChatter = (id: number): boolean => (id >= 297 && id <= 322) || (id >= 480 && id <= 498);
const CHATTER_PER_RESET = 10;

/** Path of a clip under the disc's Sound folder, in lower case (format string 0x529c78). */
export const clipFile = (event: SpeechEvent, variant: number): string =>
  `speech/${event.folder}/${event.name}${variant + 1}.mp3`.toLowerCase();

/**
 * The game's speech state of one match: when the last line began and ends, and how often each was said.
 * Only a line of higher priority cuts off a running one.
 */
export class SpeechGate {
  private readonly counts = new Uint8Array(EVENT_COUNT);
  private last = 0;
  private end = 0;
  /** Priority of the running line, 0 for silence (0x239790f). */
  private talking = 0;
  private chatter = 0;
  /** Record number of the last clip that request() returned (the talking head's, P8.4j). */
  said = 0;

  /** `random` returns 0..32767, like the game's generator (FUN_00411ef0). */
  constructor(private readonly tables: SpeechTables, private readonly random: () => number) {}

  /** Requests a line at the clock `now` (ticks since the match began). Returns the clip to play, or null. */
  request(event: SpeechEvent, now: number, commentLevel: number): string | null {
    const chance = speechChance(event.id, this.counts[event.id]!, quietBucket(now - this.last));
    if (this.random() % 100 >= chance) return null;
    // The game looks once every 16 ticks whether the clip is over (0x414cc5, 0x42a76c).
    const looked = Math.floor(now / 16) * 16;
    if (looked > this.end && looked > this.last) this.talking = 0;
    if (this.talking >= event.priority) return null;
    this.talking = event.priority;
    this.last = now;
    this.counts[event.id]! += 1;
    if (isChatter(event.id) && ++this.chatter > CHATTER_PER_RESET) {
      this.counts.fill(0, 0, 30);
      this.counts.fill(0, 132);
      this.chatter = 0;
    }
    // A line above the chosen comment level is counted, but not heard (0x42c14a).
    if (this.tables.level(event.id) > commentLevel) return null;
    const variant = this.random() % event.variants;
    this.end = now + this.tables.length(event.id + variant);
    this.said = FIRST_EVENT_RECORD + event.id + variant;
    return clipFile(event, variant);
  }
}
