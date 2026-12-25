import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { FREE_MAPS } from '../src/campaign/setup.js';
import { addProfile, loadProfiles, saveProfiles, type Profiles } from '../src/campaign/profiles.js';
import { controlAt, controlsOf, firstView, goBack, moveRow, PAGE, press, rowsOf, scrollAt, scrollBy, thumbTop, typeName, type MenuView } from '../src/menu/menuPages.js';
import { paintMenu, type Words } from '../src/menu/menuPaint.js';
import { flat, flatGame, notYet, viewOf, type GameCall, type Scene } from './menuScenes.js';

// Positions only, made by running the original (tools_src/menu_paint.py --golden).
type Golden = Scene & { calls: [string, string, ...(number | string)[]][] };
const scenes = JSON.parse(readFileSync(new URL('../../test/golden/menu_paint.json', import.meta.url), 'utf8')) as Golden[];
const words: Words = { tip: () => '$v', phrase: (i) => `phrase ${i}`, length: (font, text) => [...text].reduce((sum, c) => sum + (c === 'M' ? (font === 'normal' ? 12 : 10) : 6), 0) };

function gameCall([kind, name, ...rest]: Golden['calls'][number]): GameCall {
  if (kind === 'text') return { kind, font: name, box: rest.slice(0, 2) as number[], color: String(rest[2]), align: Number(rest[3]), text: '' };
  const src = rest.slice(0, -5) as number[], box = rest.slice(-5, -1) as number[];
  return { kind, name, src, box, color: String(rest.at(-1)) };
}

for (const scene of scenes) {
  test(`menu scene "${scene.name}" has the original's hit areas, pictures and text places`, () => {
    const view = viewOf(scene);
    const controls = controlsOf(view);
    // The game keeps all six buttons of the options page as items; the port has those of the highlighted row.
    const hits = scene.hits.filter((h) => !(scene.page === PAGE.options && h[0] >= 1040 && !controls.some((c) => c.id === h[0])));
    assert.deepEqual(controls.map((c) => [c.id, c.x, c.y, c.w, c.h].join()).sort(), hits.map((h) => h.slice(0, 5).join()).sort());
    if (scene.calls.length === 0) return;
    const off = controls.filter((c) => notYet(view).includes(c.key));
    // Only the state of a button that the port has switched off may differ.
    const state = (line: string): string => {
      for (const c of off) {
        if (line.startsWith('picture') && line.endsWith(` ${c.x} ${c.y} ${c.w} ${c.h}`)) return `off ${c.key}`;
        if (line.startsWith(`text 1024font_12.tga ${c.x + 54} `)) return line.replace(/ff[0-9a-f]{6} 3/, '');
      }
      return line;
    };
    const ours = paintMenu(view, words).filter((c) => {
      if (c.kind === 'picture') return !c.name.toLowerCase().includes('0640karte');
      return c.kind !== 'text' || !(c.align === 'left' && c.font === 'small');
    }).map((c) => state(flat(c.kind === 'text' ? { ...c, text: '' } : c)));
    assert.deepEqual(ours, scene.calls.map((c) => state(flatGame(gameCall(c)))));
  });
}

const profiles = (...names: string[]): Profiles => names.reduce((p, n) => addProfile(p, n), { list: [], active: -1 } as Profiles);
const run = (view: MenuView, ...keys: string[]): MenuView => keys.reduce((v, k) => press(v, k).view, view);

test('a new player gets a name and a coat of arms and lands in the main menu', () => {
  let view = press(firstView(profiles(), PAGE.start), 'row 0').view;
  assert.equal(view.page, PAGE.newPlayer);
  view = typeName(view, 'Anna~Maria the second one', 'AanMriethscod');
  assert.ok(view.typed.length === 15 && !view.typed.includes('~'));
  view = run(view, 'emblem -');
  assert.equal(view.emblem, 15);
  view = run(view, 'emblem +', 'emblem +', 'ok');
  assert.equal(view.page, PAGE.main);
  assert.deepEqual(view.profiles.list.map((p) => p.emblem), [1]);
  assert.equal(view.profiles.active, 0);
});

test('the coat of arms is kept, and players saved without one still load', () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => { kept.set(k, v); }, removeItem: (k: string) => { kept.delete(k); } };
  saveProfiles(store, addProfile(profiles('old'), 'new', 7));
  assert.deepEqual(loadProfiles(store).list.map((p) => p.emblem), [undefined, 7]);
});

test('a player is deleted only after "yes"', () => {
  const start = firstView(profiles('a', 'b'), PAGE.remove);
  const asked = press(start, 'row 0').view; // the active player b is not in the list
  assert.equal(asked.page, PAGE.confirm);
  const no = press(asked, 'row 1').view, yes = press(asked, 'row 0').view;
  assert.deepEqual([no.page, no.profiles.list.length], [PAGE.players, 2]);
  assert.deepEqual([yes.page, yes.profiles.list.map((p) => p.name)], [PAGE.players, ['b']]);
});

test('ten players are the most', () => {
  const full = firstView(profiles(...'abcdefghij'), PAGE.players);
  const i = rowsOf(full).findIndex((r) => r.target && 'page' in r.target && r.target.page === PAGE.newPlayer);
  assert.equal(press(full, `row ${i}`).view.page, PAGE.players);
});

test('a campaign shows the missions up to the first one that is not won', () => {
  const at = (mask: number): MenuView => firstView({ list: [{ name: 'x', mask, best: {} }], active: 0 }, PAGE.wald);
  assert.deepEqual([rowsOf(at(0)).length, rowsOf(at(3)).length, rowsOf(at(0xff)).length], [1, 3, 8]);
  assert.deepEqual(press(at(3), 'row 2').effect, { kind: 'play', choice: { kind: 'mission', mission: { chapter: 1, level: 3 } } });
});

test('the scenario page gives the chosen battle, and leaves out what is random', () => {
  const page = firstView(profiles('a'), PAGE.freePlay);
  assert.deepEqual(press(page, 'start').effect, { kind: 'play', choice: { kind: 'free', mode: 0, enemies: 1, cpuLevel: 1 } });
  let view = run(page, 'mode 2', 'enemies +', 'level +', 'level +', 'level -', 'list queen', 'item 4', 'list map');
  assert.equal(view.open, 'map');
  view = run(scrollBy(view, 99), 'item 10');
  assert.deepEqual(press(view, 'start').effect, {
    kind: 'play', choice: { kind: 'free', mode: 2, enemies: 2, cpuLevel: 2, map: FREE_MAPS.at(-1), queen: 3 },
  });
  assert.equal(run(page, 'enemies +', 'enemies +', 'enemies +', 'enemies +').free.enemies, 3);
  assert.equal(run(page, 'enemies -', 'level -').free.enemies, 1);
});

test('back leads where the original goes', () => {
  const from = (page: MenuView['page']): number => goBack(firstView(profiles('a'), page)).view.page;
  assert.deepEqual([PAGE.remove, PAGE.campaigns, PAGE.wald, PAGE.players, PAGE.extras, PAGE.options, PAGE.movies, PAGE.confirm].map(from),
    [PAGE.players, PAGE.main, PAGE.campaigns, PAGE.options, PAGE.main, PAGE.main, PAGE.extras, PAGE.players]);
  assert.equal(from(PAGE.main), PAGE.quit);
  assert.deepEqual([PAGE.medals, PAGE.records, PAGE.times, PAGE.credits].map(from), Array(4).fill(PAGE.extras));
});

test('HotSeat opens its part of the plain page', () => {
  const step = press(firstView(profiles('a', 'b'), PAGE.multiplayer), 'row 0');
  assert.deepEqual(step.effect, { kind: 'open', href: 'menu.html?plain#hotseat' });
});

test('switched-off rows do nothing', () => {
  for (const page of Object.values(PAGE)) {
    const view = firstView(profiles('a'), page);
    for (const key of notYet(view)) assert.deepEqual(press(view, key), { view });
  }
});

test('the pointer finds the control under it, the open list first', () => {
  const view = run(firstView(profiles('a'), PAGE.freePlay), 'list map');
  for (const c of controlsOf(view).filter((x) => x.key.startsWith('item') && !x.off)) assert.equal(controlAt(view, c.x + 2, c.y + 2)?.key, c.key);
  assert.equal(controlAt(view, 799, 300), null);
});

test('keys keep the row in sight, and the slider and the scroll place agree', () => {
  const list = firstView(profiles(...'abcdefghij'), PAGE.players);
  const end = moveRow(list, 99);
  assert.equal(end.row, rowsOf(list).length - 1);
  assert.equal(end.scroll, rowsOf(list).length - 6);
  assert.equal(moveRow(end, 0).scroll, 0);
  for (let s = 0; s <= FREE_MAPS.length + 1 - 11; s++) assert.equal(scrollAt(thumbTop(s)), s);
});

test('the help text gives the rank and counts the medals', () => {
  const said = (medals: number): string => paintMenu(
    { ...firstView({ list: [{ name: 'a', mask: 0, best: {}, medals }], active: 0 }, PAGE.players), row: 1 },
    { ...words, tip: () => '$t,$m3,$m2,$m1' },
  ).flatMap((c) => (c.kind === 'text' && c.text.startsWith('phrase 4') ? [c.text] : [])).join(' ');
  for (const [medals, rank, counts] of [[0, 457, '0,0,0'], [0x300040db, 460, '3,1,2'], [0x3fffffff, 464, '15,0,0']] as const) {
    assert.match(said(medals), new RegExp(`phrase ${rank},${counts}`));
  }
});

test('the program is left only after "yes"', () => {
  const asked = firstView(profiles('a'), PAGE.quit);
  assert.deepEqual(press(asked, 'row 0').effect, { kind: 'leave' });
  assert.equal(press(asked, 'row 1').view.page, PAGE.main);
  assert.equal(goBack(firstView(profiles(), PAGE.quit)).view.page, PAGE.start);
});

test('the values of the options page change within their ends', () => {
  const at = (row: number): MenuView => ({ ...firstView(profiles('a'), PAGE.options), row });
  assert.equal(run(at(4), 'set 0 +').options.effects, 5);
  assert.equal(run(at(4), ...Array(9).fill('set 2 -') as string[]).options.speech, 0);
  assert.equal(run(at(2), 'set 0 -', 'set 0 -', 'set 0 -').options.detail, 'low');
  // A browser decides the resolution and the colour depth.
  for (const row of [1, 3]) assert.ok(controlsOf(at(row)).filter((c) => c.key.startsWith('set')).every((c) => c.off));
  assert.equal(controlsOf(at(0)).some((c) => c.key.startsWith('set')), false);
});

test('the free-play page leads to the own rules', () => {
  assert.deepEqual(press(firstView(profiles('a'), PAGE.freePlay), 'own rules').effect, { kind: 'open', href: 'own-rules.html' });
});

test('the records and best times turn their tabs, and the Extras rows open them', () => {
  const extras = firstView(profiles('a'), PAGE.extras);
  assert.deepEqual([0, 1, 2, 3].map((i) => press(extras, `row ${i}`).view.page), [PAGE.medals, PAGE.records, PAGE.times, PAGE.credits]);
  assert.equal(run(firstView(profiles('a'), PAGE.times), 'tab 3').tab, 3);
  assert.equal(goBack(run(firstView(profiles('a'), PAGE.records), 'tab 1')).view.tab, 0);
});

test('the credits fade from picture to picture', () => {
  const shown = (seconds: number): [string, number | undefined][] => paintMenu({ ...firstView(profiles('a'), PAGE.credits), seconds }, words)
    .flatMap((c) => (c.kind === 'picture' ? [[c.name.replace(/.*\\(Credits\d)\.jpg/, '$1'), c.alpha] as [string, number | undefined]] : []));
  assert.deepEqual(shown(0), [['Credits1', 0]]);
  assert.deepEqual(shown(3 * Math.PI).map(([name]) => name), ['Credits2', 'Credits1']); // lower, upper
  assert.ok(shown(2 * Math.PI)[1]![1]! > 0.99 && shown(4 * Math.PI)[1]![1]! < 0.01);
});
