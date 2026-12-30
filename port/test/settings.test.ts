import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ACTIONS, DEFAULTS, STORAGE_KEY, SettingsStore, actionFor, bindKey, keyName, masterGain, parseSettings, type Action, type TextStore,
} from '../src/settings.js';
import { VOLUME_STEPS, effectGain } from '../src/sounds.js';
import { AIM_STEPS } from '../src/touch.js';

function memory(start?: string): TextStore & { text: string | null } {
  const store = {
    text: start ?? null,
    getItem: (key: string) => (key === STORAGE_KEY ? store.text : null),
    setItem: (key: string, value: string) => { if (key === STORAGE_KEY) store.text = value; },
  };
  return store;
}

const distinct = (keys: Readonly<Record<string, string>>): boolean => new Set(Object.values(keys)).size === Object.keys(ACTIONS).length;

test('the volumes have the 8 steps of the original, 0 to 112', () => {
  assert.equal(VOLUME_STEPS + 1, 8);
  assert.equal(effectGain(0), 0);
  assert.equal(effectGain(7), 112 / 127);
  assert.equal(parseSettings('{"effects":99,"music":-3,"speech":2.6}').effects, 7);
  assert.equal(parseSettings('{"music":-3}').music, 0);
  assert.equal(parseSettings('{"speech":2.6}').speech, 3);
});

test('a missing or broken store gives the defaults', () => {
  for (const text of [null, '', 'nonsense', '7', 'null', '{"detail":"ultra","effects":"loud","keys":3}']) {
    assert.deepEqual(parseSettings(text), DEFAULTS);
  }
  assert.ok(distinct(DEFAULTS.keys), 'no default key does two things');
});

test('every aim step has a default key', () => {
  for (const step of Object.keys(AIM_STEPS)) assert.equal(actionFor(DEFAULTS.keys, DEFAULTS.keys[step as Action]), step);
});

test('a key finds its action, letters with and without Shift, Enter fires', () => {
  assert.equal(actionFor(DEFAULTS.keys, 'W'), 'forward');
  assert.equal(actionFor(DEFAULTS.keys, ' '), 'fire');
  assert.equal(actionFor(DEFAULTS.keys, 'Enter'), 'fire');
  assert.equal(actionFor(DEFAULTS.keys, 'x'), undefined);
});

test('binding a key that is in use swaps the two, reserved keys are refused', () => {
  const swapped = bindKey(DEFAULTS.keys, 'fire', 'W');
  assert.equal(swapped.fire, 'w');
  assert.equal(swapped.forward, ' ');
  assert.ok(distinct(swapped));
  for (const key of ['Escape', 'Enter', 'Tab', 'Shift', '']) assert.equal(bindKey(DEFAULTS.keys, 'fire', key), DEFAULTS.keys);
  assert.equal(bindKey(DEFAULTS.keys, 'fire', 'f').fire, 'f');
  assert.equal(keyName('f'), 'F');
  assert.equal(keyName(' '), 'Space');
});

test('stored keys cannot make one key do two things', () => {
  const read = parseSettings('{"keys":{"fire":"f","left":"f","right":"Escape"}}');
  assert.ok(distinct(read.keys));
  assert.equal(read.keys.left, 'f');
  assert.equal(read.keys.right, 'ArrowRight');
});

test('changes are kept, told to the followers and read by the next page', () => {
  const kept = memory();
  const store = new SettingsStore(kept);
  const heard: number[] = [];
  store.follow((s) => heard.push(s.music));
  store.update({ music: 6, detail: 'low', keys: bindKey(store.current.keys, 'fire', 'f') });
  assert.deepEqual(heard, [DEFAULTS.music, 6]);
  const next = new SettingsStore(kept);
  assert.equal(next.current.detail, 'low');
  assert.equal(next.current.keys.fire, 'f');
  kept.text = JSON.stringify({ ...next.current, music: 1 });
  next.reload();
  assert.equal(next.current.music, 1);
});

test('a store that refuses still keeps the options for the page', () => {
  const refuse = (): never => { throw new Error('denied'); };
  const store = new SettingsStore({ getItem: refuse, setItem: refuse });
  store.update({ speech: 0 });
  assert.equal(store.current.speech, 0);
});

test('the master volume starts at half, stays within 0..100 and scales by its square', () => {
  assert.equal(parseSettings('{}').volume, 50);
  assert.equal(parseSettings('{"volume":140}').volume, 100);
  assert.equal(parseSettings('{"volume":0}').volume, 0);
  assert.equal(masterGain(50), 0.25);
});
