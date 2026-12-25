// The 324-byte level record `Data\Kampagne\Lv<chapter>_<level>_<stage>.odn` (P8.5f, P2.13).
// Every byte the game reads from the file is decoded (notes/P2.13-level-record-bytes.md has the table of all 324).
// No record bytes are part of the port: the caller passes in the user's own.

import type { WindSetting } from '../sim/wind.js';

export const RECORD_BYTES = 0x144;
export const SIDES = 4;
/** Plateau byte of a side that does not take part. */
export const NO_PLATEAU = 0xff;

/** Building type ids of the goal masks: bit n is type FIRST_BUILDING + n. */
export const FIRST_BUILDING = 0x12;
export const BUILDING_BITS = 12;
export const PALACE_BIT = 1 << 11; // type 0x1d

/** Crest number of the human in a free match; the others follow (0x42a1d9). */
export const FREE_CREST = 0xd;

export interface LevelRecord {
  /** +0x00: number of the landscape, Level00..Level27. */
  map: number;
  /** +0x01: the side the human plays. */
  human: number;
  /** +0x02, 0 for a person, else 1..10; +0x06 the player's character (setup.ts KIND_OF). */
  cpuLevel: number[];
  character: number[];
  /** +0xac: number of the start castle `Data\Plateaus\plateau.<n>`; a side takes part when it is not 0xff. */
  plateau: number[];
  present: boolean[];
  /** +0xc7: team of each side, two bits per side. */
  team: number[];
  /** +0x109: sides whose palace must keep standing (bit per side). */
  keepPalaces: number;
  /** +0x112: buildings the human must own to win, per side index. Zero means nothing asked. */
  need: number[];
  /** +0x11a: per side, the buildings that side is beaten by losing all of (the human: loses). */
  keep: number[];
  /** +0x24: 4x4 int16 [from][to]; a negative value is gold still owed (in hundreds, inferred). */
  owed: number[][];
  /** +0xff: the human loses after this many minutes. */
  loseMinutes: number;
  /** +0x10c, +0x110, +0x111: gold, people and minutes needed to win. */
  winGold: number;
  winPeople: number;
  winMinutes: number;
  /** +0xec: gravity of the shots; +0xf8: most buildings; +0xf9: people who come with a new Bauernhaus. */
  gravity: number;
  buildingLimit: number;
  farmPeople: number;
  /** +0xc4: with 1 in the top two bits, the low 14 name a side that loses people with whoever destroys its buildings. */
  sharedLoss: number;
  /** +0xf3, +0xf4: rain and fog counters as the match starts; while above 0 no gunpowder / no look into enemy castles. */
  rainStart: number;
  fogStart: number;
  /** +0x107: the small map of an enemy castle is drawn; fog clears it. */
  enemyView: boolean;
  /** +0x124: research finished at the start, per side. */
  research: number[];
  /** +0x0a: the queen each side serves, which also names its big weapon. */
  queen: number[];
  /** +0x0e, the computer's name (from phrase 144 on), and +0xc8, its crest and colour (ui/hudNames.ts). */
  name: number[];
  crest: number[];
  /** +0x44, +0x48: per side, the sides a computer castle attacks and the ones its walls face (bit per side). */
  attack: number[];
  enemies: number[];
  /** +0xf6: nobody may fire at night. */
  peaceAtNight: boolean;
  /** +0xf7: building at night; +0xfb: most Bauernhäuser of a computer castle. */
  nightWork: boolean;
  maxFarms: number;
  /** +0xfc, +0xfd, +0xfe: minutes until which a computer castle builds walls, builds the rest, and repairs. */
  wallMinutes: number;
  buildMinutes: number;
  repairMinutes: number;
  /** +0xee, +0xf0, +0xf1: direction the wind starts with, its strength 0..8 and how often it turns 0..5 (0x411f20). */
  wind: WindSetting;
  /** +0xf5: time of day, sim/daytime.ts DAY_TIME. */
  dayTime: number;
  /** +0x100, per side in units of ten seconds: no shot and no spell before. */
  attackStart: number[];
  /** +0x104: minutes in which computer castles neither fire nor use magic, unless somebody attacks first (sim/truce.ts). */
  truceMinutes: number;
  /** +0x105: minutes between two choices of a computer castle's opponent; 0 for 240. */
  chooseMinutes: number;
  /** +0x14 start gold, +0x4c start people, +0xb0 income factor, per side. */
  startGold: number[];
  startPeople: number[];
  incomeFactor: number[];
  /** Permission masks per side: +0x134 buildings (bit = building id), +0xcc weapons (bit = id - 0x22), +0xdc spells, +0xb4 research. */
  buildAllowed: number[];
  weaponsAllowed: number[];
  spellsAllowed: number[];
  researchAllowed: number[];
}

const four = <T>(f: (i: number) => T): T[] => Array.from({ length: SIDES }, (_, i) => f(i));

export function parseLevelRecord(bytes: Uint8Array): LevelRecord {
  if (bytes.length !== RECORD_BYTES) throw new RangeError(`level record: ${bytes.length} bytes, expected ${RECORD_BYTES}`);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u8 = (o: number): number => v.getUint8(o);
  const u32s = (o: number): number[] => four((i) => v.getUint32(o + 4 * i, true));
  const u16s = (o: number): number[] => four((i) => v.getUint16(o + 2 * i, true));
  return {
    map: u8(0x00),
    human: u8(0x01),
    cpuLevel: four((i) => u8(0x02 + i)),
    character: four((i) => u8(0x06 + i)),
    plateau: four((i) => u8(0xac + i)),
    present: four((i) => u8(0xac + i) !== NO_PLATEAU),
    team: four((i) => (u8(0xc7) >> (2 * i)) & 3),
    keepPalaces: u8(0x109),
    need: u16s(0x112),
    keep: u16s(0x11a),
    owed: four((from) => four((to) => v.getInt16(0x24 + 8 * from + 2 * to, true))),
    loseMinutes: u8(0xff),
    winGold: v.getInt32(0x10c, true),
    winPeople: u8(0x110),
    winMinutes: u8(0x111),
    gravity: v.getUint16(0xec, true),
    buildingLimit: u8(0xf8),
    farmPeople: u8(0xf9),
    sharedLoss: v.getUint16(0xc4, true),
    rainStart: u8(0xf3),
    fogStart: u8(0xf4),
    enemyView: u8(0x107) !== 0,
    research: u32s(0x124),
    queen: four((i) => u8(0x0a + i)),
    name: four((i) => u8(0x0e + i)),
    crest: four((i) => u8(0xc8 + i)),
    attack: four((i) => u8(0x44 + i)),
    enemies: four((i) => u8(0x48 + i)),
    peaceAtNight: u8(0xf6) === 1,
    nightWork: u8(0xf7) !== 0,
    maxFarms: u8(0xfb),
    wallMinutes: u8(0xfc),
    buildMinutes: u8(0xfd),
    repairMinutes: u8(0xfe),
    wind: { angle: v.getInt16(0xee, true), strength: u8(0xf0), change: u8(0xf1) },
    dayTime: u8(0xf5),
    attackStart: four((i) => u8(0x100 + i)),
    truceMinutes: u8(0x104),
    chooseMinutes: u8(0x105),
    startGold: four((i) => v.getInt32(0x14 + 4 * i, true)),
    startPeople: four((i) => u8(0x4c + i)),
    incomeFactor: four((i) => u8(0xb0 + i)),
    buildAllowed: u32s(0x134),
    weaponsAllowed: u32s(0xcc),
    spellsAllowed: u32s(0xdc),
    researchAllowed: u32s(0xb4),
  };
}
