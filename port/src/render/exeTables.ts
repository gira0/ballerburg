// Tables the 3D view needs from the user's own Ballerburg.exe (P8.4f). Addresses are virtual (image base 0x400000, file
// offset = address - base in this file). Nothing is embedded; readRenderTables checks the values it can check.

const BASE = 0x400000;
const START_CELLS = 0x5362c0; // 3 signed bytes per castle (col, row, type), 4 castles per level (FUN_00480a40)
const SIZES = 0x536480; // signed byte per type: footprint edge in castle cells
const WALL_HEIGHTS = 0x534f18; // int16 per type 0..14: height of a weapon above the castle ground (FUN_0044a8b0)
const STAGE_NAMES = 0x51a8c8; // char* per level: name of the backdrop model and texture set (FUN_00436330)
const CORNERS = 0x52a9c0; // 8 records of 8 u32: texture corner per cell corner (FUN_00480370)
const DAMAGE_STAGES = 0x52f750; // 2 x i32 per type 0..33: first damaged model, number of damaged models (FUN_00464490)
const RISE_HEIGHTS = 0x51d7a8; // float per type 0..33: how far a building starts below the ground (0x464490)
const BOLT_HEIGHTS = 0x51d830;
const FARTHEST = 0x536410; // byte per level and castle: greatest distance of the castle view (P8.4i)
const RELOADS = 0x535192; // byte per type: reload time in 16 ticks (FUN_0044f2a0)
const LIGHT_KEYS = 0x51a6c8; // 8 records of 10 u32: the light over the day (FUN_0044d500)

export const LEVELS = 28;
const TYPES = 0x36;
/** Types below are buildings and the ground under weapons. */
const CELL_TYPES = 0x22;
const KEYS = 8;
/** Length of a day in the game's clock (DAT_02378c58 & 0x1fff). */
export const DAY = 0x2000;

export type Rgb = readonly [number, number, number];

export interface StartCell { readonly col: number; readonly row: number; readonly type: number }

export interface LightKey {
  /** Clock ticks until the next key. */
  readonly duration: number;
  /** Colours 0..1, before the renderer's doubling. */
  readonly ambient: Rgb;
  readonly sun: Rgb;
  /** The clouds' own lights: from above, from below and all round (callback 0x4303e0). */
  readonly cloudTop: Rgb;
  readonly cloudBottom: Rgb;
  readonly cloudAmbient: Rgb;
}

/** The colours of a light key at one moment. */
export type DayLight = Omit<LightKey, 'duration'>;

export interface RenderTables {
  readonly startCells: readonly (readonly StartCell[])[];
  readonly sizes: readonly number[];
  readonly wallHeights: readonly number[];
  readonly stages: readonly string[];
  /** Per orientation: u, v of the cell corners (0,0), (1,0), (0,1), (1,1) as (column, row) steps. */
  readonly corners: readonly (readonly number[])[];
  readonly lightKeys: readonly LightKey[];
  /** Number of damaged models per type below 0x22; 0 for types that always look whole. */
  readonly damageStages: readonly number[];
  /** Render units a building of a type rises out of the ground while it is built. */
  readonly riseHeights: readonly number[];
  /** Height above the castle's ground at which a lightning bolt ends, per type (0x51d830). */
  readonly boltHeights: readonly number[];
  /** Ticks from a shot to the next, per type. */
  readonly reloads: readonly number[];
  /** Greatest distance of the castle view, per level and castle, in render units. */
  readonly farthest: readonly (readonly number[])[];
}

export class ExeError extends Error {}

export function readRenderTables(exe: Uint8Array): RenderTables {
  const v = new DataView(exe.buffer, exe.byteOffset, exe.byteLength);
  if (exe.length < CORNERS - BASE || v.getUint16(0, true) !== 0x5a4d) throw new ExeError('not a Windows program');
  if (exe.length < SIZES - BASE + TYPES) throw new ExeError('not the expected Ballerburg.exe (too short)');
  const s8 = (va: number): number => v.getInt8(va - BASE);
  const u32 = (va: number): number => v.getUint32(va - BASE, true);
  const text = (va: number): string => {
    let s = '';
    for (let at = va - BASE; at > 0 && at < exe.length && exe[at] !== 0 && s.length < 32; at++) s += String.fromCharCode(exe[at]!);
    return s;
  };
  const range = <T>(n: number, f: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i));
  const rgb = (argb: number): Rgb => [((argb >> 16) & 255) / 255, ((argb >> 8) & 255) / 255, (argb & 255) / 255];

  const tables: RenderTables = {
    startCells: range(LEVELS, (lv) => range(4, (p) => {
      const at = START_CELLS + 12 * lv + 3 * p;
      return { col: s8(at), row: s8(at + 1), type: s8(at + 2) };
    })),
    sizes: range(TYPES, (t) => s8(SIZES + t)),
    wallHeights: range(15, (t) => v.getInt16(WALL_HEIGHTS + 2 * t - BASE, true)),
    stages: range(LEVELS, (lv) => text(u32(STAGE_NAMES + 4 * lv))),
    // The record holds the corners in the order (0,0), (1,0), (1,1), (0,1).
    corners: range(8, (o) => [0, 1, 2, 3, 6, 7, 4, 5].map((k) => u32(CORNERS + 32 * o + 4 * k))),
    lightKeys: range(KEYS, (k) => {
      const at = LIGHT_KEYS + 40 * k;
      return { duration: u32(at), ambient: rgb(u32(at + 12)), sun: rgb(u32(at + 20)),
        cloudTop: rgb(u32(at + 24)), cloudBottom: rgb(u32(at + 28)), cloudAmbient: rgb(u32(at + 32)) };
    }),
    damageStages: range(CELL_TYPES, (t) => u32(DAMAGE_STAGES + 8 * t + 4)),
    riseHeights: range(CELL_TYPES, (t) => v.getFloat32(RISE_HEIGHTS + 4 * t - BASE, true)),
    boltHeights: range(CELL_TYPES, (t) => v.getFloat32(BOLT_HEIGHTS + 4 * t - BASE, true)),
    reloads: range(TYPES, (t) => 16 * exe[RELOADS + t - BASE]!),
    farthest: range(LEVELS, (lv) => range(4, (p) => exe[FARTHEST + 4 * lv + p - BASE]!)),
  };
  const ok = tables.stages.every((s) => /^b_\w+$/.test(s))
    && tables.startCells.flat().every((c) => c.type >= 0 && c.type <= 3)
    && tables.corners.flat().every((c) => c === 0 || c === 1)
    && tables.damageStages.every((n) => n === 0 || n === 3 || n === 4)
    && tables.farthest.flat().every((d) => d >= 60)
    && tables.riseHeights.every((h) => h >= 0 && h <= 30)
    && tables.lightKeys.reduce((sum, k) => sum + k.duration, 0) === DAY;
  if (!ok) throw new ExeError('not the expected Ballerburg.exe (tables differ)');
  return tables;
}

/** Light colours at an hour tile (0..255), interpolated between the light keys as the game does. Key 0 starts at tile 0. */
export function lightAt(keys: readonly LightKey[], hour: number): DayLight {
  let left = (((hour * (DAY / 256)) % DAY) + DAY) % DAY;
  let k = 0;
  while (left >= keys[k]!.duration) left -= keys[k++]!.duration;
  const a = keys[k]!, b = keys[(k + 1) % keys.length]!;
  const t = left / a.duration;
  const mix = (x: Rgb, y: Rgb): Rgb => [0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as unknown as Rgb;
  return { ambient: mix(a.ambient, b.ambient), sun: mix(a.sun, b.sun), cloudTop: mix(a.cloudTop, b.cloudTop),
    cloudBottom: mix(a.cloudBottom, b.cloudBottom), cloudAmbient: mix(a.cloudAmbient, b.cloudAmbient) };
}
