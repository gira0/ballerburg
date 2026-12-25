// Turns a scene of tools_src/menu_paint.py into a view of the port, and the calls of both into the same form (P8.4h).
// Used by menuPages.test.ts (without the user's files) and scripts/menu-look-check.mjs (with them).
import type { Profiles } from '../src/campaign/profiles.js';
import type { Records } from '../src/campaign/records.js';
import { DEFAULTS, DETAILS } from '../src/settings.js';
import { controlsOf, firstView, PAGE, rowsOf, type MenuView, type Page } from '../src/menu/menuPages.js';
import type { Call } from '../src/menu/menuPaint.js';

export interface Scene {
  name: string; page: Page; row: number | null; scroll: number; names: string[]; active: number; emblems: number[];
  mask: number; best: number; medals: number; hover: number | null; pressed: number | null;
  mode?: 0 | 1 | 2 | 3; enemies?: number; level?: number; map?: number; queen?: number; open?: 'map' | 'queen' | null; tooltip?: number | null;
  typed?: string; emblem?: number; tab?: number; records?: Records; cell?: number;
  /** Items of the options page's buttons, pressed in this order. */
  clicks?: number[];
  /** id, x, y, w, h, off */
  hits: [number, number, number, number, number, boolean][];
}

const HELP = ['mode 0', 'mode 1', 'mode 2', 'mode 3', 'enemies +', 'level +', 'list map', 'list queen', 'own rules', 'back', 'start'];

/** The values that the game holds after the clicks of a scene. */
function panel(s: Scene): Pick<MenuView, 'options' | 'screen' | 'depth'> {
  const n = (id: number): number => (s.clicks ?? []).filter((c) => c === id).length;
  const depth: [number, number] = s.row === 3 ? [Math.min(1, n(1041)), Math.min(1, n(1043))] : [0, 0];
  const sound = s.row === 4 ? [n(1041), n(1043), n(1045)] : [0, 0, 0];
  const detail = DETAILS[s.row === 2 ? Math.min(2, n(1041)) : 0]!;
  return {
    screen: s.row === 1 ? Math.min(5, n(1041)) : 0, depth,
    options: s.page === PAGE.options ? { effects: sound[0]!, music: sound[1]!, speech: sound[2]!, detail } : DEFAULTS,
  };
}

export function viewOf(s: Scene): MenuView {
  const profiles: Profiles = {
    active: s.names.length ? s.active : -1,
    list: s.names.map((name, i) => ({ name, mask: s.mask, medals: s.medals, best: (s.best ? { 0: s.best } : {}) as Record<number, number>, emblem: s.emblems[i]! })),
  };
  const view: MenuView = {
    ...firstView(profiles, s.page), row: s.row, scroll: s.scroll, open: s.open ?? null, typed: s.typed ?? '', emblem: s.emblem ?? 0,
    free: { mode: s.mode ?? 0, enemies: s.enemies ?? 1, level: s.level ?? 1, map: s.map ?? 0, queen: s.queen ?? 0 },
    tab: s.tab ?? 0, ...(s.records && { records: s.records }), ...panel(s),
  };
  const key = (id: number | null): string | null => (id === null ? null : controlsOf(view).find((c) => c.id === id)?.key ?? null);
  const hover = s.cell != null ? `medal ${s.cell}` : s.tooltip == null ? key(s.hover) : HELP[s.tooltip]!;
  return { ...view, hover, pressed: key(s.pressed) };
}

/**
 * Controls that the game offers and the port does not; they are drawn as switched off: HotSeat (P8.5h), and the buttons
 * of the resolution and the colour depth, which a browser decides.
 */
export function notYet(view: MenuView): string[] {
  if (view.page === PAGE.freePlay) return [];
  if (view.page === PAGE.options && (view.row === 1 || view.row === 3)) {
    return controlsOf(view).filter((c) => c.key.startsWith('set')).map((c) => c.key);
  }
  return rowsOf(view).flatMap((r, i) => (r.target === undefined ? [`row ${i}`] : []));
}

const hex = (css: string): string => {
  if (css.startsWith('#')) return `ff${css.slice(1)}`;
  const [r, g, b, a] = css.slice(5, -1).split(',').map(Number) as [number, number, number, number];
  return [Math.round(a * 255), r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('');
};
const FILES = { small: '1024font_12.tga', normal: '1024font_14.tga', tiny: 'font640.tga' } as const;

/** [kind, name, source, place, colour, align, text]; a source of no width or height reads one line. */
export type Flat = string;
export function flat(c: Call): Flat {
  if (c.kind === 'fill') return ['fill', '', c.x, c.y, c.w, c.h, hex(c.colour)].join(' ');
  if (c.kind === 'text') return ['text', FILES[c.font], c.x, c.y, hex(c.colour), { left: 1, right: 2, centre: 3 }[c.align], c.text].join(' ');
  const { sx, sy, sw, sh, x, y, w, h } = c.from;
  return ['picture', c.name.toLowerCase().replaceAll('\\', '/'), sx, sy, sw, sh, x, y, w, h].join(' ');
}

export interface GameCall { kind: string; name?: string; font?: string; src?: number[]; box: number[]; color: string; align?: number; text?: string }
export function flatGame(c: GameCall): Flat {
  if (c.kind === 'fill') return ['fill', '', ...c.box, c.color].join(' ');
  if (c.kind === 'text') return ['text', c.font!.toLowerCase(), ...c.box, c.color, c.align, c.text].join(' ');
  const [sx, sy, sw = c.box[2]!, sh = c.box[3]!] = c.src! as [number, number, number?, number?];
  const [x, y, w, h] = c.box as [number, number, number, number];
  // The game mirrors with a negative source width, the port with a negative width on the screen.
  if (sw < 0) return ['picture', c.name!.toLowerCase(), sx + sw, sy, -sw, sh, x + w, y, -w, h].join(' ');
  return ['picture', c.name!.toLowerCase(), sx, sy, Math.max(1, sw), Math.max(1, sh), x, y, w, h].join(' ');
}
