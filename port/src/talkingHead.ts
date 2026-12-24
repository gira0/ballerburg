// The advisors' small films in the compass (P8.4j; notes/P8.4j-talking-heads.md): reader for the game's .sks clips and the
// rules of which clip runs how long. Pure functions and one small state class: no DOM, no game bytes. The clips come from
// the player's own Videos folder, the tables from their Ballerburg.exe.

import { TICK_SECONDS } from './sounds.js';

export interface SksClip {
  readonly width: number;
  readonly height: number;
  /** Time of one picture in ms, as the game rounds it (SKDN_InitVideo: 1000 / fps). */
  readonly frameMs: number;
  /** The pictures, each a whole JPEG file. */
  readonly frames: readonly Uint8Array[];
}

/** The `SK10` container (notes/P2.12b-sks-container.md); null when the bytes are not one. */
export function parseSks(bytes: Uint8Array): SksClip | null {
  if (bytes.length < 0x20 || String.fromCharCode(...bytes.subarray(0, 4)) !== 'SK10') return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u32 = (at: number): number => view.getUint32(at, true);
  const width = u32(4), height = u32(8), fps = u32(12), count = u32(16);
  if (fps < 1 || fps > 1000 || count < 1 || 0x20 + count * 8 > bytes.length) return null;
  const frames: Uint8Array[] = [];
  for (let i = 0; i < count; i++) {
    const at = u32(0x20 + 8 * i), size = u32(0x24 + 8 * i);
    if (at + size > bytes.length) return null;
    frames.push(bytes.subarray(at, at + size));
  }
  return { width, height, frameMs: Math.trunc(1000 / fps), frames };
}

/** The pictures store red and blue swapped, and the game takes alpha from its TalkBlende mask (notes/P2.12c). */
export function maskFrame(frame: Uint8ClampedArray, mask: Uint8Array): void {
  for (let i = 0; i + 3 < frame.length; i += 4) {
    const red = frame[i + 2]!;
    frame[i + 2] = frame[i]!;
    frame[i] = red;
    frame[i + 3] = mask[i + 3]!;
  }
}

/** One speech record as far as the head needs it (0x51a9d0, 8 bytes each). */
export interface HeadRecord {
  /** Length in game ticks: the head stays this long. */
  readonly ticks: number;
  /** Name of the speaker's clips, for example `DIK`. */
  readonly family: string;
  /** Which of the two sets of clips the line takes (word at +4). */
  readonly second: boolean;
}

const IMAGE_BASE = 0x400000;
const RECORDS = 0x51a9d0;
const RECORD_COUNT = 0x277;
const FAMILIES = 0x51bd88;
const FAMILY_COUNT = 8;
/** Records of the cannonball carriers' and advisors' lines start here; the tutorials' hints lie before. */
export const FIRST_EVENT_RECORD = 0x84;

/** Reads the record of a line from the player's Ballerburg.exe. */
export function readHeadRecord(exe: Uint8Array, record: number): HeadRecord | null {
  if (record < 0 || record >= RECORD_COUNT) return null;
  const view = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  const at = RECORDS - IMAGE_BASE + record * 8;
  if (at + 8 > exe.length) return null;
  const sub = view.getInt16(at + 2, true);
  if (sub < 0 || sub >= FAMILY_COUNT || FAMILIES - IMAGE_BASE + 4 * FAMILY_COUNT > exe.length) return null;
  let name = view.getUint32(FAMILIES - IMAGE_BASE + 4 * sub, true) - IMAGE_BASE;
  let family = '';
  while (name > 0 && name < exe.length && exe[name] !== 0 && family.length < 8) family += String.fromCharCode(exe[name++]!);
  if (!/^[A-Z]{3}$/.test(family)) return null;
  return { ticks: view.getInt16(at, true), family, second: view.getInt16(at + 4, true) !== 0 };
}

/** The record of a tutorial hint, from its Sound path `speech/<A|B|C><step><a..d>.mp3`. */
export function tutorialRecord(path: string): number | undefined {
  const m = /^speech\/([abc])(\d\d)([a-d])\.mp3$/i.exec(path);
  if (!m) return undefined;
  const letter = (c: string): number => c.toLowerCase().charCodeAt(0) - 97;
  return letter(m[1]!) * 0x2c + (Number(m[2]) - 1) * 4 + letter(m[3]!);
}

/** Number of the clip to start (0x4659f2): 1..3, or 6..7 for the second set. `random` returns 0..32767. */
export const clipNumber = (second: boolean, random: () => number): number => (second ? (random() & 1) + 6 : (random() % 3) + 1);

/** Path of a clip below the Videos folder, in lower case (format string 0x529c90). `width` is the screen's. */
export const headPath = (family: string, width: 640 | 1024, n: number): string =>
  `${String(width).padStart(4, '0')}/${family}_${String(n).padStart(4, '0')}.sks`.toLowerCase();

/** Which clip the game would draw now: it plays one clip to its end, then picks the next, until the line's time is over. */
export class HeadShow {
  private line: HeadRecord | null = null;
  private until = 0;
  private since = 0;
  private number = 0;

  constructor(private readonly random: () => number) {}

  start(line: HeadRecord, nowMs: number): void {
    this.line = line;
    this.until = nowMs + line.ticks * TICK_SECONDS * 1000;
    this.next(nowMs);
  }

  stop(): void {
    this.line = null;
  }

  /** Whether a line is still running. */
  get speaking(): boolean {
    return this.line !== null;
  }

  private next(nowMs: number): void {
    this.since = nowMs;
    this.number = clipNumber(this.line!.second, this.random);
  }

  /** The clip and picture at `nowMs`; null when nobody speaks or the clip is not there. */
  at(nowMs: number, shape: (path: string) => { frameMs: number; frames: number } | undefined, width: 640 | 1024): { path: string; frame: number } | null {
    if (this.line === null || nowMs >= this.until) {
      this.line = null;
      return null;
    }
    let path = headPath(this.line.family, width, this.number);
    let clip = shape(path);
    if (clip && nowMs - this.since >= clip.frameMs * clip.frames) {
      this.next(nowMs);
      path = headPath(this.line.family, width, this.number);
      clip = shape(path);
    }
    // A clip that is not there yet or not at all shows nothing.
    if (!clip) return null;
    return { path, frame: Math.min(clip.frames - 1, Math.max(0, Math.floor((nowMs - this.since) / clip.frameMs))) };
  }
}
