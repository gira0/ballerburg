// The pages of the game's menus on their 800x600 screen (P8.4h, notes/P8.4h-original-menus.md): which rows a page has,
// where they can be clicked, and what a click does. Pure functions; menuPaint.ts draws them, menuScreen.ts runs them.
// The Extras screens, the values of the options page and the question before leaving came with P8.4ha.
// Page numbers are the game's own states of screen 9. Words stay in the user's files: a row only names its entry.

import type { Mission } from '../campaign/missions.js';
import { isUnlocked, LEVELS, MISSIONS } from '../campaign/missions.js';
import {
  addProfile, deleteProfile, NAME_LENGTH, PROFILE_SLOTS, selectProfile, type Profile, type Profiles,
} from '../campaign/profiles.js';
import type { Mode } from '../campaign/freePlay.js';
import { CPU_LEVELS, FREE_MAPS, type Choice } from '../campaign/setup.js';
import { listedMovies } from '../movieList.js';
import { newRecords, type Records } from '../campaign/records.js';
import { DEFAULTS, DETAILS, type Settings } from '../settings.js';
import { VOLUME_STEPS } from '../sounds.js';

export const PAGE = {
  main: 0, start: 3, remove: 5, campaigns: 6, wald: 7, players: 9, wueste: 0x11, eis: 0x12, vulkan: 0x16,
  extras: 0x18, options: 0x19, tutorials: 0x1a, multiplayer: 0x1b, movies: 0x1f, confirm: 0x20, quit: 0x0d,
  /** Sub-pages 1 to 4 of the Extras page: medals, records, best times and credits. */
  medals: 0x201, records: 0x202, times: 0x203, credits: 0x204,
  /** Sub-page 5 and screen 0x13, which are no states of the list screen. */
  freePlay: 0x105, newPlayer: 0x113,
} as const;
export type Page = (typeof PAGE)[keyof typeof PAGE];

/** What a click asks the page around the menu to do. */
export type Effect =
  | { readonly kind: 'play'; readonly choice: Choice }
  | { readonly kind: 'movie'; readonly clip: string }
  | { readonly kind: 'open'; readonly href: string }
  | { readonly kind: 'leave' };

type Target = { readonly page: Page } | Effect | { readonly profile: number } | { readonly remove: boolean }
  /** A row that only shows its values beside the list. */
  | { readonly panel: true }
  /** An answer to "quit the game?". */
  | { readonly quit: boolean };

/** One entry of a list page. */
export interface Row {
  /** Entry of ml_tooltips.dat: string 2k is the label, 2k + 1 the help text. */
  readonly entry: number;
  /** Picture of the coin beside the list. */
  readonly coin: string;
  /** Picture above the help text. */
  readonly picture?: string;
  /** Slot whose name the label shows. */
  readonly profile?: number;
  /** What a click does; undefined where the port has nothing for it yet. */
  readonly target?: Target;
}

export interface FreePlay {
  readonly mode: Mode;
  readonly enemies: number;
  readonly level: number;
  /** Place in the lists: 0 is "random". */
  readonly map: number;
  readonly queen: number;
}

export interface MenuView {
  readonly page: Page;
  /** Highlighted row of a list page, or of the open drop-down list. */
  readonly row: number | null;
  /** First visible row. */
  readonly scroll: number;
  readonly profiles: Profiles;
  /** Slot chosen on the delete page. */
  readonly doomed: number;
  readonly free: FreePlay;
  readonly open: 'map' | 'queen' | null;
  readonly typed: string;
  readonly emblem: number;
  /** Chosen tab of the records and best times. */
  readonly tab: number;
  /** What the Extras screens show (campaign/records.ts). */
  readonly records: Records;
  /** The options that the menu can change. */
  readonly options: Pick<Settings, 'effects' | 'music' | 'speech' | 'detail'>;
  /** Shown as the resolution: a text, or the number of one of the game's own words. */
  readonly screen: string | number;
  /** The two colour depths, 0 for 16 bit and 1 for 32 bit. The port draws in 32 bit. */
  readonly depth: readonly [number, number];
  /** Time on the credits screen. */
  readonly seconds: number;
  /** Control under the pointer or the keyboard focus, and the one that is held down. */
  readonly hover: string | null;
  readonly pressed: string | null;
}

/** An area that reacts, in the 800x600 pixels of the menu. */
export interface Control {
  readonly key: string;
  /** Id of the game's own item (tools_src/ui_layout.py). */
  readonly id: number;
  readonly x: number; readonly y: number; readonly w: number; readonly h: number;
  readonly off: boolean;
}

export const EMBLEMS = 16;
export const VISIBLE_ROWS = 6;
/** Rows of the lists on the free-play page: "random" and what follows it. */
export const LIST_ROWS = { map: FREE_MAPS.length + 1, queen: 5 } as const;
export const LIST_VISIBLE = { map: 11, queen: 5 } as const;

/** Coin of a player's emblem: the game's table swaps three of them. */
export const emblemCoin = (emblem: number): string => `WAPPEN${({ 0: 5, 5: 13, 13: 0 } as Record<number, number>)[emblem] ?? emblem}`;
export const emblemOf = (p: Profile): number => (Number.isInteger(p.emblem) ? p.emblem! % EMBLEMS : 0);

const LEVEL_PAGES: readonly Page[] = [PAGE.wald, PAGE.wueste, PAGE.eis, PAGE.vulkan];
const LEVEL_ENTRIES = [0x72, 0x7f, 0x10f, 0x11c];
const REALM_COINS = ['WALD', 'WÜSTE', 'EIS', 'VULKAN'];
/** Landscape picture of each mission, as in the names of the landscapes. */
const MISSION_PICTURES = [
  'ga01', 'ga03', 'ga06', 'ga02', 's14', 's18', 'ga01', 'wi12', 'wi08', 'wi12', 'wi09', 's13', 's16', 's17', 'v19', 'v24',
  's16', 'ga04', 's14', 's15', 'v24', 'v23', 'v19', 'v22', 'wi10', 'ga05', 's14', 'v21', 'v20', 'v19', 'v24', 'v22',
];
/** Landscape picture of each row of the free-play list. */
export const MAP_PICTURES = [
  'zufall', 'ga01', 'ga02', 'ga03', 'ga04', 'ga05', 'ga06', 'wi07', 'wi08', 'wi09', 'wi10', 'wi11', 'wi12',
  's13', 's14', 's15', 's16', 's17', 's18', 'v19', 'v20', 'v21', 'v22', 'v23', 'v24', 'a01', 'a02', 'a03', 'a04',
];
/** Entry, number of the picture and clip of the movie list, in the game's order. */
const MOVIE_ROWS: readonly (readonly [number, string, string])[] = [
  [0x39, '00', 'Intro'], [0x3b, '10', 'Kampagne1'], [0x3c, '11', 'Kampagne2'], [0x3d, '12', 'Kampagne3'], [0x3e, '13', 'Kampagne4'],
  [0x3f, '20', 'AtlantischeBallista'], [0x40, '21', 'DickeLuise'], [0x41, '22', 'Doppelkanone'], [0x42, '23', 'Feuerballista'],
  [0x43, '25', 'HeisseGina'], [0x44, '26', 'Hoellenorgel'], [0x45, '27', 'LangerFritz'], [0x46, '29', 'Raketenwerfer2'],
  [0x47, '31', 'Trebuchet'], [0x48, '32', 'Zeppelin'],
];

const PANEL = { panel: true } as const;
const LAN = { kind: 'open', href: 'lan.html' } as const;
/** The original's second row asks for a game first (lanScreen.ts). */
const LAN_JOIN = { kind: 'open', href: 'lan.html?join' } as const;
/** HotSeat is a part of the plain page (its players, realms and landscape), so the row opens that part. */
const HOTSEAT = { kind: 'open', href: 'menu.html?plain#hotseat' } as const;
const OWN_RULES = { kind: 'open', href: 'own-rules.html' } as const;
const small = (name: string): string => `Images\\MenuItems\\small\\${name}.jpg`;

function playerRows(p: Profiles, entry: number, coin?: string): Row[] {
  return p.list.map((profile, i) => ({
    entry: entry + i, coin: coin ?? emblemCoin(emblemOf(profile)), profile: i, target: { profile: i },
  }));
}

function levelRows(chapter: number, mask: number): Row[] {
  return MISSIONS.filter((m) => m.chapter === chapter && isUnlocked(mask, m)).map((mission: Mission) => ({
    entry: LEVEL_ENTRIES[chapter - 1]! + mission.level - 1, coin: REALM_COINS[chapter - 1]!,
    picture: small(MISSION_PICTURES[(chapter - 1) * LEVELS + mission.level - 1]!),
    target: { kind: 'play', choice: { kind: 'mission', mission } },
  }));
}

const FIXED: Partial<Record<Page, readonly Row[]>> = {
  [PAGE.main]: [
    { entry: 0x2a, coin: 'TUTORIALS', target: { page: PAGE.tutorials } },
    { entry: 0x04, coin: 'KAMPAGNE', target: { page: PAGE.campaigns } },
    { entry: 0x15, coin: 'SZENARIOS', target: { page: PAGE.freePlay } },
    { entry: 0x2b, coin: 'MULTIPLAYER', target: { page: PAGE.multiplayer } },
    { entry: 0x08, coin: 'EXTRAS', target: { page: PAGE.extras } },
    { entry: 0x2e, coin: 'OPTIONEN', target: { page: PAGE.options } },
  ],
  [PAGE.campaigns]: LEVEL_PAGES.map((page, i) => (
    { entry: 0x6e + i, coin: REALM_COINS[i]!, picture: small(`Queen_${i}`), target: { page } })),
  [PAGE.tutorials]: ['KAMPF', 'BAUEN', 'ZAUBER'].map((coin, i) => (
    { entry: 0x12 + i, coin, picture: small(`t0${i + 1}`), target: { kind: 'play', choice: { kind: 'tutorial', tutorial: i + 1 } } })),
  [PAGE.multiplayer]: [
    { entry: 0x17, coin: 'HOTSEAT', target: HOTSEAT }, { entry: 0x2d, coin: 'NETZWERKNEU', target: LAN }, { entry: 0x2c, coin: 'NETZWERKDAZU', target: LAN_JOIN },
  ],
  [PAGE.extras]: [
    { entry: 0x2f, coin: 'MEDAILLEN', target: { page: PAGE.medals } }, { entry: 0x05, coin: 'REKORDE', target: { page: PAGE.records } },
    { entry: 0x30, coin: 'BESTZEITEN', target: { page: PAGE.times } }, { entry: 0x06, coin: 'CREDITS', target: { page: PAGE.credits } },
    { entry: 0x38, coin: 'MOVIES', target: { page: PAGE.movies } },
  ],
  [PAGE.options]: [
    { entry: 0x03, coin: 'NEUERSPIELER', target: { page: PAGE.players } },
    { entry: 0x0a, coin: 'AUFLOESUNG', target: PANEL }, { entry: 0x0b, coin: 'TEXTURDETAIL', target: PANEL },
    { entry: 0x0c, coin: 'FARBTIEFE', target: PANEL }, { entry: 0x0d, coin: 'SOUND', target: PANEL },
  ],
  [PAGE.confirm]: [{ entry: 0x10, coin: 'JA', target: { remove: true } }, { entry: 0x11, coin: 'NEIN', target: { remove: false } }],
  [PAGE.quit]: [{ entry: 0x10, coin: 'JA', target: { quit: true } }, { entry: 0x11, coin: 'NEIN', target: { quit: false } }],
};

const activeMask = (p: Profiles): number => p.list[p.active]?.mask ?? 0;
const isLevelPage = (page: Page): boolean => LEVEL_PAGES.includes(page);

/** The entries of a list page, in their order from the top. */
export function rowsOf({ page, profiles }: Pick<MenuView, 'page' | 'profiles'>): readonly Row[] {
  const fixed = FIXED[page];
  if (fixed) return fixed;
  if (isLevelPage(page)) return levelRows(LEVEL_PAGES.indexOf(page) + 1, activeMask(profiles));
  if (page === PAGE.movies) {
    const listed = new Set(listedMovies(activeMask(profiles)).map((m) => m.clip));
    return MOVIE_ROWS.filter(([, , clip]) => listed.has(clip)).map(([entry, picture, clip]) => (
      { entry, coin: 'MOVIES', picture: small(`Movie_${picture}`), target: { kind: 'movie', clip } }));
  }
  if (page === PAGE.remove) return playerRows(profiles, 0x1f, 'JA').filter((r) => r.profile !== profiles.active);
  if (page !== PAGE.start && page !== PAGE.players) return [];
  const rows: Row[] = [{ entry: 0x62, coin: 'NEUERSPIELER', target: { page: PAGE.newPlayer } }, ...playerRows(profiles, 0x64)];
  if (page === PAGE.players && profiles.list.length > 1) rows.push({ entry: 0x63, coin: 'LOESCHEN', target: { page: PAGE.remove } });
  return rows;
}

const SHIFTED: ReadonlySet<Page> = new Set([
  PAGE.remove, PAGE.campaigns, ...LEVEL_PAGES, PAGE.players, PAGE.options, PAGE.tutorials, PAGE.movies,
]);
/** Pages whose list stands further left, to make room for the help window. */
export const isShifted = (page: Page): boolean => SHIFTED.has(page);
export const hasBack = (page: Page): boolean => page !== PAGE.start && page !== PAGE.quit;

export const ROW_SIZE = { w: 265, h: 38 } as const;
/** Top left corner of visible row i of n (0x488360). */
export function rowPlace(i: number, count: number, shifted: boolean): { x: number; y: number } {
  const n = Math.min(count, VISIBLE_ROWS);
  const pitch = Math.trunc(240 / n);
  return { x: shifted ? 155 : 267, y: ((562 - (n - 1) * pitch) >> 1) + i * pitch };
}

export const LIST_TOP = { map: 372, queen: 426 } as const;

const TRACK = { top: 422, length: 112 } as const;
/** Top of the slider beside the open list of landscapes, and the first row that belongs to a place of it. */
export const thumbTop = (scroll: number): number => TRACK.top + Math.trunc((TRACK.length * scroll) / (LIST_ROWS.map - LIST_VISIBLE.map));
export const scrollAt = (y: number): number => Math.round(((y - TRACK.top) * (LIST_ROWS.map - LIST_VISIBLE.map)) / TRACK.length);

function freePlayControls({ free, open, scroll }: MenuView): Control[] {
  const at = (key: string, id: number, x: number, y: number, w: number, h: number, off = false): Control => ({ key, id, x, y, w, h, off });
  const list = (name: 'queen' | 'map', id: number): Control[] => {
    const y = LIST_TOP[name];
    return [at(`list ${name}`, id, 56, y, 98, 26), at(`list ${name}`, id, 154, y, 26, 26)];
  };
  const rows = (name: 'queen' | 'map'): Control[] => Array.from({ length: LIST_VISIBLE[name] }, (_, i) =>
    at(`item ${i}`, i, 59, LIST_TOP[name] + 26 + 15 * i, 95, 15, open !== name));
  return [
    at('back', 239, 658, 475, 109, 30),
    at('own rules', 392, 528, 475, 109, 30),
    ...[0, 1, 2, 3].map((m) => at(`mode ${m}`, 388 + m, 39, 56 + 34 * m, 155, 30)),
    at('start', 437, 658, 507, 109, 64),
    at('enemies -', 1040, 40, 224, 23, 26, free.enemies <= 1), at('enemies +', 1041, 88, 224, 23, 26, free.enemies >= 3),
    at('level -', 1040, 122, 224, 23, 26, free.level <= 1), at('level +', 1041, 170, 224, 23, 26, free.level >= CPU_LEVELS),
    ...list('queen', 0), ...rows('queen'),
    at('thumb', 1, 157, thumbTop(open === 'map' ? scroll : 0), 19, 10, open !== 'map'),
    at('up', 1, 154, 398, 26, 26, open !== 'map'), at('down', 1, 154, 544, 26, 26, open !== 'map'),
    ...list('map', 1), ...rows('map'),
  ];
}

const control = (key: string, id: number, x: number, y: number, w: number, h: number, off = false): Control => ({ key, id, x, y, w, h, off });

/** Left edges of the tabs, and the right edge of the last one. */
export const TABS: Partial<Record<Page, readonly number[]>> = {
  [PAGE.records]: [29, 400, 772], [PAGE.times]: [29, 213, 400, 588, 772],
};
const TAB_IDS: Partial<Record<Page, readonly number[]>> = { [PAGE.records]: [2000, 2002], [PAGE.times]: [2000, 2001, 2002, 2003] };
export const MEDAL_CELLS = 15;

/** Top left corner of the picture of medal category i. */
export const medalPlace = (i: number): { x: number; y: number } =>
  (i < 12 ? { x: 58 + 113 * (i % 4), y: 83 + 129 * Math.trunc(i / 4) } : { x: 598, y: 83 + 129 * (i - 12) - (i === 12 ? 1 : 0) });

function extrasControls({ page }: MenuView): Control[] | null {
  if (page === PAGE.credits) return [control('back', 0, 0, 0, 800, 600)];
  if (page !== PAGE.medals && page !== PAGE.records && page !== PAGE.times) return null;
  const back = control('back', 239, 572, 540, 155, 30);
  if (page === PAGE.medals) {
    const cells = Array.from({ length: MEDAL_CELLS }, (_, i) => control(
      `medal ${i}`, 0, i < 12 ? 41 + 113 * (i % 4) : 581, 95 + 129 * (i < 12 ? Math.trunc(i / 4) : i - 12), 108, 122));
    return [...cells, back];
  }
  const xs = TABS[page]!;
  return [back, ...TAB_IDS[page]!.map((id, t) => control(`tab ${t}`, id, xs[t]!, 43, xs[t + 1]! - xs[t]!, 24))];
}

/** The values beside the options list: how many the highlighted row shows. */
export const panelSlots = (row: number | null): number => [0, 1, 1, 2, 3][row ?? 0] ?? 0;
export const SOUNDS = ['effects', 'music', 'speech'] as const;

/** Value of slot k of the panel and the highest one. The port cannot change the resolution and the colour depth. */
export function panelValue({ row, options, depth }: MenuView, k: number): { value: number; most: number; fixed: boolean } {
  if (row === 2) return { value: DETAILS.indexOf(options.detail), most: DETAILS.length - 1, fixed: false };
  if (row === 4) return { value: options[SOUNDS[k]!], most: VOLUME_STEPS, fixed: false };
  return { value: row === 3 ? depth[k]! : 0, most: 0, fixed: true };
}

function panelControls(view: MenuView): Control[] {
  return Array.from({ length: panelSlots(view.row) }, (_, k) => {
    const { value, most, fixed } = panelValue(view, k);
    return [
      control(`set ${k} -`, 1040 + 2 * k, 500, 234 + 44 * k, 23, 26, fixed || value <= 0),
      control(`set ${k} +`, 1041 + 2 * k, 688, 234 + 44 * k, 23, 26, fixed || value >= most),
    ];
  }).flat();
}

/** Every area of a page that reacts to a click. A later one lies above an earlier one, as in the game. */
export function controlsOf(view: MenuView): Control[] {
  if (view.page === PAGE.freePlay) return freePlayControls(view);
  const extras = extrasControls(view);
  if (extras) return extras;
  if (view.page === PAGE.newPlayer) {
    return [
      { key: 'emblem -', id: 5000, x: 349, y: 284, w: 23, h: 26, off: false },
      { key: 'emblem +', id: 5001, x: 429, y: 284, w: 23, h: 26, off: false },
      { key: 'back', id: 278, x: 408, y: 348, w: 109, h: 30, off: false },
      { key: 'ok', id: 382, x: 284, y: 348, w: 109, h: 30, off: view.typed.trim() === '' },
    ];
  }
  const rows = rowsOf(view);
  // The question before leaving has the back button too, switched off and not drawn.
  const out: Control[] = view.page === PAGE.options ? panelControls(view) : [];
  if (view.page !== PAGE.start) out.push(control('back', 3000, 300, 490, 204, 49, view.page === PAGE.quit));
  if (rows.length > VISIBLE_ROWS) {
    const x = isShifted(view.page) ? 268 : 380;
    out.push({ key: 'up', id: 3001, x, y: 136, w: 40, h: 33, off: view.scroll <= 0 });
    out.push({ key: 'down', id: 3002, x, y: 430, w: 40, h: 33, off: view.scroll >= rows.length - VISIBLE_ROWS });
  }
  for (let i = 0; i < Math.min(rows.length, VISIBLE_ROWS); i++) {
    const row = rows[view.scroll + i]!;
    out.push({ key: `row ${view.scroll + i}`, id: i, ...rowPlace(i, rows.length, isShifted(view.page)), ...ROW_SIZE, off: row.target === undefined });
  }
  return out;
}

/** The control under a point. While a drop-down list is open, only its own parts react. */
export function controlAt(view: MenuView, x: number, y: number): Control | null {
  const inside = (c: Control): boolean => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h;
  const hit = controlsOf(view).reverse().find((c) => inside(c) && !(c.off && /^(item|up|down|thumb)/.test(c.key)));
  if (!hit || view.open === null) return hit ?? null;
  return /^(item|up|down|thumb|list)/.test(hit.key) ? hit : null;
}

export function firstView(profiles: Profiles, page: Page): MenuView {
  return {
    page, row: 0, scroll: 0, profiles, doomed: -1, free: { mode: 0, enemies: 1, level: 1, map: 0, queen: 0 },
    open: null, typed: '', emblem: 0, tab: 0, records: newRecords(), options: DEFAULTS, screen: '800 x 600', depth: [1, 1],
    seconds: 0, hover: null, pressed: null,
  };
}

const goTo = (view: MenuView, page: Page): MenuView =>
  ({ ...view, page, row: page === PAGE.freePlay ? null : 0, scroll: 0, open: null, typed: '', emblem: 0, tab: 0, seconds: 0, hover: null, pressed: null });

const PARENT: Partial<Record<Page, Page>> = {
  [PAGE.remove]: PAGE.players, [PAGE.confirm]: PAGE.players, [PAGE.players]: PAGE.options, [PAGE.movies]: PAGE.extras,
  [PAGE.medals]: PAGE.extras, [PAGE.records]: PAGE.extras, [PAGE.times]: PAGE.extras, [PAGE.credits]: PAGE.extras,
  ...Object.fromEntries(LEVEL_PAGES.map((page) => [page, PAGE.campaigns])),
};

export interface Step { readonly view: MenuView; readonly effect?: Effect }

export function goBack(view: MenuView): Step {
  if (view.open !== null) return { view: { ...view, open: null, row: null, scroll: 0 } };
  if (view.page === PAGE.main || view.page === PAGE.start) return { view: goTo(view, PAGE.quit) };
  if (view.page === PAGE.quit) return { view: goTo(view, view.profiles.list.length ? PAGE.main : PAGE.start) };
  if (view.page === PAGE.newPlayer && view.profiles.list.length === 0) return { view: goTo(view, PAGE.start) };
  return { view: goTo(view, PARENT[view.page] ?? PAGE.main) };
}

/** Moves the highlighted row and keeps it visible. */
export function moveRow(view: MenuView, row: number): MenuView {
  const [count, visible] = view.page === PAGE.freePlay
    ? view.open ? [LIST_ROWS[view.open], LIST_VISIBLE[view.open]] : [0, 0]
    : [rowsOf(view).length, VISIBLE_ROWS];
  if (count === 0) return view;
  const to = Math.max(0, Math.min(count - 1, row));
  return { ...view, row: to, scroll: Math.max(Math.min(view.scroll, to), to - visible + 1) };
}

export function scrollBy(view: MenuView, by: number): MenuView {
  const list = view.page === PAGE.freePlay ? view.open : null;
  const hidden = list ? LIST_ROWS[list] - LIST_VISIBLE[list] : rowsOf(view).length - VISIBLE_ROWS;
  return { ...view, scroll: Math.max(0, Math.min(hidden, view.scroll + by)) };
}

function chosen({ free }: MenuView): Choice {
  const random = <T>(place: number, value: T): T | undefined => (place === 0 ? undefined : value);
  return {
    kind: 'free', mode: free.mode, enemies: free.enemies, cpuLevel: free.level,
    ...(random(free.map, true) && { map: FREE_MAPS[free.map - 1]! }), ...(random(free.queen, true) && { queen: free.queen - 1 }),
  };
}

function follow(view: MenuView, row: Row | undefined): Step {
  const target = row?.target;
  if (target === undefined) return { view };
  if ('kind' in target) return { view, effect: target };
  if ('panel' in target) return { view };
  if ('quit' in target) return target.quit ? { view, effect: { kind: 'leave' } } : goBack(view);
  if ('remove' in target) {
    const profiles = target.remove ? deleteProfile(view.profiles, view.doomed) : view.profiles;
    return { view: goTo({ ...view, profiles, doomed: -1 }, PAGE.players) };
  }
  if ('profile' in target) {
    if (view.page === PAGE.remove) return { view: { ...goTo(view, PAGE.confirm), doomed: target.profile } };
    return { view: goTo({ ...view, profiles: selectProfile(view.profiles, target.profile) },
      view.page === PAGE.start ? PAGE.main : PAGE.options) };
  }
  // With ten players the game stays on its page.
  if (target.page === PAGE.newPlayer && view.profiles.list.length >= PROFILE_SLOTS) return { view };
  return { view: goTo(view, target.page) };
}

function pressFree(view: MenuView, key: string): Step {
  const { free, open } = view;
  const set = (change: Partial<FreePlay>): Step => ({ view: { ...view, free: { ...free, ...change } } });
  const [what, arg = ''] = key.split(' ');
  const by = arg === '+' ? 1 : -1;
  if (what === 'mode') return set({ mode: Number(arg) as Mode });
  if (what === 'enemies') return set({ enemies: free.enemies + by });
  if (what === 'level') return set({ level: free.level + by });
  if (what === 'start') return { view, effect: { kind: 'play', choice: chosen(view) } };
  if (what === 'own') return { view, effect: OWN_RULES };
  if (what === 'list') return { view: { ...view, open: open === arg ? null : arg as 'map' | 'queen', row: null, scroll: 0 } };
  if (what === 'item' && open) {
    const place = view.scroll + Number(arg);
    return { view: { ...view, free: { ...free, [open]: place }, open: null, row: null, scroll: 0 } };
  }
  return { view };
}

/** What a click on a control does. */
export function press(view: MenuView, key: string): Step {
  if (!controlsOf(view).some((c) => c.key === key && !c.off)) return { view };
  if (key === 'back') return goBack(view);
  if (key === 'up' || key === 'down') return { view: scrollBy(view, key === 'up' ? -1 : 1) };
  if (view.page === PAGE.freePlay) return pressFree(view, key);
  const [what, arg, sign] = key.split(' ');
  if (what === 'tab') return { view: { ...view, tab: Number(arg) } };
  if (what === 'medal') return { view };
  if (what === 'set') {
    const next = panelValue(view, Number(arg)).value + (sign === '+' ? 1 : -1);
    const change = view.row === 2 ? { detail: DETAILS[next]! } : { [SOUNDS[Number(arg)]!]: next };
    return { view: { ...view, options: { ...view.options, ...change } } };
  }
  if (view.page === PAGE.newPlayer) {
    if (key === 'ok') {
      return { view: goTo({ ...view, profiles: addProfile(view.profiles, view.typed, view.emblem) }, PAGE.main) };
    }
    return { view: { ...view, emblem: (view.emblem + (key.endsWith('+') ? 1 : EMBLEMS - 1)) % EMBLEMS } };
  }
  return follow(view, rowsOf(view)[Number(key.slice(4))]);
}

/** Takes over what was typed; the game knows no character that its fonts do not have. */
export const typeName = (view: MenuView, text: string, charset: string): MenuView =>
  ({ ...view, typed: [...text].filter((c) => c === ' ' || charset.includes(c)).join('').slice(0, NAME_LENGTH) });
