// Recorded particle effects of an impact (P8.4fg): Particles\<effect>\<frame>.pda in Main.cpr, text files with one row per
// particle and one file per tick. After 0x49f560 (loader) and 0x49fe10 (player). Embeds no game data.
import type { EffectStart } from './shotEffects.js';
import type { Sprite } from './particles.js';

/** Numbers per particle: x, y, z (y up), half width, half height, opacity 0..255, picture. */
const ROW = 7;
/** Rows per frame, from the first tick on; a frame without particles is empty. */
export type RecordedEffect = readonly Float32Array[];

export class EffectFormatError extends Error {}

/** Reads one frame. The columns stand in the order of the game's loader; the last one can be missing. */
export function parseFrame(text: string): Float32Array {
  const head = /NUMBER_OF_PARTICLES:\s*(\d+)\s+BEGIN DATA/.exec(text);
  if (!head) throw new EffectFormatError('no particle count');
  const count = Number(head[1]);
  const rows = text.slice(head.index + head[0].length).split('\n').map((r) => r.trim()).filter((r) => r !== '');
  if (rows.length !== count) throw new EffectFormatError(`${rows.length} rows, ${count} declared`);
  const out = new Float32Array(ROW * count);
  rows.forEach((row, i) => {
    const v = row.split(/\s+/).map(Number);
    if ((v.length !== ROW && v.length !== ROW - 1) || v.some((n) => !Number.isFinite(n))) throw new EffectFormatError(`row ${i}`);
    out.set(v, ROW * i);
    out[ROW * i + 5] = Math.trunc(v[5]! * 255);
    out[ROW * i + 6] = Math.trunc(v[6] ?? 0);
  });
  return out;
}

/** Archive name of a frame, both counted from 1. */
const NAME = /^particles\\(\d{4})\\(\d{4})\.pda$/;

/**
 * Loads every effect. Frames that the archive listing leaves out hold no particles: the converted folder does not list
 * the short files (notes).
 */
export async function loadRecordedEffects(names: readonly string[], record: (name: string) => Promise<Uint8Array>): Promise<RecordedEffect[]> {
  const effects: Float32Array[][] = [];
  await Promise.all(names.map(async (name) => {
    const m = NAME.exec(name);
    if (!m || Number(m[2]) === 0) return; // the player starts with frame 1
    const frame = parseFrame(new TextDecoder().decode(await record(name)));
    (effects[Number(m[1]) - 1] ??= [])[Number(m[2]) - 1] = frame;
  }));
  return Array.from(effects, (frames) => Array.from(frames ?? [], (f) => f ?? new Float32Array(0)));
}

/** An effect that plays. */
export interface Playing extends EffectStart {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Radians about the upright axis, random per effect. */
  readonly turn: number;
  /** Clock of its first frame. */
  readonly since: number;
}

export const isOver = (p: Playing, effects: readonly RecordedEffect[], clock: number): boolean =>
  clock - p.since >= (effects[p.effect]?.length ?? 0);

export function* playedSprites(p: Playing, effects: readonly RecordedEffect[], clock: number): Generator<Sprite> {
  const rows = effects[p.effect]?.[clock - p.since];
  if (!rows) return;
  const c = Math.cos(p.turn), s = Math.sin(p.turn), { size, colour: [r, g, b] } = p;
  for (let i = 0; i < rows.length; i += ROW) {
    const x = rows[i]!, y = rows[i + 1]!, z = rows[i + 2]!;
    yield { x: p.x + size * (c * x - s * z), y: p.y - size * y, z: p.z + size * (s * x + c * z),
      w: size * rows[i + 3]!, h: size * rows[i + 4]!, r, g, b, a: rows[i + 5]!, kind: p.kind + rows[i + 6]! };
  }
}
