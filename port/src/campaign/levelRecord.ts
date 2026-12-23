// The 324-byte level record `Data\Kampagne\Lv<chapter>_<level>_<stage>.odn` (P8.5f; notes/P8.5f-menus-campaign-modes.md).
// Only the fields that the round-end check (0x4163f0), the stage change (0x4174b0) and the free-play set-up read
// are decoded. No record bytes are part of the port: the caller passes in the user's own.

export const RECORD_BYTES = 0x144;
export const SIDES = 4;

/** Building type ids of the goal masks: bit n is type FIRST_BUILDING + n. */
export const FIRST_BUILDING = 0x12;
export const BUILDING_BITS = 12;
export const PALACE_BIT = 1 << 11; // type 0x1d

export interface LevelRecord {
  /** +0x01: the side the human plays. */
  human: number;
  /** +0xac: a side takes part when its plateau byte is not 0xff. */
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
  /** +0x104: minutes without shooting at the start (read for the CPU). */
  noShotMinutes: number;
  /** +0x14 start gold, +0x4c start people, +0xb0 income factor, per side. */
  startGold: number[];
  startPeople: number[];
  incomeFactor: number[];
  /** Permission masks per side: +0x134 buildings (bit = building id), +0xcc weapons (bit = id - 0x22), +0xdc spells. */
  buildAllowed: number[];
  weaponsAllowed: number[];
  spellsAllowed: number[];
}

const four = <T>(f: (i: number) => T): T[] => Array.from({ length: SIDES }, (_, i) => f(i));

export function parseLevelRecord(bytes: Uint8Array): LevelRecord {
  if (bytes.length !== RECORD_BYTES) throw new RangeError(`level record: ${bytes.length} bytes, expected ${RECORD_BYTES}`);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u8 = (o: number): number => v.getUint8(o);
  const u32s = (o: number): number[] => four((i) => v.getUint32(o + 4 * i, true));
  const u16s = (o: number): number[] => four((i) => v.getUint16(o + 2 * i, true));
  return {
    human: u8(0x01),
    present: four((i) => u8(0xac + i) !== 0xff),
    team: four((i) => (u8(0xc7) >> (2 * i)) & 3),
    keepPalaces: u8(0x109),
    need: u16s(0x112),
    keep: u16s(0x11a),
    owed: four((from) => four((to) => v.getInt16(0x24 + 8 * from + 2 * to, true))),
    loseMinutes: u8(0xff),
    winGold: v.getInt32(0x10c, true),
    winPeople: u8(0x110),
    winMinutes: u8(0x111),
    noShotMinutes: u8(0x104),
    startGold: four((i) => v.getInt32(0x14 + 4 * i, true)),
    startPeople: four((i) => u8(0x4c + i)),
    incomeFactor: four((i) => u8(0xb0 + i)),
    buildAllowed: u32s(0x134),
    weaponsAllowed: u32s(0xcc),
    spellsAllowed: u32s(0xdc),
  };
}
