// The step checker of the tutorials (P8.5g): a case for each of the 33 steps, the order of hints and cards, and the texts.
// The conditions are those of 0x421380 (notes/P8.5g-tutorials.md). The last test needs the user's own files.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { parseChoice, choiceQuery } from '../src/campaign/setup.js';
import {
  LAST_STEP, PHRASES, PHRASE_OFFSETS, TutorialRun, WON_STEP, cardPicture, hintFile, nextStep, readHintDelays, tutorialText,
  type Deeds, type Scene, type TutorialView,
} from '../src/campaign/tutorial.js';
import { entryFiles } from '../src/campaign/userRecords.js';

/** What is there, by `side:type`. */
interface World { buildings: Record<string, number>; weapons: Record<string, number>; research: number; spells: number; castle: number; mill: number }
interface State { world: World; view: TutorialView; deeds: Deeds }

/** Nothing done yet. Every palace stands, as well as the enemy's windmill and catapult of the first tutorial. */
const fresh = (): State => ({
  world: { buildings: { '1:29': 1, '2:29': 1, '3:29': 1, '2:25': 1, '0:18': 5, '0:0': 4 }, weapons: { '2:34': 1 }, research: 0, spells: 1, castle: 10, mill: 200 },
  view: { look: 180, aim: 90, screen: 'castle', hitView: false, buying: undefined },
  deeds: { helpRead: false, buildingClicked: false, mapClicked: false, castleByMap: false, weaponChosen: false, fired: 0, cast: 0 },
});
const sceneOf = ({ world: w }: State): Scene => ({
  buildings: (side, type) => w.buildings[`${side}:${type}`] ?? 0,
  weapons: (side, type) => w.weapons[`${side}:${type}`] ?? 0,
  research: w.research,
  spells: w.spells,
  castleWay: () => w.castle,
  buildingWay: (side, type) => ((w.buildings[`${side}:${type}`] ?? 0) > 0 ? w.mill : undefined),
});
const step = (tutorial: number, at: number, s: State): number => nextStep(tutorial, at, sceneOf(s), s.view, s.deeds);

type Change = (s: State) => void;
/** For each step: changes that each leave it open alone, and the one that ends it (after the others). */
const CASES: readonly (readonly { not: readonly Change[]; done: Change }[])[] = [
  [
    { not: [], done: (s) => { s.deeds.helpRead = true; } },
    { not: [(s) => { s.view.look = 16; }, (s) => { s.view.look = 4; }], done: (s) => { s.view.look = 15.9; } },
    { not: [(s) => { s.deeds.buildingClicked = true; }], done: (s) => { s.deeds.mapClicked = true; } },
    { not: [(s) => { s.view.hitView = true; }], done: (s) => { s.view.screen = 'weapon'; } },
    { not: [(s) => { s.view.aim = 202; }, (s) => { s.view.aim = undefined; }], done: (s) => { s.view.aim = 199; } },
    { not: [(s) => { s.view.hitView = true; }, (s) => { s.deeds.fired = 0x24; }], done: (s) => { s.deeds.fired = 0x2e; } },
    { not: [(s) => { s.world.weapons = {}; }], done: (s) => { s.world.buildings['2:25'] = 0; } },
    { not: [], done: (s) => { s.deeds.weaponChosen = true; } },
    { not: [(s) => { s.view.screen = 'weapon'; s.deeds.castleByMap = true; }], done: (s) => { s.view.screen = 'castle'; } },
    { not: [(s) => { s.world.buildings['2:25'] = 0; }], done: (s) => { s.world.weapons['2:34'] = 0; } },
  ],
  [
    { not: [(s) => { s.view.buying = 'weapons'; }], done: (s) => { s.view.buying = 'buildings'; } },
    { not: [(s) => { s.world.buildings['3:20'] = 1; }], done: (s) => { s.world.buildings['0:20'] = 1; } },
    { not: [(s) => { s.world.buildings['0:18'] = 5; }], done: (s) => { s.world.buildings['0:18'] = 6; } },
    { not: [(s) => { s.world.buildings['0:12'] = 1; }], done: (s) => { s.world.buildings['0:0'] = 5; } },
    { not: [(s) => { s.view.buying = 'buildings'; }], done: (s) => { s.view.buying = 'weapons'; } },
    { not: [(s) => { s.world.weapons['3:34'] = 1; }], done: (s) => { s.world.weapons['0:34'] = 1; } },
    { not: [], done: (s) => { s.world.buildings['0:22'] = 1; } },
    { not: [(s) => { s.world.weapons['0:34'] = 1; }], done: (s) => { s.world.weapons['0:46'] = 1; } },
    { not: [(s) => { s.world.buildings['0:21'] = 1; }], done: (s) => { s.world.weapons['0:52'] = 1; } },
    { not: [(s) => { s.deeds.fired = 0x22; }], done: (s) => { s.deeds.fired = 0x34; } },
  ],
  [
    { not: [(s) => { s.world.buildings['1:26'] = 1; }], done: (s) => { s.world.buildings['0:26'] = 1; } },
    { not: [(s) => { s.world.research = 0x12000; }], done: (s) => { s.world.research = 0x400; } },
    { not: [(s) => { s.deeds.fired = 0x26; }], done: (s) => { s.deeds.fired = 0x24; } },
    { not: [(s) => { s.world.research = 0x2400; }], done: (s) => { s.world.research = 0x10400; } },
    { not: [(s) => { s.world.research = 0x10400; }], done: (s) => { s.world.research = 0x12400; } },
    { not: [(s) => { s.deeds.fired = 0x24; }], done: (s) => { s.deeds.fired = 0x26; } },
    { not: [], done: (s) => { s.world.buildings['0:27'] = 1; } },
    { not: [(s) => { s.deeds.cast = 0x73; }], done: (s) => { s.deeds.cast = 0x70; } },
    { not: [(s) => { s.world.spells = 4; }], done: (s) => { s.world.spells = 0x24; } },
    { not: [(s) => { s.deeds.cast = 0x70; }], done: (s) => { s.deeds.cast = 0x73; } },
  ],
];

for (const [t, steps] of CASES.entries()) {
  for (const [at, { not, done }] of steps.entries()) {
    test(`tutorial ${t + 1}, step ${at}: goes on only when its condition holds`, () => {
      const s = fresh();
      assert.equal(step(t + 1, at, s), at);
      for (const change of not) {
        change(s);
        assert.equal(step(t + 1, at, s), at);
      }
      done(s);
      assert.equal(step(t + 1, at, s), at + 1);
    });
  }
  test(`tutorial ${t + 1}, step ${LAST_STEP}: only its card ends it`, () => {
    const s = fresh();
    for (const { done } of steps) done(s);
    assert.equal(step(t + 1, LAST_STEP, s), LAST_STEP);
    const run = new TutorialRun(t + 1, () => 1e9);
    assert.equal(run.done, false);
    run.step = LAST_STEP;
    assert.equal(run.done, true);
  });
  test(`tutorial ${t + 1}: a battle without enemy palaces is won at any step`, () => {
    const enemies = [[2], [3], [1, 2, 3]][t]!;
    for (let at = 0; at <= LAST_STEP; at++) {
      const s = fresh();
      for (const side of enemies) {
        assert.equal(step(t + 1, at, s), at);
        s.world.buildings[`${side}:29`] = 0;
      }
      assert.equal(step(t + 1, at, s), WON_STEP);
    }
  });
}

test('tutorial 1: a step clears what the next one waits for', () => {
  const s = fresh();
  Object.assign(s.deeds, { helpRead: true, buildingClicked: true, mapClicked: true, weaponChosen: true, castleByMap: true });
  assert.equal(step(1, 0, s), 1);
  assert.equal(s.deeds.helpRead, false);
  s.view.look = s.world.castle;
  assert.equal(step(1, 1, s), 2);
  assert.deepEqual([s.deeds.buildingClicked, s.deeds.mapClicked], [false, false]);
  s.world.buildings['2:25'] = 0;
  assert.equal(step(1, 6, s), 7);
  assert.equal(s.deeds.weaponChosen, false);
  s.deeds.weaponChosen = true;
  assert.equal(step(1, 7, s), 8);
  assert.equal(s.deeds.castleByMap, false);
});

test('tutorial 1: without a windmill the aiming is left out', () => {
  const s = fresh();
  s.world.buildings['2:25'] = 0;
  assert.equal(step(1, 4, s), 7);
});

test('ways on both sides of north are close to each other', () => {
  const s = fresh();
  s.world.castle = 358;
  s.view.look = 2;
  assert.equal(step(1, 1, s), 2);
});

test('hints: one when a step begins, three more, and the card with the last', () => {
  const s = fresh();
  const run = new TutorialRun(2, (_t, at, repeat) => [10, 20, 30][repeat]! + at);
  const heard: [number, string | undefined, boolean][] = [];
  for (let tick = 0; tick < 100 * 16; tick++) {
    if (tick === 50 * 16) s.view.buying = 'buildings';
    const h = run.tick(tick, sceneOf(s), s.view);
    if (h.clip !== undefined || h.card) heard.push([tick, h.clip, h.card === true]);
  }
  assert.deepEqual(heard, [
    [33, 'speech/b01a.mp3', false],
    [11 * 16, 'speech/b01b.mp3', false], [21 * 16, 'speech/b01c.mp3', false], [31 * 16, 'speech/b01d.mp3', true],
    [50 * 16, 'speech/b02a.mp3', false],
    [62 * 16, 'speech/b02b.mp3', false], [72 * 16, 'speech/b02c.mp3', false], [82 * 16, 'speech/b02d.mp3', true],
  ]);
});

test('a won battle opens its card once and says nothing', () => {
  const s = fresh();
  const run = new TutorialRun(1, () => 0);
  s.world.buildings['2:29'] = 0;
  const heard = Array.from({ length: 200 }, (_, i) => run.tick(i, sceneOf(s), s.view)).filter((h) => h.card || h.clip);
  assert.deepEqual(heard, [{ card: true }]);
});

test('the run notes the shots and spells of the player only', () => {
  const run = new TutorialRun(1, () => 0);
  const shot = (side: number, type: number) => run.event({ kind: 'launch', side, type, slot: 0, shot: 1 }, 0);
  shot(1, 0x22);
  assert.equal(run.deeds.fired, 0);
  shot(0, 0x2e);
  shot(0, 0x2b); // not among the weapons the game notes
  assert.equal(run.deeds.fired, 0x2e);
  run.event({ kind: 'magic', side: 1, spell: 0x73, what: 'cast' }, 0);
  run.event({ kind: 'magic', side: 0, spell: 0x73, what: 'learnt' }, 0);
  assert.equal(run.deeds.cast, 0);
  run.event({ kind: 'magic', side: 0, spell: 0x70, what: 'cast' }, 0);
  assert.equal(run.deeds.cast, 0x70);
  assert.throws(() => new TutorialRun(4, () => 0), RangeError);
});

test('names of clips and pictures, and the link of a tutorial', () => {
  assert.equal(hintFile(3, 9, 3), 'speech/c10d.mp3');
  assert.equal(cardPicture(1, 11), 'Images\\MenuItems\\tutorial\\a12.jpg');
  assert.equal(choiceQuery({ kind: 'tutorial', tutorial: 2 }), 'tutorial=2');
  assert.deepEqual(parseChoice('?tutorial=2'), { kind: 'tutorial', tutorial: 2 });
  for (const broken of ['0', '4', '11', 'x', '']) assert.equal(parseChoice(`?tutorial=${broken}`), undefined);
});

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const cpr = `${root}extracted_out/port/cpr/`;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const there = existsSync(`${cpr}manifest.json`) && existsSync(exe);

test('the user\'s files hold every hint time, clip, text and picture', { skip: there ? false : 'no converted game files' }, () => {
  const bytes = (path: string): Uint8Array => new Uint8Array(readFileSync(path));
  const files = entryFiles(JSON.parse(readFileSync(`${cpr}manifest.json`, 'utf8')));
  const delay = readHintDelays(bytes(exe))!;
  const phrases = bytes(cpr + files.get(PHRASES)!), offsets = bytes(cpr + files.get(PHRASE_OFFSETS)!);
  assert.equal(readHintDelays(new Uint8Array(100)), null);
  const sounds = `${root}extracted/Sound/Speech/`;
  const texts = new Set<string>();
  for (let t = 1; t <= 3; t++) {
    for (let at = 0; at <= WON_STEP; at++) {
      const { task, help } = tutorialText(phrases, offsets, t, at);
      assert.ok(help.length > 200 && !/@n|\ufffd/.test(task + help), `${t}/${at}`);
      assert.ok(at === WON_STEP ? task === '-' : /!$/.test(task), `${t}/${at}: ${task.length} letters`);
      texts.add(help);
      assert.ok(files.has(cardPicture(t, at)), cardPicture(t, at));
      if (at === WON_STEP) continue;
      const times = [0, 1, 2].map((repeat) => delay(t, at, repeat));
      assert.ok(times[0]! >= 40 && times[0]! < times[1]! && times[1]! < times[2]! && times[2]! < 500, `${t}/${at}: ${times}`);
      if (existsSync(sounds)) for (let r = 0; r < 4; r++) assert.ok(existsSync(sounds + hintFile(t, at, r).slice(7)), hintFile(t, at, r));
    }
  }
  assert.equal(texts.size, 36);
});
