// What the menus draw, in the game's order (P8.4h, notes/P8.4h-original-menus.md): the list page 0x4889e0, the free-play
// page 0x490e00 with its drop-down lists 0x467760, the new-player page 0x497cf0, and of the Extras screens the medals
// 0x48c1b0, the records 0x48cc30, the best times 0x48dfc0 and the credits 0x48b620 (P8.4ha). The result is a list of calls like
// the ones the original gives its renderer, so tools_src/menu_paint.py can compare the two.

import { medalOf, NO_TIME, type RecordEntry } from '../campaign/records.js';
import { VOLUME_STEPS } from '../sounds.js';
import { TEXT_SHADOW, wrapText, type Align, type FontName } from '../render/gameFont.js';
import { fieldFrame, SMALL_FRAME, windowFrame, type Blit } from '../render/gameFrame.js';
import { isWon, LEVELS } from '../campaign/missions.js';
import {
  controlsOf, emblemOf, hasBack, isShifted, LIST_TOP, LIST_VISIBLE, MAP_PICTURES, medalPlace, MEDAL_CELLS, PAGE,
  panelSlots, panelValue, rowPlace, rowsOf, TABS, thumbTop, type Control, type MenuView, type Row,
} from './menuPages.js';

export type Call =
  /** A negative width mirrors the picture; x is then its right edge. */
  | { readonly kind: 'picture'; readonly name: string; readonly from: Blit; readonly alpha?: number }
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
  ok: 382, cancel: 278, medals: 643, records: 644, singleTab: 480, campaignTab: 476, categories: 442, rankLabel: 465,
  singleplayer: 682, multiplayerHead: 683, quitQuestion: 637, gold: 126, peasants: 100, points: 482,
  resolutions: 487, details: 493, depths: 496, resolution: 498, detail: 499, depth: 500, sound: 502,
} as const;

const HEADINGS: Record<number, number> = {
  [PAGE.main]: PHRASE.main, [PAGE.start]: PHRASE.players, [PAGE.players]: PHRASE.players, [PAGE.remove]: PHRASE.remove,
  [PAGE.confirm]: PHRASE.remove, [PAGE.extras]: PHRASE.extras, [PAGE.options]: PHRASE.options, [PAGE.tutorials]: PHRASE.tutorial,
  [PAGE.multiplayer]: PHRASE.multiplayer, [PAGE.movies]: PHRASE.movies, [PAGE.quit]: PHRASE.quitQuestion,
};

const BLACK = '#000000', WHITE = '#ffffff', PALE = '#f5f5ff', LIT = '#ffeb9b', PICKED = '#ffff69', HELD = '#73b964', DIM = 'rgba(0,0,0,0.510)';
const SHADE = 'rgba(0,0,0,0.502)', BAR = '#f0d469';
/** Colour of a holder's name by the team (first colour of the records at 0x51a498). */
const TEAM_COLOURS = ['#800000', '#1e5274', '#004000', '#e0e000'] as const;
/** Words of the nine records (0x48cc30). */
const RECORD_LABELS = [244, 245, 246, 247, 248, 251, 253, 255, 256] as const;
/** Help line of each medal category, after the free-play ones. */
const MEDAL_HELP = [47, 48, 49, 50, 51, 52, 53, 54, 57, 56, 55, 58, 56, 57, 58] as const;
/** Cell of the thumbnail sheets for each mission (0x48dfc0). */
const TIME_PICTURES = [
  0, 2, 5, 1, 15, 19, 0, 12, 8, 12, 9, 14, 17, 18, 21, 26, 17, 3, 15, 16, 26, 25, 21, 24, 10, 4, 15, 23, 22, 21, 26, 24,
];
const VERSION = { text: '(c) 2001 Ascaron, Version 1.00', colour: 'rgba(245,245,255,0.502)' };

const art = (name: string): string => `Images\\MenuItems\\32Bit\\${name}.tga`;
export const BUTTONS = [1, 2, 3, 4, 5].map((n) => art(`mainbuttons0${n}`)) as [string, string, string, string, string];
export const FRAME = art('0640Karte');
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
      if (!p.ends) this.text('small', p.text, p.x + TEXT_SHADOW.offset, p.y + TEXT_SHADOW.offset, 'left', TEXT_SHADOW.colour);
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
  if (own && view.page !== PAGE.start && view.page !== PAGE.quit) {
    sheet.text('normal', own.name, 10, 10, 'left', WHITE);
    sheet.picture(`Images\\Wappen\\Wappen${String(emblemOf(own) + 1).padStart(2, '0')}.tga`, 0, 0, 64, 64, 2, 34);
  }
  if (shifted && row) helpWindow(sheet, view, row, words);
  if (view.page === PAGE.options) optionValues(sheet, view, words);

  const controls = controlsOf(view);
  for (const c of [...controls].reverse()) {
    const state = stateOf(view, c);
    if (c.key.startsWith('set')) sheet.picture(BUTTONS[2], c.key.endsWith('+') ? 100 : 74, 26 * state, 23, 26, c.x, c.y);
    else if (c.key === 'back' && !hasBack(view.page)) continue;
    else if (c.key === 'back') sheet.picture(BUTTONS[1], 0, 49 * (state % 3), 204, 49, c.x, c.y);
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

/** The values beside the highlighted row of the options page. */
function optionValues(sheet: Sheet, view: MenuView, words: Words): void {
  for (let k = 0; k < panelSlots(view.row); k++) {
    const y = 234 + 44 * k;
    const { value } = panelValue(view, k);
    sheet.picture(BUTTONS[2], 97, 0, 2, 26, 513, y, 188, 26);
    const label = [PHRASE.resolution, PHRASE.detail, PHRASE.depth + k, PHRASE.sound + k][view.row! - 1]!;
    sheet.text('small', words.phrase(label), 605, y - 20, 'centre', WHITE);
    if (view.row === 4) sheet.fill(524, y + 4, Math.trunc((value * 162) / VOLUME_STEPS), 16, BAR);
    else {
      const shown = view.row === 1
        ? (typeof view.screen === 'string' ? view.screen : words.phrase(PHRASE.resolutions + view.screen))
        : words.phrase((view.row === 2 ? PHRASE.details : PHRASE.depths) + value);
      sheet.text('small', shown, 605, y, 'centre', WHITE);
    }
  }
}

/** The button that leaves an Extras screen. */
function leaveButton(sheet: Sheet, view: MenuView, words: Words): void {
  const back = controlsOf(view).find((c) => c.key === 'back')!;
  const state = stateOf(view, back);
  sheet.picture(BUTTONS[4], 0, 30 * state, back.w, back.h, back.x, back.y);
  sheet.text('small', words.phrase(PHRASE.back), 649, 543, 'centre', ink(state));
}

function medalsPage(sheet: Sheet, view: MenuView, words: Words): void {
  const [, , small, art] = BUTTONS;
  const word = view.profiles.list[view.profiles.active]?.medals ?? 0;
  const bands = Array.from({ length: MEDAL_CELLS }, (_, i) => medalOf(word, i));
  sheet.picture(page('medaillen_bck'), 0, 0, 800, 600, 0, 0);
  sheet.text('normal', words.phrase(PHRASE.medals), 400, 7, 'centre', WHITE);
  bands.forEach((band, i) => {
    const { x, y } = medalPlace(i);
    // Bronze, silver and gold lie one below the other, gold on top.
    if (band > 0) sheet.picture(art, 111, [155, 77, 0][band - 1]!, 68, [76, 78, 77][band - 1]!, x, y);
    sheet.text('tiny', words.phrase(PHRASE.categories + i), x + 34, y + 82, 'centre', PALE);
  });
  const rank = rankOf(bands);
  const name = words.phrase(PHRASE.rank + rank);
  const font = words.length('small', name) > 96 ? 'tiny' : 'small';
  sheet.text('small', words.phrase(PHRASE.rankLabel), 648, 476, 'centre', BLACK);
  sheet.text(font, name, 650, 503, 'centre', SHADE);
  sheet.text(font, name, 648, 501, 'centre', PALE);
  // The rank's badge, mirrored on the left of the name's place. The highest one comes from another sheet.
  const [sheetName, sx, sy, w, h] = rank < 7 ? [art, 181, 34 * rank, 72, 34] as const : [small, 136, 104, 71, 33] as const;
  sheet.picture(sheetName, sx, sy, w, h, 527 + w, 497, -w, h);
  sheet.picture(sheetName, sx, sy, w, h, 696, 497);
  sheet.fill(25, 468, 492, 108, BLACK);
  sheet.blits(fieldFrame(SMALL_FRAME, 25, 468, 492, 108));
  const cell = view.hover?.startsWith('medal') ? Number(view.hover.slice(6)) : null;
  if (cell !== null) sheet.box(words.phrase(PHRASE.freeHelp + MEDAL_HELP[cell]!), 33, 470, 475, 15);
  sheet.text('normal', words.phrase(PHRASE.singleplayer), 262, 51, 'centre', BLACK);
  sheet.text('normal', words.phrase(PHRASE.multiplayerHead), 632, 51, 'centre', BLACK);
  leaveButton(sheet, view, words);
}

/** The tabs of the records and the best times: the chosen one is bright, the others are shaded. */
function tabs(sheet: Sheet, view: MenuView, words: Words, first: number, idle: string): void {
  const xs = TABS[view.page]!;
  const edge = (x: number): void => {
    sheet.fill(x - 1, 41, 1, 27, '#9b9b9b');
    sheet.fill(x, 42, 1, 27, '#4f4f4f');
    sheet.fill(x + 1, 42, 1, 26, BLACK);
  };
  for (let t = 0; t < xs.length - 1; t++) {
    const x = xs[t]!, w = xs[t + 1]! - x;
    sheet.text('small', words.phrase(first + t), x + Math.trunc(w / 2), 43, 'centre', t === view.tab ? PALE : idle);
    if (t !== view.tab) sheet.fill(x, 43, w - 1, 24, 'rgba(0,0,0,0.251)');
    if (t > 0) edge(x);
    if (t < xs.length - 2) edge(xs[t + 1]!);
  }
}

/** A holder's name as far as it fits into its column (24 letters and 120 pixels). */
function fitted(name: string, words: Words): string {
  let n = 24;
  while (n > 0 && words.length('small', name.slice(0, n)) > 120) n--;
  return name.slice(0, n);
}

/** The winner above, and below it in brackets the others of that round. */
function holders(sheet: Sheet, words: Words, { holders: who }: RecordEntry, y: number): void {
  const colour = (team: number): string => TEAM_COLOURS[team] ?? BLACK;
  const winner = who[0] ?? { name: '', team: 0 };
  sheet.text('small', winner.name, 380, y, 'left', colour(winner.team));
  let x = 380, last = 0;
  const add = (text: string, ink_: string): void => {
    sheet.text('small', text, x, y + 16, 'left', ink_);
    x += words.length('small', text);
  };
  add('(', BLACK);
  for (let k = 1; k < 4; k++) {
    const other = who[k] ?? { name: '', team: 0 };
    const name = fitted(other.name, words);
    const width = words.length('small', name);
    if (k > 1 && width <= 4) continue;
    if (k > 1 && last > 4) add(', ', BLACK);
    add(name, colour(other.team));
    last = width;
  }
  add(')', BLACK);
}

const clock = (t: number): string => {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${Math.trunc(t / 3600)}h ${two(Math.trunc(t / 60) % 60)}m ${two(t % 60)}s`;
};

function recordsPage(sheet: Sheet, view: MenuView, words: Words): void {
  sheet.picture(page('highscore_bck'), 0, 0, 800, 600, 0, 0);
  sheet.text('normal', words.phrase(PHRASE.records), 400, 7, 'centre', WHITE);
  const list = view.records.lists[view.tab]!;
  list.forEach((entry, f) => {
    sheet.text('small', words.phrase(RECORD_LABELS[f]!), 40, 72 + 41 * f, 'left', BLACK);
    holders(sheet, words, entry, 72 + 41 * f);
  });
  list.forEach(({ value }, f) => {
    const text = f < 2 ? String(value) : f === 2 ? `${value}%` : f < 7 ? `${value} ${words.phrase(PHRASE.gold)}`
      : f === 7 ? `${value} ${words.phrase(PHRASE.peasants)}` : clock(value);
    sheet.text('small', text, 220, 72 + 41 * f, 'left', BLACK);
  });
  leaveButton(sheet, view, words);
  tabs(sheet, view, words, PHRASE.singleTab, 'rgba(0,0,0,0.784)');
}

function timesPage(sheet: Sheet, view: MenuView, words: Words): void {
  sheet.picture(page('highscore_bck'), 0, 0, 800, 600, 0, 0);
  sheet.text('normal', words.phrase(PHRASE.campaigns), 400, 7, 'centre', WHITE);
  for (let i = 0; i < LEVELS; i++) {
    const mission = view.tab * LEVELS + i;
    const kept = view.records.missions[mission] ?? { units: NO_TIME, points: 0, name: 'Ascaron' };
    const y = 82 + 48 * i;
    const cell = TIME_PICTURES[mission]!;
    sheet.text('small', `Level: ${i + 1}`, 128, y, 'left', BLACK);
    sheet.picture(page(cell < 15 ? 'rekorde_level' : 'rekorde_level2'),
      76 * (cell % 3), 50 * (Math.trunc(cell / 3) % 5), 76, 50, 40, y - 11);
    sheet.text('small', kept.name, 300, y, 'left', '#000040');
    sheet.text('small', clock(kept.units), 480, y, 'left', '#402000');
    sheet.text('small', `(${kept.points} ${words.phrase(PHRASE.points)})`, 600, y, 'left', '#400000');
  }
  leaveButton(sheet, view, words);
  tabs(sheet, view, words, PHRASE.campaignTab, BLACK);
}

/** Five pictures, one after the other; each fades over the one before in 2 pi seconds. */
function creditsPage(sheet: Sheet, view: MenuView): void {
  const picture = (n: number): string => page(`Credits${(n % 5) + 1}`);
  const n = Math.floor(view.seconds / (2 * Math.PI));
  const wave = (Math.sin((view.seconds - Math.PI) / 2) + 1) / 2; // the weight of the upper picture
  const [upper, lower] = n % 2 === 0 ? [n, n - 1] : [n - 1, n];
  sheet.fill(0, 0, 800, 600, BLACK);
  if (lower >= 0) sheet.picture(picture(lower), 0, 0, 800, 600, 0, 0);
  sheet.calls.push({ kind: 'picture', name: picture(upper), from: { sx: 0, sy: 0, sw: 800, sh: 600, x: 0, y: 0, w: 800, h: 600 }, alpha: wave });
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
  else if (view.page === PAGE.medals) medalsPage(sheet, view, words);
  else if (view.page === PAGE.records) recordsPage(sheet, view, words);
  else if (view.page === PAGE.times) timesPage(sheet, view, words);
  else if (view.page === PAGE.credits) creditsPage(sheet, view);
  else listPage(sheet, view, words);
  return sheet.calls;
}
