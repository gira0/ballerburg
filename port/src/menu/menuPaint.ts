// What the menus draw, in the game's order (P8.4h, notes/P8.4h-original-menus.md): the list page 0x4889e0, the free-play
// page 0x490e00 with its drop-down lists 0x467760, and the new-player page 0x497cf0. The result is a list of calls like
// the ones the original gives its renderer, so tools_src/menu_paint.py can compare the two.

import { medalOf } from '../campaign/records.js';
import { TEXT_SHADOW, wrapText, type Align, type FontName } from '../render/gameFont.js';
import { fieldFrame, SMALL_FRAME, windowFrame, type Blit } from '../render/gameFrame.js';
import { isWon, LEVELS } from '../campaign/missions.js';
import {
  controlsOf, emblemOf, hasBack, isShifted, LIST_TOP, LIST_VISIBLE, MAP_PICTURES, PAGE, rowPlace, rowsOf,
  thumbTop, type Control, type MenuView, type Row,
} from './menuPages.js';

export type Call =
  /** A negative width mirrors the picture; x is then its right edge. */
  | { readonly kind: 'picture'; readonly name: string; readonly from: Blit }
  | { readonly kind: 'fill'; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly colour: string }
  | { readonly kind: 'text'; readonly font: FontName; readonly text: string; readonly x: number; readonly y: number; readonly align: Align; readonly colour: string };

/** The user's own words and the widths of their fonts. */
export interface Words {
  /** String of ml_tooltips.dat. */
  tip(index: number): string;
  /** String of ml_phrasen.dat. */
  phrase(index: number): string;
  length(font: FontName, text: string): number;
}

/** String numbers of ml_phrasen.dat. */
const PHRASE = {
  back: 239, quit: 241, main: 635, mode: 388, own: 392, start: 437, random: 441, queen: 109, land: 352, rank: 457,
  enemies: 483, level: 484, typeName: 508, pickEmblem: 509, freeHelp: 570, options: 636, tutorial: 638, campaigns: 639,
  multiplayer: 640, extras: 641, movies: 642, free: 645, players: 646, remove: 647, section: 657, complete: 658,
  ok: 382, cancel: 278,
} as const;

const HEADINGS: Record<number, number> = {
  [PAGE.main]: PHRASE.main, [PAGE.start]: PHRASE.players, [PAGE.players]: PHRASE.players, [PAGE.remove]: PHRASE.remove,
  [PAGE.confirm]: PHRASE.remove, [PAGE.extras]: PHRASE.extras, [PAGE.options]: PHRASE.options, [PAGE.tutorials]: PHRASE.tutorial,
  [PAGE.multiplayer]: PHRASE.multiplayer, [PAGE.movies]: PHRASE.movies,
};

const BLACK = '#000000', WHITE = '#ffffff', PALE = '#f5f5ff', LIT = '#ffeb9b', PICKED = '#ffff69', HELD = '#73b964', DIM = 'rgba(0,0,0,0.510)';
const VERSION = { text: '(c) 2001 Ascaron, Version 1.00', colour: 'rgba(245,245,255,0.502)' };

const art = (name: string): string => `Images\\MenuItems\\32Bit\\${name}.tga`;
const BUTTONS = [1, 2, 3, 4, 5].map((n) => art(`mainbuttons0${n}`)) as [string, string, string, string, string];
const FRAME = art('0640Karte');
const page = (name: string): string => `Images\\MenuItems\\${name}.jpg`;

class Sheet {
  readonly calls: Call[] = [];
  constructor(private readonly words: Words) {}

  picture(name: string, sx: number, sy: number, w: number, h: number, x: number, y: number, dw = w, dh = h): void {
    this.calls.push({ kind: 'picture', name, from: { sx, sy, sw: w, sh: h, x, y, w: dw, h: dh } });
  }
  blits(blits: readonly Blit[]): void { for (const from of blits) this.calls.push({ kind: 'picture', name: FRAME, from }); }
  fill(x: number, y: number, w: number, h: number, colour: string): void { this.calls.push({ kind: 'fill', x, y, w, h, colour }); }
  text(font: FontName, text: string, x: number, y: number, align: Align, colour: string): void {
    if (text !== '') this.calls.push({ kind: 'text', font, text, x, y, align, colour });
  }
  box(text: string, x: number, y: number, width: number, line: number): void {
    const font = { length: (word: string) => this.words.length('small', word) };
    for (const p of wrapText(font, text, { x, y, width, line, gap: 5, colour: WHITE })) {
      this.text('small', p.text, p.x + TEXT_SHADOW.offset, p.y + TEXT_SHADOW.offset, 'left', TEXT_SHADOW.colour);
      this.text('small', p.text, p.x, p.y, 'left', p.colour);
    }
  }
}

/** Row of a button picture: normal, under the pointer, held down, off. */
function stateOf(view: MenuView, c: Control): 0 | 1 | 2 | 3 {
  if (c.off) return 3;
  return view.pressed === c.key ? 2 : view.hover === c.key ? 1 : 0;
}
const ink = (state: number, normal = BLACK): string => (state === 1 ? LIT : normal);

function time(units: number): string {
  return `${Math.trunc(units / 3600)}h ${Math.trunc(units / 60) % 60}m ${units % 60}s`;
}

const MEDALS = 15;
/** Points of a bronze, silver and gold medal, and the points that each of the eight ranks needs (0x482760). */
const MEDAL_POINTS = [0, 1, 3, 5] as const;
const RANK_POINTS = [0, 5, 10, 20, 30, 45, 60, 75] as const;
function rankOf(bands: readonly number[]): number {
  const points = bands.reduce<number>((sum, band) => sum + MEDAL_POINTS[band]!, 0);
  return RANK_POINTS.filter((needed) => points >= needed).length - 1;
}

/** Puts the player's facts into a label or a help text ("$v", "$l0", "$m3", "$z08" ...). */
function filled(text: string, view: MenuView, row: Row, words: Words): string {
  const { profiles } = view;
  const own = profiles.list[profiles.active];
  const shown = row.profile === undefined ? own : profiles.list[row.profile];
  const bands = Array.from({ length: MEDALS }, (_, i) => medalOf(shown?.medals ?? 0, i));
  return text.replace(/\$(z\d\d|[lm]\d|[vVt])/g, (_, code: string) => {
    const n = Number(code.slice(1));
    switch (code[0]) {
      case 'v': return shown?.name ?? '';
      case 'V': return own?.name ?? '';
      case 't': return words.phrase(PHRASE.rank + rankOf(bands));
      case 'm': return String(bands.filter((band) => band === n).length);
      case 'z': return time(own?.best[n] ?? 0);
      default: {
        const won = Array.from({ length: LEVELS }, (_x, i) => isWon(shown?.mask ?? 0, { chapter: n + 1, level: i + 1 })).filter(Boolean).length;
        return won === 0 ? '-' : won === LEVELS ? words.phrase(PHRASE.complete) : `${words.phrase(PHRASE.section)} ${won}`;
      }
    }
  });
}

/** Label of a row, for the screen and for screen readers. */
export const labelOf = (view: MenuView, row: Row, words: Words): string => filled(words.tip(2 * row.entry), view, row, words);

function helpWindow(sheet: Sheet, view: MenuView, row: Row, words: Words): void {
  const help = filled(words.tip(2 * row.entry + 1), view, row, words);
  sheet.blits(windowFrame(SMALL_FRAME, 425, 170, 355, 260));
  if (view.page === PAGE.options) {
    sheet.picture(art('optionen_steinblende'), 0, 0, 326, 186, 440, 187);
    sheet.box(help, 449, 192, 312, 16);
  } else if (row.picture) {
    sheet.picture(row.picture, 0, 0, 320, 230, 442, 185);
    sheet.box(help, 444, 181, 316, 16);
  } else sheet.box(help, 441, 182, 323, 16);
}

function listPage(sheet: Sheet, view: MenuView, words: Words): void {
  const shifted = isShifted(view.page);
  const left = shifted ? 112 : 0;
  const rows = rowsOf(view);
  const row = rows[view.row ?? 0];
  const own = view.profiles.list[view.profiles.active];

  sheet.picture(page('mainmenu_bck'), 0, 0, 800, 600, 0, 0);
  sheet.picture(BUTTONS[0], 4, 152, 241, 66, 281, 45);
  sheet.picture(art('maindrachen_links'), 0, 0, 152, 370, 138 - left, 115);
  sheet.picture(art('maindrachen_rechts'), 0, 0, 152, 370, 512 - left, 115);
  if (row) {
    const coin = `Images\\MenuItems\\Symbole\\${row.coin}.tga`;
    // Coins with a face are mirrored on the left side; emblems and the two below look the same from both sides.
    const plain = row.coin === 'JA' || row.coin === 'TUTORIALS' || row.coin.startsWith('WAPPEN');
    sheet.picture(coin, 0, 0, 92, 92, (plain ? 148 : 240) - left, 253, plain ? 92 : -92);
    if (!shifted) sheet.picture(coin, 0, 0, 92, 92, 560, 252);
  }
  if (own && view.page !== PAGE.start) {
    sheet.text('normal', own.name, 10, 10, 'left', WHITE);
    sheet.picture(`Images\\Wappen\\Wappen${String(emblemOf(own) + 1).padStart(2, '0')}.tga`, 0, 0, 64, 64, 2, 34);
  }
  if (shifted && row) helpWindow(sheet, view, row, words);

  const controls = controlsOf(view);
  for (const c of [...controls].reverse()) {
    const state = stateOf(view, c);
    if (c.key === 'back') sheet.picture(BUTTONS[1], 0, 49 * (state % 3), 204, 49, c.x, c.y);
    else if (c.key === 'up') sheet.picture(BUTTONS[1], 0, 199 + 33 * state, 40, 33, c.x, c.y);
    else if (c.key === 'down') sheet.picture(BUTTONS[1], 40, 199 + 33 * state, 40, 33, c.x, c.y);
    else sheet.picture(BUTTONS[0], 0, 38 * state, c.w, c.h, c.x, c.y);
  }
  sheet.text('tiny', VERSION.text, 792, 576, 'right', VERSION.colour);
  sheet.text('normal', words.phrase(HEADINGS[view.page] ?? PHRASE.campaigns), 400, 66, 'centre', PALE);
  const back = controls.find((c) => c.key === 'back');
  if (hasBack(view.page) && back) {
    sheet.text('normal', words.phrase(view.page === PAGE.main ? PHRASE.quit : PHRASE.back), 400, 499, 'centre', ink(stateOf(view, back)));
  }
  for (const c of controls.filter(({ key }) => key.startsWith('row'))) {
    const label = labelOf(view, rows[Number(c.key.slice(4))]!, words);
    const { y } = rowPlace(c.id, rows.length, shifted);
    const font = (['normal', 'small', 'tiny'] as const).find((f) => f === 'tiny' || words.length(f, label) <= 154)!;
    sheet.text(font, label, 400 - left, y + 9, 'centre', ink(stateOf(view, c)));
  }
}

function thinFrame(sheet: Sheet): void {
  const B = BUTTONS[2];
  for (const x of [68, 82, 96, 110, 124, 138, 151]) {
    sheet.picture(B, 119, 121, 14, 3, x, 363);
    sheet.picture(B, 119, 104, 14, 3, x, 263);
  }
  sheet.picture(B, 116, 120, 4, 4, 66, 362);
  sheet.picture(B, 132, 120, 4, 4, 165, 362);
  sheet.picture(B, 116, 104, 4, 4, 66, 263);
  sheet.picture(B, 132, 104, 4, 4, 165, 263);
  for (const y of [266, 280, 294, 308, 322, 336, 349]) {
    sheet.picture(B, 116, 107, 3, 14, 66, y);
    sheet.picture(B, 133, 107, 3, 14, 166, y);
  }
}

const listWord = (words: Words, list: 'map' | 'queen', place: number): string =>
  words.phrase(place === 0 ? PHRASE.random : (list === 'map' ? PHRASE.land : PHRASE.queen) + place - 1);

function dropDown(sheet: Sheet, view: MenuView, words: Words, list: 'map' | 'queen'): void {
  const B = BUTTONS[2];
  const y = LIST_TOP[list];
  const open = view.open === list;
  if (open) {
    const end = list === 'map' ? 557 : 522; // the height is a little more than the rows need
    sheet.picture(B, 51, 108, 3, 18, 72, y + 26, 94, end - y - 26);
    for (const [sx, w, x] of [[34, 16, 56], [55, 15, 165]] as const) {
      for (let at = end; at > y + 13; at -= 3) sheet.picture(B, sx, 115, w, 3, x, at);
    }
    sheet.picture(B, 34, 117, 16, 13, 56, end);
    for (let x = 72; x < 165; x += 3) sheet.picture(B, 51, 117, 3, 13, x, end);
    sheet.picture(B, 55, 117, 15, 13, 165, end);
    if (list === 'map') {
      sheet.picture(B, 180, 0, 26, 26, 154, 396);
      sheet.picture(B, 206, 0, 26, 26, 154, 544);
      for (let at = 422; at <= 544; at += 2) sheet.picture(B, 206, 0, 26, 2, 154, at);
      sheet.picture(B, 116, 124, 19, 10, 157, thumbTop(view.scroll));
    }
  }
  sheet.picture(B, 34, 104, 16, 26, 56, y);
  for (let x = 72; x <= 153; x += 3) sheet.picture(B, 51, 104, 3, 26, x, y);
  if (open) {
    sheet.picture(B, 48, 0, 26, 26, 154, y);
    for (let i = 0; i < LIST_VISIBLE[list]; i++) {
      const place = view.scroll + i;
      sheet.text('small', listWord(words, list, place), 108, y + 23 + 15 * i, 'centre', place === (view.row ?? view.free[list]) ? PICKED : WHITE);
    }
  }
  sheet.text('small', listWord(words, list, view.free[list]), 108, y + 1, 'centre', WHITE);
}

/** Line of help for what the pointer is on. */
const HELP: readonly (readonly [RegExp, number])[] = [
  [/^mode 0/, 0], [/^mode 1/, 1], [/^mode 2/, 2], [/^mode 3/, 3], [/^enemies/, 4], [/^level/, 5], [/^list map/, 6], [/^list queen/, 7],
  [/^own/, 8], [/^back/, 9], [/^start/, 10],
];
export function helpLine(view: MenuView): number | null {
  if (view.open) return view.open === 'map' ? 6 : 7;
  return HELP.find(([key]) => key.test(view.hover ?? ''))?.[1] ?? null;
}

function freePlayPage(sheet: Sheet, view: MenuView, words: Words): void {
  const { free } = view;
  const [, , B, startArt, wide] = BUTTONS;
  sheet.picture(page('szenario_bck'), 0, 0, 800, 600, 0, 0);
  sheet.text('normal', words.phrase(PHRASE.free), 400, 7, 'centre', WHITE);
  sheet.picture(page(`Szenario_${['Arcade', 'Schnellspiel', 'Taktik', 'Strategie'][free.mode]}`), 0, 0, 551, 395, 208, 55);
  const land = view.open === 'map' && view.row !== null ? view.row : free.map;
  sheet.picture(`Images\\Minikarten\\${MAP_PICTURES[land]}.jpg`, 0, 0, 100, 100, 68, 264);
  thinFrame(sheet);
  sheet.picture(B, 97, 0, 2, 26, 53, 224, 48, 26);
  sheet.picture(B, 97, 0, 2, 26, 135, 224, 48, 26);
  sheet.text('small', words.phrase(PHRASE.enemies), 75, 200, 'centre', BLACK);
  sheet.text('small', words.phrase(PHRASE.level), 157, 200, 'centre', BLACK);
  sheet.text('small', String(free.enemies), 75, 224, 'centre', WHITE);
  sheet.text('small', String(free.level), 157, 224, 'centre', WHITE);
  sheet.fill(25, 468, 492, 108, BLACK);
  sheet.blits(fieldFrame(SMALL_FRAME, 25, 468, 492, 108));
  const line = helpLine(view);
  if (line !== null) sheet.box(words.phrase(PHRASE.freeHelp + line), 33, 470, 475, 15);

  for (const c of controlsOf(view).reverse()) {
    const state = stateOf(view, c);
    const [what, arg] = c.key.split(' ');
    if (what === 'list' && c.w === 26) sheet.picture(B, 48, 26 * state, 26, 26, c.x, c.y);
    else if (what === 'thumb' && !c.off) sheet.picture(B, 116, 124, 19, 10, c.x, c.y);
    else if (what === 'enemies' || what === 'level') sheet.picture(B, arg === '+' ? 100 : 74, 26 * state, 23, 26, c.x, c.y);
    else if (what === 'start') {
      sheet.picture(startArt, 0, 64 * state, 109, 64, c.x, c.y);
      sheet.text('normal', words.phrase(PHRASE.start), 712, 527, 'centre', state === 2 ? HELD : ink(state, WHITE));
    } else if (what === 'mode') {
      const own = Number(arg) === free.mode;
      sheet.picture(wide, 0, 30 * state, 155, 30, c.x, c.y);
      if (own) sheet.picture(wide, 0, 60, 155, 30, c.x, c.y);
      sheet.text('small', words.phrase(PHRASE.mode + Number(arg)), 116, c.y + 3, 'centre', own ? BLACK : ink(state));
    } else if (what === 'own' || what === 'back') {
      sheet.picture(wide, 0, 120 + 30 * state, 109, 30, c.x, c.y);
      sheet.text('small', words.phrase(what === 'own' ? PHRASE.own : PHRASE.back), c.x + 54, 478, 'centre', ink(state));
    }
  }
  const lists = ['queen', 'map'] as const;
  for (const list of [...lists.filter((l) => l !== view.open), ...lists.filter((l) => l === view.open)]) dropDown(sheet, view, words, list);
}

function newPlayerPage(sheet: Sheet, view: MenuView, words: Words): void {
  const [, , B, , wide] = BUTTONS;
  sheet.picture(page('mainmenu_bck'), 0, 0, 800, 600, 0, 0);
  sheet.picture(BUTTONS[0], 4, 152, 241, 66, 281, 45);
  sheet.fill(0, 0, 800, 600, DIM);
  sheet.blits(windowFrame(SMALL_FRAME, 200, 140, 400, 280));
  sheet.blits(fieldFrame(SMALL_FRAME, 230, 170, 340, 220));
  sheet.fill(234, 174, 332, 212, DIM);
  sheet.picture(B, 97, 0, 2, 26, 362, 284, 80, 26);
  for (const c of controlsOf(view).reverse()) {
    const state = stateOf(view, c);
    if (c.key.startsWith('emblem')) sheet.picture(B, c.key.endsWith('+') ? 100 : 74, 26 * state, 23, 26, c.x, c.y);
    else {
      sheet.picture(wide, 0, 120 + 30 * state, 109, 30, c.x, c.y);
      sheet.text('small', words.phrase(c.key === 'ok' ? PHRASE.ok : PHRASE.cancel), c.x + 54, 351, 'centre', ink(state));
    }
  }
  sheet.text('small', words.phrase(PHRASE.typeName), 400, 182, 'centre', WHITE);
  sheet.text('small', words.phrase(PHRASE.pickEmblem), 400, 240, 'centre', WHITE);
  sheet.picture(B, 34, 104, 16, 26, 242, 208);
  sheet.picture(B, 51, 104, 3, 26, 258, 208, 284, 26);
  sheet.picture(B, 55, 104, 15, 26, 542, 208);
  sheet.picture(`Images\\Wappen\\Wappen${String(view.emblem + 1).padStart(2, '0')}.tga`, 0, 0, 64, 64, 368, 270);
  sheet.text('small', view.typed, 400, 208, 'centre', WHITE);
  sheet.text('small', '_', 400 + (words.length('small', view.typed) >> 1), 208, 'left', WHITE);
}

export function paintMenu(view: MenuView, words: Words): Call[] {
  const sheet = new Sheet(words);
  if (view.page === PAGE.freePlay) freePlayPage(sheet, view, words);
  else if (view.page === PAGE.newPlayer) newPlayerPage(sheet, view, words);
  else listPage(sheet, view, words);
  return sheet.calls;
}
