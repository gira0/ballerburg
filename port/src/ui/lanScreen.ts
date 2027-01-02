// The network page before a match, laid out as the original's screens (P8.6ao): the lobby ("Multiplayer", on
// multiplayer_bck.jpg) and the choice of a game, 800x600, with the art and words of the user's own files. Positions were
// measured on the original running under Wine (notes/P8.6ao-lan-screens.md). The page's own controls are moved over the
// painted ones and made clear, so that the keyboard, screen readers and the page's script use them as before.

import { MenuArt } from '../menu/menuArt.js';
import { BUTTONS, FRAME, type Call } from '../menu/menuPaint.js';
import { CHARSET, type FontName } from '../render/gameFont.js';
import type { GameFiles } from '../render/gameFiles.js';
import { fieldFrame, SMALL_FRAME, windowFrame } from '../render/gameFrame.js';
import { CPU_LEVELS } from '../campaign/setup.js';
import { MAX_SEATS } from '../net/protocol.js';
import { choiceOf, type LobbyRoom } from './lanLobby.js';
import { CAMPAIGNS } from '../campaign/missions.js';
import { themeOf } from '../render/levelScene.js';
import { levelNumber } from '../castles.js';

const BLACK = '#000000', WHITE = '#f5f5ff', LIT = '#ffeb9b', DIM = '#5a5a60';
/** The game's phrases. */
const PHRASE = {
  ready: 238, chooseGame: 381, ok: 382, mode: 388, free: 393, team: 396, player: 397, name: 398, queen: 399, abort: 402,
  title: 403, gold: 432, time: 425, start: 437, search: 439, random: 441,
  /** The four queens, in the order of the realms. */
  queens: 109,
} as const;
/** One landscape picture (Images\\Minikarten) of each theme; not the level's own map. */
const LAND: Readonly<Record<string, string>> = { Grass: 'ga01', Wueste: 's13', Schnee: 'wi07', Vulkan: 'v19', Alien: 'a01' };
const PICTURES = ['Arcade', 'Schnellspiel', 'Taktik', 'Strategie'];
/** Row centres of the player table, and the middle of each mode tab. */
const ROWS = [88, 115, 142, 169];
const TABS = [101, 250, 399, 548];

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
const box = (x: number, y: number, w: number, h: number): Box => ({ x, y, w, h });

export interface LanScreen {
  /** Takes the art from these files; until it is there the page stays as it was. */
  load(files: GameFiles): Promise<void>;
  /** The room the player waits in, or undefined. */
  room(room: LobbyRoom | undefined): void;
}

const STYLE = `
#lanScreen { position: fixed; inset: 0; z-index: 10; background: #000; display: none; align-items: center; justify-content: center; }
html.lanScreen body:not(.match) { overflow: hidden; }
html.lanScreen body:not(.match) #lanScreen { display: flex; }
html.lanScreen body:not(.match) #volume { z-index: 11; top: auto !important; left: auto !important; right: 0.3rem !important; bottom: 0.3rem !important; }
#lanScreen .board { position: relative; width: min(100vw, 133.333vh); aspect-ratio: 4 / 3; container-type: inline-size;
  font: 1.6cqw/1.35 Georgia, serif; color: ${WHITE}; }
#lanScreen canvas.art { position: absolute; inset: 0; width: 100%; height: 100%; }
#lanScreen .at { position: absolute !important; margin: 0 !important; padding: 0; box-sizing: border-box; min-width: 0 !important; }
#lanScreen .clear { opacity: 0; cursor: pointer; font: inherit; }
#lanScreen .clear:disabled { cursor: default; }
#lanScreen .clear:focus-visible { opacity: 0.35; outline: 2px solid ${LIT}; }
#lanScreen .gone { position: absolute; left: 0; top: 0; width: 1px; height: 1px; opacity: 0; pointer-events: none; overflow: hidden; }
#lanScreen .talk { display: flex; flex-direction: column; overflow: hidden; font-size: 1.3cqw; }
#lanScreen .talk > * { margin: 0 !important; background: none !important; border: 0 !important; padding: 0 !important; }
#lanScreen .talk > #chat { flex: 1; min-height: 0; display: flex; flex-direction: column; position: static; width: auto; }
#lanScreen .talk > #chat[hidden], #lanScreen .talk > [hidden] { display: none; }
#lanScreen #chat [role=log] { flex: 1; max-height: none !important; }
#lanScreen #chat form { display: flex; gap: 1cqw; }
#lanScreen .talk input { flex: 1; min-width: 0; font: inherit; color: ${WHITE}; background: #12141c; border: 1px solid #b39a5c; }
#lanScreen .talk button { font: inherit; color: ${BLACK}; background: #b9aeb0; border: 1px solid #333; border-radius: 1cqw; cursor: pointer; }
/* The skin's large button plates do not fit into the chat box. */
#lanScreen .talk button { position: static !important; min-width: 0 !important; min-height: 0 !important; color: ${BLACK} !important;
  border: 1px solid #333 !important; border-image: none !important; background: #b9aeb0 !important; padding: 0 1cqw !important; }
#lanScreen .talk button::after { display: none !important; }
#lanScreen #inviteRow { display: flex; gap: 1cqw; align-items: center; }
#lanScreen #rooms { display: flex; flex-direction: column; align-items: stretch; overflow-y: auto; }
#lanScreen #rooms button { font: inherit; color: ${WHITE}; background: none; border: 0; text-align: left; cursor: pointer; }
#lanScreen .choices { position: absolute; z-index: 2; overflow-y: auto; display: flex; flex-direction: column;
  background: #272e2d; border: 2px solid #b39a5c; border-radius: 1cqw; box-shadow: 0 0.5cqw 2cqw #000c; }
#lanScreen .choices button { font: inherit; color: ${WHITE}; background: none; border: 0; padding: 0.25cqw 1cqw; text-align: left;
  white-space: nowrap; cursor: pointer; flex: none; }
#lanScreen .choices button[aria-selected=true] { background: #b39a5c55; }
#lanScreen .choices button:hover, #lanScreen .choices button:focus { color: ${LIT}; background: #12141c; outline: 0; }
#lanScreen #rooms button:hover, #lanScreen #rooms button:focus-visible { color: ${LIT}; }
`;

export function mountLanScreen(): LanScreen {
  const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
  const asked = new URLSearchParams(location.search).has('join');
  let searching = asked;
  let art: MenuArt | undefined;
  let lobby: LobbyRoom | undefined;
  let queued = false;

  const holder = document.createElement('div');
  holder.id = 'lanScreen';
  const board = document.createElement('div');
  board.className = 'board';
  const canvas = document.createElement('canvas');
  canvas.className = 'art';
  canvas.width = 800;
  canvas.height = 600;
  canvas.setAttribute('aria-hidden', 'true');
  board.append(canvas);
  holder.append(board);

  /** Where a borrowed element came from; the match gets chat and the like back. */
  const home = new Map<HTMLElement, Comment>();
  function borrow(element: HTMLElement, to: HTMLElement = board): void {
    if (element.parentElement === to) return;
    if (!home.has(element) && element.parentNode) {
      const mark = document.createComment(element.id);
      element.before(mark);
      home.set(element, mark);
    }
    to.append(element);
  }
  function giveBack(): void {
    for (const [element, mark] of home) {
      mark.replaceWith(element);
      element.classList.remove('at', 'clear', 'gone');
      element.removeAttribute('style');
    }
    home.clear(); // else every call would move them again, and the page's watcher would call for ever
  }

  /** Puts an element over a part of the picture, or out of sight where the screen has no place for it now. */
  function place(element: HTMLElement, at: Box | undefined, clear = true): void {
    borrow(element);
    element.classList.toggle('at', at !== undefined);
    element.classList.toggle('clear', at !== undefined && clear);
    element.classList.toggle('gone', at === undefined);
    const css = at === undefined ? '' : `left:${at.x / 8}%;top:${at.y / 6}%;width:${at.w / 8}%;height:${at.h / 6}%`;
    if (element.style.cssText.replace(/[\s;]/g, '') !== css.replace(/[\s;]/g, '')) element.style.cssText = css;
  }

  // The browser's own drop-down cannot be styled, so a press on one of the boxes opens a list of the screen instead.
  let choices: HTMLElement | undefined;
  let listedFor: HTMLSelectElement | undefined;
  function closeChoices(): void {
    choices?.remove();
    choices = undefined;
  }
  function openChoices(select: HTMLSelectElement): void {
    closeChoices();
    const list = document.createElement('div');
    list.className = 'choices';
    list.setAttribute('role', 'listbox');
    list.setAttribute('aria-label', select.getAttribute('aria-label') ?? select.id);
    const done = (): void => {
      closeChoices();
      select.focus();
    };
    for (const option of select.options) {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.selected));
      item.textContent = option.text;
      item.addEventListener('click', () => {
        done();
        select.value = option.value;
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      list.append(item);
    }
    list.addEventListener('keydown', (e) => {
      const items = [...list.children] as HTMLButtonElement[];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'ArrowDown') items[Math.min(at + 1, items.length - 1)]!.focus();
      else if (e.key === 'ArrowUp') items[Math.max(at - 1, 0)]!.focus();
      else if (e.key === 'Escape' || e.key === 'Tab') done();
      else return;
      e.preventDefault();
    });
    // Below its box, or above it near the bottom of the screen; never wider than what is left of the screen.
    const at = select.offsetTop + select.offsetHeight, below = board.clientHeight - at;
    const up = select.offsetTop > below;
    list.style.minWidth = `${select.offsetWidth}px`;
    list.style.maxHeight = `${Math.min(up ? select.offsetTop : below, board.clientHeight * 0.45)}px`;
    if (up) list.style.bottom = `${board.clientHeight - select.offsetTop}px`;
    else list.style.top = `${at}px`;
    board.append(list);
    list.style.left = `${Math.min(select.offsetLeft, board.clientWidth - list.offsetWidth)}px`;
    choices = list;
    listedFor = select;
    (list.querySelector<HTMLElement>('[aria-selected=true]') ?? list.querySelector('button'))?.focus();
  }
  const listed = (target: EventTarget | null): HTMLSelectElement | undefined =>
    target instanceof HTMLSelectElement && target.parentElement === board && !target.disabled ? target : undefined;
  board.addEventListener('mousedown', (e) => {
    const select = listed(e.target);
    if (!select || e.button !== 0) return;
    e.preventDefault();
    openChoices(select);
  });
  board.addEventListener('keydown', (e) => {
    const select = listed(e.target);
    if (!select || !['Enter', ' '].includes(e.key)) return;
    e.preventDefault();
    openChoices(select);
  });
  addEventListener('pointerdown', (e) => {
    if (!choices?.contains(e.target as Node)) closeChoices();
  }, true);
  addEventListener('resize', closeChoices);

  const own = (id: string, label: string, options: readonly (readonly [string, string])[]): HTMLSelectElement => {
    const select = document.createElement('select');
    select.id = id;
    select.setAttribute('aria-label', label);
    for (const [value, text] of options) select.add(new Option(text, value));
    return select;
  };
  const button = (id: string, label: string, press: () => void): HTMLButtonElement => {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.addEventListener('click', press);
    return b;
  };

  // Each row after the first is open to a person, closed, or a computer castle; the relay knows only how many of each.
  const seatKinds = [1, 2, 3].map((row) => own(`lanRow${row}`, `Player ${row + 1}`, [
    ['person', 'Player'], ['free', 'Free'],
    ...Array.from({ length: CPU_LEVELS }, (_, i) => [String(i + 1), `Computer, level ${i + 1}`] as const),
  ]));
  function seatsChanged(changed?: HTMLSelectElement): void {
    const values = seatKinds.map((s) => s.value);
    const computers = Math.min(values.filter((v) => v !== 'free' && v !== 'person').length, MAX_SEATS - 2);
    const people = Math.max(1, Math.min(values.filter((v) => v === 'person').length, MAX_SEATS - 1 - computers));
    const level = changed && Number(changed.value) ? changed.value : $<HTMLSelectElement>('cpuLevel').value;
    $<HTMLSelectElement>('seats').value = String(people + 1);
    $<HTMLSelectElement>('computers').value = String(computers);
    $<HTMLSelectElement>('cpuLevel').value = level;
    schedule();
  }
  for (const select of seatKinds) select.addEventListener('change', () => seatsChanged(select));

  const tabs = TABS.map((_, mode) => button(`lanMode${mode}`, PICTURES[mode]!, () => {
    $<HTMLSelectElement>('mode').value = String(mode);
    schedule();
  }));
  const leave = button('lanLeave', 'Back', () => {
    if (searching && !asked && !lobby) {
      searching = false; // back to the screen it was opened from
      schedule();
    } else location.href = lobby ? 'lan.html' : 'menu.html';
  });
  const find = button('lanFind', 'Find a game', () => {
    searching = true;
    $('refresh').click();
    schedule();
  });
  const search = button('lanSearch', 'Search for games', () => $('refresh').click());
  const join = button('lanOk', 'Join the first game', () => $('rooms').querySelector('button')?.click());

  const talk = document.createElement('div');
  talk.className = 'talk';

  /** What of the word the game's font has. */
  const plain = (text: string): string => [...text].filter((c) => CHARSET.includes(c)).join('');
  const chosen = (id: string): string => {
    const select = $<HTMLSelectElement>(id);
    return select.options[select.selectedIndex]?.text ?? '';
  };

  class Sheet {
    readonly calls: Call[] = [];
    picture(name: string, sx: number, sy: number, sw: number, sh: number, x: number, y: number, w = sw, h = sh): void {
      this.calls.push({ kind: 'picture', name, from: { sx, sy, sw, sh, x, y, w, h } });
    }
    text(value: string, x: number, y: number, colour = BLACK, align: 'left' | 'centre' = 'centre', font: FontName = 'small'): void {
      this.calls.push({ kind: 'text', font, text: plain(value), x, y, align, colour });
    }
    /** The rounded field of the player table: `list` gives it the arrow of a list, `dark` the colour of one to press. */
    pill(at: Box, dark: boolean, list = false): void {
      const B = BUTTONS[2], sy = dark ? 104 : 130, right = at.x + at.w;
      this.picture(B, 34, sy, 16, 26, at.x, at.y, 16, at.h);
      this.picture(B, 51, sy, 3, 26, at.x + 16, at.y, at.w - 31, at.h);
      this.picture(B, 55, sy, 15, 26, right - 15, at.y, 15, at.h);
      if (list) this.picture(B, 48, 0, 26, 26, right - 26, at.y, 26, at.h);
    }
    /** A pill button of the sheet mainbuttons05. */
    press(at: Box, word: string, off = false): void {
      const short = at.w < 130;
      this.picture(BUTTONS[4], 0, (short ? 120 : 0) + (off ? 90 : 0), short ? 107 : 153, 30, at.x, at.y, at.w, at.h);
      this.text(word, at.x + at.w / 2, at.y + Math.round(at.h / 2) - 10, off ? DIM : BLACK);
    }
    /** A round button of the sheet mainbuttons04: 0 green, 2 lit, 3 red. */
    round(at: Box, word: string, state: number, off = false): void {
      this.picture(BUTTONS[3], 0, state * 64, 109, 64, at.x, at.y, at.w, at.h);
      this.text(word, at.x + at.w / 2, at.y + at.h / 2 - 9, off ? DIM : state === 3 ? LIT : BLACK, 'centre', 'normal');
    }
  }

  /** The dots of the seats, in the colours of the castles on the map. */
  const DOTS = ['#4f8cff', '#e0524c', '#3fbf6a', '#c77dff'];
  function dot(context: CanvasRenderingContext2D, y: number, colour: string | undefined): void {
    context.beginPath();
    context.arc(48, y, 9.5, 0, Math.PI * 2);
    const shade = context.createRadialGradient(45, y - 3, 1, 48, y, 10);
    shade.addColorStop(0, '#ffffff');
    shade.addColorStop(0.45, colour ?? '#808080');
    shade.addColorStop(1, colour ?? '#6a6a6a');
    context.fillStyle = shade;
    context.fill();
    context.lineWidth = 1.5;
    context.strokeStyle = '#222';
    context.stroke();
  }

  function paintLobby(sheet: Sheet, words: MenuArt, dots: (string | undefined)[]): void {
    const word = (p: keyof typeof PHRASE): string => words.phrase(PHRASE[p]);
    const mode = Number($<HTMLSelectElement>('mode').value);
    sheet.picture('Images\\MenuItems\\multiplayer_bck.jpg', 0, 0, 800, 600, 0, 0);
    sheet.text(word('title'), 400, 8, WHITE, 'centre', 'normal');
    for (const [key, x] of [['team', 93], ['player', 255], ['name', 430], ['queen', 581]] as const) sheet.text(word(key), x, 56);
    sheet.text('Gold', 154, 56);

    const realm = $<HTMLSelectElement>('realm'), team = $<HTMLSelectElement>('team');
    const computers = lobby?.computers ?? Number($<HTMLSelectElement>('computers').value);
    const people = lobby?.players.length ?? Number($<HTMLSelectElement>('seats').value);
    const level = $<HTMLSelectElement>('cpuLevel').value;
    let mine = false;
    for (const [row, middle] of ROWS.entries()) {
      const y = middle - 13;
      const person = row < people ? lobby?.players[row] ?? null : null;
      const computer = row >= people && row < people + computers;
      const me = lobby ? row === lobby.seat : row === 0;
      const taken = me || computer || person !== null;
      const choice = computer ? undefined : choiceOf(person, row);
      dots[row] = taken ? DOTS[row] : undefined;
      // Team and queen: the player's own row takes the choice.
      const change = me && lobby !== undefined;
      sheet.pill(box(65, y, 58, 25), change, change);
      sheet.pill(box(125, y, 58, 25), false);
      sheet.pill(box(536, y, 93, 25), change, change);
      if (me) {
        mine = true;
        place(team, box(65, y, 58, 25));
        place(realm, box(536, y, 93, 25));
        team.disabled = realm.disabled = !change;
      }
      if (taken) {
        sheet.text(choice ? String(choice.team + 1) : String(row + 1), 88, y + 4, WHITE);
        sheet.text('x1.0', 148, y + 4, WHITE);
        if (choice) sheet.text(CAMPAIGNS[choice.realm]!, change ? 570 : 582, y + 4, WHITE); // the queen by her land: her full title is too wide
      }
      const setting = !lobby && row > 0;
      sheet.pill(box(186, y, 139, 25), setting, setting);
      const kind = computer ? `Computer ${level}` : taken ? words.phrase(468)
        : row < people ? (lobby ? word('free') : words.phrase(468)) : word('free');
      sheet.text(kind, 248, y + 4, WHITE);
      sheet.pill(box(328, y, 204, 25), false);
      const name = me ? choice?.name ?? '' : person ? choice?.name ?? '' : '';
      sheet.text(name, 430, y + 4, WHITE);
      if (person?.ready) sheet.picture(BUTTONS[2], 233, 1, 21, 21, 506, y + 2);
    }
    if (!mine) {
      place(team, undefined);
      place(realm, undefined);
    }
    for (const [i, select] of seatKinds.entries()) {
      const row = i + 1;
      select.value = row < people ? 'person' : row < people + computers ? level : 'free';
      place(select, lobby ? undefined : box(186, ROWS[row]! - 13, 139, 25));
    }

    // The map: its picture and the list of the levels.
    const land = levelNumber($<HTMLSelectElement>('level').value);
    if (land !== undefined) sheet.picture(`Images\\Minikarten\\${LAND[themeOf(land)]}.jpg`, 0, 0, 100, 100, 650, 50, 102, 102);
    sheet.pill(box(644, 158, 121, 25), !lobby, !lobby);
    sheet.text($<HTMLSelectElement>('level').value, 697, 163, WHITE);
    place($('level'), lobby ? undefined : box(644, 158, 121, 25));

    for (const [i, x] of TABS.entries()) {
      sheet.text(words.phrase(PHRASE.mode + i), x, 200, i === mode ? WHITE : BLACK, 'centre', 'normal');
      place(tabs[i]!, box(x - 74, 197, 147, 22));
      tabs[i]!.disabled = lobby !== undefined;
      tabs[i]!.setAttribute('aria-pressed', String(i === mode));
    }
    sheet.picture(`Images\\MenuItems\\Multiplayer_${PICTURES[mode]}.jpg`, 0, 0, 745, 242, 28, 222);
    const settings = [['minutes', word('time'), 110], ['gold', word('gold'), 480]] as const;
    for (const [id, label, x] of settings) {
      sheet.calls.push({ kind: 'fill', colour: 'rgba(20,18,18,0.72)', x: x - 8, y: 429, w: id === 'minutes' ? 308 : 268, h: 31 });
      sheet.text(label, x, 437, WHITE, 'left');
      const at = box(x + (id === 'minutes' ? 172 : 132), 432, 120, 25);
      sheet.pill(at, !lobby, !lobby);
      sheet.text(chosen(id), at.x + 47, at.y + 4, WHITE);
      place($(id), lobby ? undefined : at);
    }

    // Bottom right: leave, and what starts the match.
    sheet.press(box(660, 477, 104, 27), word('abort'));
    place(leave, box(660, 477, 104, 27));
    const ready = $<HTMLButtonElement>('ready'), create = $<HTMLButtonElement>('create');
    const invite = $<HTMLButtonElement>('invite'), back = $<HTMLButtonElement>('back');
    const green = box(658, 508, 108, 62), red = box(529, 508, 108, 62);
    if (lobby) {
      const isReady = lobby.players[lobby.seat]?.ready === true;
      sheet.round(green, word('ready'), isReady ? 2 : 0, ready.disabled);
    } else {
      sheet.round(red, word('start'), 3, create.disabled);
      sheet.press(box(529, 477, 110, 27), 'Einladen', invite.disabled);
    }
    place(ready, lobby ? green : undefined);
    place(create, lobby ? undefined : red);
    place(invite, lobby ? undefined : box(529, 477, 110, 27));
    if (!$('backRow').hidden) {
      sheet.press(box(660, 545, 104, 27), 'Zurück', back.disabled);
      place(back, box(660, 545, 104, 27));
    } else place(back, undefined);
    if (!lobby) sheet.press(box(660, 511, 104, 27), word('search'));
    place(find, lobby ? undefined : box(660, 511, 104, 27));

    sheet.calls.push({ kind: 'fill', colour: '#272e2d', x: 32, y: 467, w: 488, h: 129 });
    place(talk, box(38, 470, 476, 123), false);
    for (const id of ['status', 'lobbyNote', 'inviteRow', 'chat']) borrow($(id), talk);
    for (const element of [search, join, $('rooms')]) place(element, undefined);
  }

  function paintSearch(sheet: Sheet, words: MenuArt): void {
    const word = (p: keyof typeof PHRASE): string => words.phrase(PHRASE[p]);
    sheet.picture('Images\\MenuItems\\mainmenu_bck.jpg', 0, 0, 800, 600, 0, 0);
    for (const from of windowFrame(SMALL_FRAME, 245, 184, 312, 236)) sheet.calls.push({ kind: 'picture', name: FRAME, from });
    for (const from of fieldFrame(SMALL_FRAME, 270, 208, 262, 180)) sheet.calls.push({ kind: 'picture', name: FRAME, from });
    sheet.text(word('chooseGame'), 310, 224, WHITE, 'left');
    sheet.calls.push({ kind: 'fill', colour: '#272e2d', x: 302, y: 246, w: 210, h: 98 });
    const rooms = $('rooms');
    place(rooms, box(308, 250, 198, 90), false);
    sheet.press(box(285, 356, 70, 27), word('ok'), rooms.querySelector('button') === null);
    sheet.press(box(364, 356, 70, 27), word('search'));
    sheet.press(box(443, 356, 70, 27), word('abort'));
    place(join, box(285, 356, 70, 27));
    place(search, box(364, 356, 70, 27));
    place(leave, box(443, 356, 70, 27));
    sheet.calls.push({ kind: 'fill', colour: 'rgba(0,0,0,0.7)', x: 100, y: 540, w: 600, h: 40 });
    place(talk, box(110, 546, 580, 30), false);
    borrow($('status'), talk);
    for (const id of ['create', 'invite', 'ready', 'back', 'level', 'minutes', 'gold', 'realm', 'team']) place($(id), undefined);
    for (const element of [...tabs, ...seatKinds, find]) place(element, undefined);
  }

  let generation = 0;
  async function paint(): Promise<void> {
    queued = false;
    if (!art) return;
    if (document.body.classList.contains('match')) {
      closeChoices();
      giveBack();
      return;
    }
    watch.disconnect();
    const sheet = new Sheet();
    const dots: (string | undefined)[] = [];
    // The page's boxes that the tabs and rows stand for: out of sight, but a script can still set them.
    for (const id of ['mode', 'seats', 'computers', 'cpuLevel', 'room', 'refresh']) place($(id), undefined);
    const dialog = searching && !lobby;
    if (dialog) paintSearch(sheet, art);
    else paintLobby(sheet, art, dots);
    // A repaint leaves an open list alone, unless its box is gone or shut.
    if (listedFor && (listedFor.disabled || !listedFor.classList.contains('at'))) closeChoices();
    observe();
    const mine = ++generation;
    await art.prepare(sheet.calls);
    if (mine !== generation) return;
    const context = canvas.getContext('2d')!;
    art.draw(context, sheet.calls);
    if (!dialog) for (const [row, y] of ROWS.entries()) dot(context, y, dots[row]);
  }

  function schedule(): void {
    if (queued || !art) return;
    queued = true;
    requestAnimationFrame(() => void paint());
  }
  const watch = new MutationObserver(schedule);
  const observe = (): void => {
    watch.observe(document.body, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ['class', 'disabled', 'hidden'] });
  };

  return {
    async load(files) {
      if (art) return;
      try {
        const found = await MenuArt.load(files);
        const needed = new Sheet();
        needed.picture('Images\\MenuItems\\multiplayer_bck.jpg', 0, 0, 800, 600, 0, 0);
        await found.prepare(needed.calls);
        if (art) return;
        art = found;
      } catch (error) {
        console.info(`No game screens: ${(error as Error).message}`);
        document.documentElement.removeAttribute('data-cover'); // the plain page it is
        return;
      }
      const style = document.createElement('style');
      style.textContent = STYLE;
      document.head.append(style);
      document.body.append(holder);
      document.documentElement.classList.add('lanScreen');
      document.documentElement.removeAttribute('data-cover');
      document.addEventListener('change', schedule);
      // The queens by the game's names, in the list as on the screen.
      for (const option of $<HTMLSelectElement>('realm').options) option.text = art.phrase(PHRASE.queens + Number(option.value));
      observe();
      schedule();
      if (searching) $('refresh').click();
    },
    room(room) {
      lobby = room;
      schedule();
    },
  };
}
