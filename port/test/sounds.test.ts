import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CollisionTables } from '../src/collision.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { CPU, HUMAN, aimAt, fireWeapon, newGame, tickGame, weaponsOf, type FiredShot, type ShotPath } from '../src/play.js';
import {
  MENU_TRACK, SOUND, SOUND_KEYS, TICK_SECONDS, effectGain, impactVariant, readSoundTables, shotCues,
  soundFiles, streamGain, trackFile, type SoundTables,
} from '../src/sounds.js';

const near = (a: number | undefined, b: number): void => assert.ok(a !== undefined && Math.abs(a - b) < 1e-9, `${a} vs ${b}`);

/** Ten cells in a row from column 60 to 69. */
const flightOf = (over: Partial<ShotPath> = {}): ShotPath => ({
  cells: Array.from({ length: 10 }, (_, i) => [60 + i, 64] as [number, number]), end: 'hit', ticks: 90, flagged: false, ...over,
});
const shot = (over: Partial<FiredShot> = {}): FiredShot => ({ weapon: 0x24, flight: flightOf(), report: null, ...over });
// Made-up tables: these are not the game's values.
const tables: SoundTables = () => ({ launch: 1, flight: 2, ground: 3, castle: 6, flagged: 7 });
const roll = () => 0;

test('sound keys: 105 indices, 7 empty slots, the page indices point at the named sounds', () => {
  assert.equal(SOUND_KEYS.length, 105);
  assert.equal(SOUND_KEYS.filter((k) => k === '').length, 7);
  assert.equal(SOUND_KEYS[SOUND.collapse], 'umweltfx\\abreissen+einsturzsound');
  assert.equal(SOUND_KEYS[SOUND.bomb], 'weaponfx\\aufschlag_bombe');
  assert.equal(SOUND_KEYS[SOUND.click], 'mousefx\\standardbutten_klick');
  assert.equal(SOUND_KEYS[SOUND.start], 'mousefx\\großer gruener startbutten');
});

test('sound files are matched without case, also with umlauts, and only from entry records', () => {
  const files = soundFiles([
    { name: 'Sound\\UmweltFX\\Abreissen+Einsturzsound.wav', status: 'entry', file: 'a' },
    { name: 'Sound\\MouseFX\\Popupmenue O\u0308ffnen.wav', status: 'entry', file: 'b' },
    { name: 'Sound\\MouseFX\\standardbutten_klick.wav', status: 'empty', file: 'c' },
    { name: 'Images\\x.tga', status: 'entry', file: 'd' },
  ]);
  assert.deepEqual([...files], [[SOUND.collapse, 'a'], [SOUND.popupOpen, 'b']]);
});

test('weapon tables are read per cost id; 0xff and other ids are silent', () => {
  const exe = new Uint8Array(0x133d00).fill(0xff);
  exe[0x133c88 + 2] = 0x0e;
  exe[0x133cc4 + 2] = 0x27;
  const read = readSoundTables(exe);
  assert.deepEqual(read(0x24), { launch: 0x0e, castle: 0x27 });
  assert.deepEqual(read(0x21), {});
  assert.deepEqual(read(0x36), {});
});

test('impact variants follow the two random rules', () => {
  assert.deepEqual([0, 1, 2, 3].map((r) => impactVariant('castle', 0x29, r)), [0x24, 0x29, 0x2a, 0x2b]);
  assert.deepEqual([0, 1, 2, 3].map((r) => impactVariant('ground', 0x1e, r)), [0x21, 0x23, 0x1e, 0x1e]);
  assert.equal(impactVariant('castle', 0x27, 1), 0x27);
  assert.equal(impactVariant('ground', 0x24, 1), 0x24);
  assert.equal(impactVariant('flagged', 0x1e, 0), 0x1e);
});

test('a ground hit: launch, flight sound until the impact, impact', () => {
  const cues = shotCues(shot(), tables, roll);
  assert.deepEqual(cues.map((c) => c.index), [1, 2, 3]);
  near(cues[1]!.until, 90 * TICK_SECONDS);
  near(cues[2]!.at, 90 * TICK_SECONDS);
  assert.ok(cues[0]!.pan < 0 && cues[2]!.pan > 0);
});

test('no impact outside the level, the other impact sound on a flagged cell', () => {
  assert.deepEqual(shotCues(shot({ flight: flightOf({ end: 'left-view' }) }), tables, roll).map((c) => c.index), [1, 2]);
  assert.deepEqual(shotCues(shot({ flight: flightOf({ flagged: true }) }), tables, roll).map((c) => c.index), [1, 2, 7]);
});

test('a castle hit; a lost cell collapses, type 0x15 explodes', () => {
  const hit = (type: number, removed: boolean) => shotCues(shot({
    report: { target: 1, damage: 5, removed }, struck: { cell: [69, 64], type },
  }), tables, roll);
  assert.deepEqual(hit(0, false).map((c) => c.index), [1, 2, 6]);
  assert.deepEqual(hit(0, true).map((c) => c.index), [1, 2, 6, SOUND.collapse]);
  assert.deepEqual(hit(0x15, true).map((c) => c.index), [1, 2, 6, SOUND.bomb]);
});

test('in a match the launch and the impact are heard when they happen', () => {
  const launch = shotCues(shot({ stage: 'launch' }), tables, roll);
  assert.deepEqual(launch.map((c) => c.index), [1, 2]);
  near(launch[1]!.until, 90 * TICK_SECONDS);
  const impact = shotCues(shot({ stage: 'impact' }), tables, roll);
  assert.deepEqual(impact.map((c) => [c.index, c.at]), [[3, 0]]);
});

test('the short whistle sounds only near the impact', () => {
  const cues = shotCues(shot(), () => ({ flight: 0x19 }), roll);
  assert.equal(cues.length, 1);
  near(cues[0]!.at, 90 * TICK_SECONDS * (1 - (0x1e14 / 1024) / 9));
});

test('a shot straight up (one cell) keeps its flight time', () => {
  const cues = shotCues(shot({ flight: flightOf({ cells: [[60, 64]] }) }), tables, roll);
  near(cues[2]!.at, 90 * TICK_SECONDS);
});

test('tracks: music and atmosphere per level, the menu in both, nothing outside', () => {
  const names = (music: boolean) => [0, 5, 6, 7, 12, 13, 14, 19, 20, 21, 26, 27].map((t) => trackFile(t, music)!.replace(/^atmos\/|\.mp3$/g, ''));
  assert.deepEqual(names(true), ['Level0107', 'Level0107', 'Level2228', 'Level0814', 'Level0814', 'Level2228',
    'Level1521', 'Level1521', 'Level2228', 'Level2228', 'Level2228', 'Level2228']);
  assert.deepEqual(names(false), ['waldatmo', 'waldatmo', 'alienatmo', 'wuestenatmo', 'wuestenatmo', 'alienatmo',
    'eisatmo', 'eisatmo', 'alienatmo', 'Vulkanatmo', 'Vulkanatmo', 'alienatmo']);
  assert.equal(trackFile(MENU_TRACK, true), trackFile(MENU_TRACK, false));
  assert.equal(trackFile(-1, true), undefined);
  assert.equal(trackFile(MENU_TRACK + 1, true), undefined);
});

test('volumes: steps of 0x10 up to 0x70; without music the atmosphere has a quarter of the effect volume', () => {
  assert.equal(effectGain(0), 0);
  near(effectGain(7), 0x70 / 127);
  near(streamGain(3, 7), 0x30 / 127);
  near(streamGain(0, 7), 0x1c / 127);
});

test('a match reports every launch and every ball that comes down', () => {
  const terrain: CollisionTables = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
  const g = newGame(terrain, { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 });
  const seen: FiredShot[] = [];
  g.onShot = (s) => seen.push(s);
  const { slot, type } = weaponsOf(g).find((w) => w.type === 0x26)!;
  assert.equal(fireWeapon(g, slot, aimAt(g, slot, g.anchors.cpu)).ok, true);
  tickGame(g, 1500);
  const mine = seen.filter((s) => s.id === seen.find((f) => f.side === HUMAN)!.id);
  assert.deepEqual(mine.map((s) => s.stage), ['launch', 'impact', 'impact', 'impact', 'impact', 'impact']);
  assert.ok(mine.every((s) => s.weapon === type && s.side === HUMAN));
  assert.ok(seen.some((s) => s.side === CPU && s.stage === 'launch'));
  for (const s of seen) assert.equal(s.struck !== undefined, s.report !== null);
});
