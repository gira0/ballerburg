// What the battle picture draws by weather and distance (P8.4q; notes/P8.4q-fog.md): the fog of five spells
// (0x439b47..0x439e63) and the one castle that gets ground pictures and shadows (0x43beb1..0x43c33e). No DOM.
import { SPELL } from '../spells.js';
import type { Rgb } from './exeTables.js';
import type { V3 } from './camera.js';

export interface Fog {
  /** Distance along the line of sight, in model units, where the fog begins (0 or less) and where nothing else shows. */
  readonly start: number;
  readonly end: number;
  /** 0..1. */
  readonly colour: Rgb;
  /** The strongest of the four spell levels, 1..255. */
  readonly strength: number;
}

/** Beyond both far planes: the game's values without a spell. */
export const NO_FOG: Fog = { start: 20000, end: 30000, colour: [0, 0, 0], strength: 0 };

/** Start, end at full strength and colour per kind of fog (tables 0x51a5dc, 0x51a5ec, 0x51a5fc). */
const KINDS: readonly { readonly spells: readonly number[]; readonly start: number; readonly end: number; readonly colour: Rgb }[] = [
  { spells: [SPELL.RAIN, SPELL.STORM], start: -300, end: 1600, colour: [159, 166, 182] },
  { spells: [SPELL.ICE_BREATH], start: -500, end: 2000, colour: [166, 166, 166] },
  { spells: [SPELL.FOG], start: -1200, end: 450, colour: [159, 166, 182] },
  { spells: [SPELL.MAGIC_SAND], start: -1400, end: 1400, colour: [216, 198, 132] },
];
const RAMP_TICKS = 0x40;

/** A running spell as the action queue holds it. */
export interface Running { readonly type: number; readonly start: number; readonly end: number }

/** A spell's level at a clock value: up over its first 64 ticks, down over its last 64 (case 0x70.. of 0x40bb10). */
export function spellLevel(spell: Running, clock: number): number {
  const elapsed = clock - spell.start, left = spell.end - clock;
  if (elapsed < 0 || left < 0) return 0;
  return elapsed < RAMP_TICKS ? 4 * elapsed : left < RAMP_TICKS ? 4 * left : 255;
}

/** The light of the fog colour by the hour (0..256): day, down over 0x80..0xa0, night, up from 0xe0 (0x439d09). */
function nightShare(hour: number): Rgb {
  const clock = Math.floor(hour * 32), h = clock >> 5;
  if (h < 0x80) return [255, 255, 255];
  if (h >= 0xa0 && h < 0xe0) return [20, 28, 30];
  const t = h < 0xa0 ? 0x1400 - clock : clock - 0x1c00;
  return [20 + ((235 * t) >> 10), 28 + ((227 * t) >> 10), 30 + ((225 * t) >> 10)];
}

/** The fog of the spell records in the queue. Records of other things may be passed along; their types are no spells. */
export function fogOf(spells: readonly Running[], clock: number, hour: number): Fog {
  let start = 0, end = NO_FOG.end, total = 0, strength = 0;
  const sum = [0, 0, 0];
  for (const kind of KINDS) {
    const n = Math.max(0, ...spells.filter((s) => kind.spells.includes(s.type)).map((s) => spellLevel(s, clock)));
    if (n === 0) continue;
    start = Math.min(start, kind.start);
    end = Math.min(end, kind.start + ((kind.end - kind.start) * 255) / n);
    total += n;
    strength = Math.max(strength, n);
    for (let c = 0; c < 3; c++) sum[c]! += kind.colour[c]! * n;
  }
  if (total === 0) return NO_FOG;
  const night = nightShare(hour);
  const colour = sum.map((v, c) => ((Math.trunc(v / total) * night[c]!) >> 8) / 255) as unknown as Rgb;
  return { start, end, colour, strength };
}

export interface Nearest {
  readonly side: number;
  /** How much of its ground pictures and shadows shows, 0..1: full up close, gone far off. */
  readonly fade: number;
}

/**
 * The castle nearest to the viewer, the only one with ground pictures and shadows. They fade out between the distances
 * 310 and 510; while the two nearest castles are less than 1020 away together, both limits shrink with that sum.
 */
export function nearestCastle(eye: V3, centres: readonly V3[]): Nearest | undefined {
  const far = centres.map((c, side) => ({ side, d: Math.hypot(c[0] - eye[0], c[1] - eye[1], c[2] - eye[2]) }))
    .sort((a, b) => a.d - b.d);
  const [first, second] = far;
  if (!first) return undefined;
  const k = second ? Math.min(1, (first.d + second.d) / 1020) : 1;
  return { side: first.side, fade: Math.max(0, Math.min(1, (510 * k - first.d) / (200 * k))) };
}
