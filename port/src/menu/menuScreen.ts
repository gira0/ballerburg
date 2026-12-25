// The game's menus over the whole page (P8.4h): one 800x600 canvas that fills the window, run with mouse, touch or keys.

import { saveProfiles, type KeyValue, type Profiles } from '../campaign/profiles.js';
import { loadRecords } from '../campaign/records.js';
import { settings } from '../settings.js';
import { CHARSET } from '../render/gameFont.js';
import type { MenuArt } from './menuArt.js';
import { labelOf, paintMenu } from './menuPaint.js';
import {
  controlAt, controlsOf, firstView, goBack, moveRow, PAGE, panelSlots, press, rowsOf, scrollAt, scrollBy, typeName, VISIBLE_ROWS,
  type Control, type Effect, type MenuView, type Page, type Step,
} from './menuPages.js';

const WIDTH = 800, HEIGHT = 600;
/** A finger may miss a button by this many pixels of the screen. */
const FINGER = 14;
/** Way of a finger for one row of a long list, in pixels of the menu. */
const SWIPE = 34;

export interface MenuHost {
  readonly store: KeyValue;
  /** Does what a click asks for. A text that comes back is shown for a moment. */
  act(effect: Effect): Promise<string | void> | string | void;
  /** The stored players changed. */
  changed(profiles: Profiles): void;
}

export interface GameMenu {
  show(profiles: Profiles, page: Page): void;
  hide(): void;
  readonly shown: boolean;
  /** Takes over players that another tab changed. */
  update(profiles: Profiles): void;
  readonly view: MenuView | null;
  readonly canvas: HTMLCanvasElement;
}

const STYLE = `
#gameMenu { position: fixed; inset: 0; z-index: 500; background: #000; display: flex; align-items: center; justify-content: center; }
#gameMenu[hidden] { display: none; }
#gameMenu .stage { position: relative; aspect-ratio: 4 / 3; width: min(100vw, 133.333vh); width: min(100dvw, 133.333dvh); }
#gameMenu canvas { display: block; width: 100%; height: 100%; touch-action: none; user-select: none; -webkit-user-select: none; outline: none; }
#gameMenu input { position: absolute; left: 30.25%; top: 34.6%; width: 39.4%; height: 4.4%; font-size: 16px; opacity: 0; border: 0; padding: 0; }
#gameMenu .leave { position: absolute; right: 0; bottom: 0; margin: 0; padding: .3rem .6rem; font: 13px system-ui, sans-serif; color: #eee; background: rgba(0,0,0,.55); border: 1px solid #777; }
#gameMenu .keys { position: absolute; left: 0; bottom: 0; margin: 0; padding: .3rem .6rem; font: 13px system-ui, sans-serif; color: #eee; background: rgba(0,0,0,.55); border: 1px solid #777; }
#gameMenu .keys[hidden] { display: none; }
#gameMenu .note { position: absolute; left: 50%; bottom: 3rem; transform: translateX(-50%); padding: .5rem .8rem; font: 15px system-ui, sans-serif; color: #fff; background: rgba(0,0,0,.85); }
#gameMenu .note:empty { display: none; }
#gameMenu .said { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
`;

export function mountGameMenu(art: MenuArt, host: MenuHost): GameMenu {
  const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className = ''): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag);
    e.className = className;
    return e;
  };
  const style = make('style');
  style.textContent = STYLE;
  const root = make('div');
  root.id = 'gameMenu';
  root.hidden = true;
  const stage = make('div', 'stage');
  const canvas = make('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'Game menu. Arrow keys choose, Enter opens, Escape goes back.');
  // The phone's keyboard needs a real field; it lies invisibly on the painted one.
  const field = make('input');
  field.maxLength = 15;
  field.autocomplete = 'off';
  field.setAttribute('aria-label', 'Name of the new player');
  const leave = make('button', 'leave');
  leave.type = 'button';
  leave.textContent = 'Files and plain menu';
  const note = make('div', 'note');
  note.setAttribute('role', 'status');
  const said = make('div', 'said');
  said.setAttribute('aria-live', 'polite');
  // The keys have no page of the game's own.
  const keys = make('button', 'keys');
  keys.type = 'button';
  keys.textContent = 'Keys and more options';
  stage.append(canvas, field);
  root.append(stage, keys, leave, note, said);
  document.head.append(style);
  document.body.append(root);
  const context = canvas.getContext('2d')!;

  let view: MenuView | null = null;
  let busy = false; // an effect such as a film is running
  let noteTimer = 0;
  let round = 0;

  function draw(): void {
    if (!view) return;
    const mine = ++round;
    const calls = paintMenu(view, art);
    const paint = (): void => {
      if (mine !== round) return; // a newer picture is on its way
      art.draw(context, calls);
      canvas.dataset.page = String(view?.page);
    };
    // The old picture stays until all parts of the new one are there.
    const loading = art.prepare(calls);
    if (loading) void loading.then(paint);
    else paint();
  }

  function say(text: string): void {
    note.textContent = text;
    clearTimeout(noteTimer);
    noteTimer = window.setTimeout(() => { note.textContent = ''; }, 5000);
  }

  /** What the pages show and do not change themselves, read afresh. */
  const stored = (): Partial<MenuView> => ({
    records: loadRecords(host.store), options: settings.current,
    screen: `${Math.round(window.innerWidth * devicePixelRatio)} x ${Math.round(window.innerHeight * devicePixelRatio)}`,
  });

  /** Runs the fading pictures of the credits. */
  function roll(since: number): void {
    requestAnimationFrame((now) => {
      if (!view || view.page !== PAGE.credits || root.hidden) return;
      view = { ...view, seconds: Math.max(0, now - since) / 1000 };
      draw();
      roll(since);
    });
  }

  function become(next: MenuView): void {
    const old = view;
    if (next.page !== view?.page) note.textContent = '';
    view = next;
    keys.hidden = next.page !== PAGE.options;
    if (old && old.options !== next.options) {
      const { effects, music, speech, detail } = next.options;
      settings.update({ effects, music, speech, detail });
    }
    if (next.page === PAGE.credits && old?.page !== PAGE.credits) roll(performance.now());
    const naming = next.page === PAGE.newPlayer;
    field.hidden = !naming;
    if (naming && old?.page !== PAGE.newPlayer) { field.value = ''; field.focus({ preventScroll: true }); }
    if (!naming && old?.page === PAGE.newPlayer) canvas.focus({ preventScroll: true });
    if (old && old.profiles !== next.profiles) {
      saveProfiles(host.store, next.profiles);
      host.changed(next.profiles);
    }
    const row = rowsOf(next)[next.row ?? -1];
    const spoken = row ? labelOf(next, row, art) : next.hover ?? '';
    if (said.textContent !== spoken) said.textContent = spoken;
    draw();
  }

  async function take({ view: next, effect }: Step): Promise<void> {
    become(next);
    if (!effect) return;
    busy = true;
    try {
      const answer = await host.act(effect);
      if (answer) say(answer);
    } catch (e) {
      say((e as Error).message);
    } finally { busy = false; }
  }

  /** Highlights a control as the pointer or the keys reach it. */
  function point(control: Control | null, held = false): void {
    if (!view) return;
    const [what, number] = control?.key.split(' ') ?? [];
    const row = what === 'row' ? Number(number) : what === 'item' ? view.scroll + Number(number) : view.row;
    const hover = control && !control.off ? control.key : null;
    const pressed = held ? hover : null;
    if (row !== view.row || hover !== view.hover || pressed !== view.pressed) become({ ...view, row, hover, pressed });
  }

  // ---- mouse and touch ----

  const place = (e: PointerEvent | WheelEvent): [number, number] => {
    const box = canvas.getBoundingClientRect();
    return [((e.clientX - box.left) * WIDTH) / box.width, ((e.clientY - box.top) * HEIGHT) / box.height];
  };

  function under(e: PointerEvent): Control | null {
    if (!view) return null;
    const [x, y] = place(e);
    const hit = controlAt(view, x, y);
    if (hit || e.pointerType === 'mouse') return hit;
    const slack = (FINGER * WIDTH) / canvas.getBoundingClientRect().width;
    const away = (c: Control): number => Math.hypot(Math.max(c.x - x, 0, x - c.x - c.w), Math.max(c.y - y, 0, y - c.y - c.h));
    const near = controlsOf(view).filter((c) => !c.off && away(c) <= slack && (view!.open === null || controlAt(view!, c.x, c.y)?.key === c.key))
      .sort((a, b) => away(a) - away(b));
    return near[0] ?? null;
  }

  let held: { key: string | null; y: number; scroll: number; moved: boolean } | null = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (!view || busy || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    const control = under(e);
    held = { key: control?.key ?? null, y: place(e)[1], scroll: view.scroll, moved: false };
    point(control, true);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!view || busy) return;
    if (!held) { if (e.pointerType === 'mouse') point(under(e)); return; }
    const [, y] = place(e);
    if (held.key === 'thumb') {
      become(scrollBy(view, scrollAt(y - 5) - view.scroll));
      return;
    }
    const long = view.open === 'map' || (view.open === null && rowsOf(view).length > VISIBLE_ROWS);
    const list = view.open ? 'item' : 'row';
    if (e.pointerType !== 'mouse' && long && held.key?.startsWith(list) && (held.moved || Math.abs(y - held.y) > SWIPE)) {
      held.moved = true;
      const scrolled = scrollBy(view, held.scroll - Math.round((y - held.y) / SWIPE) - view.scroll);
      if (scrolled.scroll !== view.scroll) become({ ...scrolled, hover: null, pressed: null });
      return;
    }
    const control = under(e);
    point(control, control?.key === held.key);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!view || !held) return;
    const { key, moved } = held;
    held = null;
    const control = under(e);
    if (e.pointerType === 'mouse') point(control);
    else become({ ...view, hover: null, pressed: null });
    if (busy || moved || key === 'thumb') return;
    // A click beside an open list closes it, as in the game.
    if (view.open && !control) { if (key === null) become({ ...view, open: null, row: null, scroll: 0 }); return; }
    if (control && control.key === key) void take(press(view, key));
  });
  canvas.addEventListener('pointercancel', () => {
    held = null;
    if (view) become({ ...view, hover: null, pressed: null });
  });
  canvas.addEventListener('pointerleave', () => { if (view && !held && view.hover) become({ ...view, hover: null }); });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (view && !busy && e.deltaY !== 0) {
      const next = scrollBy(view, Math.sign(e.deltaY));
      if (next.scroll !== view.scroll) become(next);
    }
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---- keys ----

  /** Stops of the arrow keys on the free-play page. */
  const STOPS = ['mode 0', 'mode 1', 'mode 2', 'mode 3', 'enemies +', 'level +', 'list map', 'list queen', 'start', 'back'];

  function focusRow(row: number): void {
    const next = moveRow(view!, row);
    become({ ...next, hover: `row ${next.row}`, pressed: null });
  }

  function freeKey(key: string): boolean {
    const v = view!;
    if (v.open) {
      if (key === 'ArrowDown' || key === 'ArrowUp') become(moveRow(v, v.row === null ? v.free[v.open] : v.row + (key === 'ArrowDown' ? 1 : -1)));
      else if (key === 'Enter' || key === ' ') void take(v.row === null ? goBack(v) : press(v, `item ${v.row - v.scroll}`));
      else return false;
      return true;
    }
    const stop = v.hover === null ? -1 : STOPS.findIndex((s) => s.split(' ')[0] === v.hover!.split(' ')[0] && (!/^(mode|list)/.test(s) || s === v.hover));
    if (key === 'ArrowDown') become({ ...v, hover: STOPS[Math.min(stop + 1, STOPS.length - 1)]! });
    else if (key === 'ArrowUp') become({ ...v, hover: STOPS[Math.max(stop - 1, 0)]! });
    else if (key === 'ArrowLeft' || key === 'ArrowRight') {
      const what = v.hover?.split(' ')[0];
      if (what !== 'enemies' && what !== 'level') return false;
      const next = press(v, `${what} ${key === 'ArrowLeft' ? '-' : '+'}`).view;
      become({ ...next, hover: `${what} ${key === 'ArrowLeft' ? '-' : '+'}` });
    } else if (key === 'Enter' || key === ' ') {
      if (v.hover === null) return false;
      void take(press(v, v.hover)).then(() => { if (view?.open) become(moveRow(view, view.free[view.open])); });
    } else return false;
    return true;
  }

  function listKey(key: string): boolean {
    const v = view!;
    const row = v.row ?? 0;
    const lit = v.hover?.startsWith('row') ?? false;
    const step: Record<string, number> = {
      ArrowDown: lit ? row + 1 : row, ArrowUp: lit ? row - 1 : row, PageDown: row + VISIBLE_ROWS, PageUp: row - VISIBLE_ROWS, Home: 0, End: Infinity,
    };
    if (key in step) focusRow(step[key]!);
    else if (key === 'Enter' || key === ' ') void take(press(v, `row ${row}`));
    else return false;
    return true;
  }

  /** The Extras screens: left and right choose a tab, the arrows walk over the medals, Enter goes back. */
  function extrasKey(key: string): boolean {
    const v = view!;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[key];
    if (key === 'Enter' || key === ' ') void take(goBack(v));
    else if (step === undefined) return false;
    else if (v.page === PAGE.medals) {
      const at = v.hover?.startsWith('medal') ? Number(v.hover.slice(6)) + step : 0;
      become({ ...v, hover: `medal ${Math.max(0, Math.min(14, at))}` });
    } else {
      const count = controlsOf(v).filter((c) => c.key.startsWith('tab')).length;
      if (count === 0 || Math.abs(step) !== 1) return false;
      void take(press(v, `tab ${Math.max(0, Math.min(count - 1, v.tab + step))}`));
    }
    return true;
  }

  /** The values of the options page: left and right change one, Enter turns to the next. */
  function panelKey(key: string): boolean {
    const v = view!;
    const slots = panelSlots(v.row);
    if (slots === 0 || !['ArrowLeft', 'ArrowRight', 'Enter', ' '].includes(key)) return false;
    const at = v.hover?.startsWith('set') ? Number(v.hover.split(' ')[1]) % slots : 0;
    if (key === 'Enter' || key === ' ') become({ ...v, hover: `set ${v.hover?.startsWith('set') ? (at + 1) % slots : 0} +` });
    else {
      const control = `set ${at} ${key === 'ArrowLeft' ? '-' : '+'}`;
      become({ ...press(v, control).view, hover: control });
    }
    return true;
  }

  window.addEventListener('keydown', (e) => {
    if (!view || root.hidden || busy || e.ctrlKey || e.metaKey || e.altKey || e.target === leave || e.target === keys) return;
    const naming = view.page === PAGE.newPlayer;
    let done = true;
    if (e.key === 'Escape') void take(goBack(view));
    else if (naming && e.key === 'Enter') void take(press(view, 'ok'));
    else if (naming && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) void take(press(view, e.key === 'ArrowUp' ? 'emblem +' : 'emblem -'));
    else if (naming) done = false;
    else if (view.page === PAGE.freePlay) done = freeKey(e.key);
    else if (view.page >= PAGE.medals) done = extrasKey(e.key);
    else done = (view.page === PAGE.options && panelKey(e.key)) || listKey(e.key);
    if (done) e.preventDefault();
  });
  field.addEventListener('input', () => {
    if (!view) return;
    become(typeName(view, field.value, CHARSET));
    if (field.value !== view.typed) field.value = view.typed;
  });
  leave.addEventListener('click', () => { void take({ view: view!, effect: { kind: 'leave' } }); });
  keys.addEventListener('click', () => { void take({ view: view!, effect: { kind: 'open', href: 'options.html' } }); });
  settings.follow(() => {
    // Another tab changed them.
    if (view && settings.current !== view.options && !root.hidden) {
      const same = (['effects', 'music', 'speech', 'detail'] as const).every((k) => settings.current[k] === view!.options[k]);
      if (!same) { view = { ...view, options: settings.current }; draw(); }
    }
  });

  return {
    get shown() { return !root.hidden; },
    get view() { return view; },
    canvas,
    show(profiles, page) {
      root.hidden = false;
      become({ ...firstView(profiles, page), ...stored() });
      canvas.focus({ preventScroll: true });
    },
    hide() { root.hidden = true; },
    update(profiles) {
      if (!view) return;
      const next = { ...firstView(profiles, profiles.list.length ? PAGE.main : PAGE.start), ...stored() };
      view = null; // the players came from the store: nothing to save
      become(next);
    },
  };
}
