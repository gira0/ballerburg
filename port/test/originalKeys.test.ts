import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HEADING_STEPS, headingStep } from '../src/cpuAim.js';
import { actionOf, aimKey, cycleSlot, weaponNumber } from '../src/originalKeys.js';
import { ACTIONS, DEFAULTS, actionFor, parseSettings, type Action } from '../src/settings.js';

test('the default keys are the original ones, and no key does two things', () => {
  const original: Partial<Record<Action, string>> = {
    castleView: 'F1', weaponView: 'F2', prevWeapon: 'PageUp', nextWeapon: 'PageDown', buildMenu: 'F3', weaponMenu: 'F4', autoRepair: 'F5',
    research: 'F6', magic: 'F7', mission: 'F8', support: 'F9', options: 'F10', reset: 'Home', impact: 'End', repair: 'r', pause: 'p', messages: 'i',
  };
  for (const [action, key] of Object.entries(original)) assert.equal(DEFAULTS.keys[action as Action], key, action);
  for (let n = 1; n <= 8; n++) assert.equal(weaponNumber(actionFor(DEFAULTS.keys, String(n))!), n - 1);
  const keys = Object.values(DEFAULTS.keys);
  assert.equal(new Set(keys).size, keys.length);
  assert.equal(keys.length, Object.keys(ACTIONS).length);
});

test('the number pad is read by its place', () => {
  assert.equal(actionOf(DEFAULTS.keys, { key: '4', code: 'Numpad4' }), 'left');
  assert.equal(actionOf(DEFAULTS.keys, { key: '4', code: 'Digit4' }), 'weapon4');
  assert.equal(actionOf(DEFAULTS.keys, { key: '0', code: 'Numpad0' }), 'fire');
  assert.equal(actionOf(DEFAULTS.keys, { key: '7', code: 'Numpad7' }), 'reset');
  assert.equal(actionOf(DEFAULTS.keys, { key: '+', code: 'NumpadAdd' }), undefined, 'the pad plus is the tax, not the zoom');
  assert.equal(actionOf(DEFAULTS.keys, { key: '+', code: 'BracketRight' }), 'zoomIn');
});

test('one press turns half a degree and changes powder, Ctrl eight times as much', () => {
  const aim = { heading: 2048, elevation: 440, power: 100 };
  const step = (heading: number): number => headingStep(heading, 0);
  const turned = (a: { heading: number }): number => (step(a.heading) - step(aim.heading) + HEADING_STEPS) % HEADING_STEPS;
  assert.equal(turned(aimKey(aim, 'left', 0x22, 0, false)!), 1);
  assert.equal(turned(aimKey(aim, 'right', 0x22, 0, false)!), HEADING_STEPS - 1);
  assert.equal(turned(aimKey(aim, 'left', 0x22, 0, true)!), 8);
  assert.equal(aimKey(aim, 'up', 0x22, 0, false)!.power, 101);
  assert.equal(aimKey(aim, 'down', 0x22, 0, true)!.power, 92);
  assert.equal(aimKey(aim, 'up', 0x22, 0, false)!.elevation, 440);
  assert.deepEqual(aimKey(aim, 'up', 0x2b, 0, false), { ...aim, elevation: 451 }, 'a mortar changes its angle');
  assert.equal(aimKey(aim, 'down', 0x2c, 0, true)!.elevation, 440 - 4 * 11);
  assert.equal(aimKey(aim, 'stronger', 0x2b, 0, false)!.power, 101);
  assert.equal(aimKey(aim, 'castleView', 0x22, 0, false), undefined);
});

test('the weapon keys go round the list', () => {
  assert.equal(cycleSlot([3, 1, 0], 3, 1), 1);
  assert.equal(cycleSlot([3, 1, 0], 3, -1), 0);
  assert.equal(cycleSlot([3, 1, 0], 0, 1), 3);
  assert.equal(cycleSlot([3, 1, 0], 7, 1), 3);
  assert.equal(cycleSlot([3, 1, 0], 7, -1), 0);
  assert.equal(cycleSlot([], 0, 1), undefined);
});

test('stored keys of the player stay; a new action does not take them', () => {
  // As options.html stored them before P8.5m: every action of then.
  const before = { fire: 'p', left: 'ArrowLeft', turnPiece: 'r', turnLeft: 'q' };
  const read = parseSettings(JSON.stringify({ keys: before })).keys;
  assert.equal(read.fire, 'p');
  assert.equal(read.pause, '', 'the key is taken, so pause has none');
  assert.equal(read.repair, 'r', 'the old default of turning a piece gives way');
  assert.equal(read.turnPiece, 't');
  assert.equal(read.castleView, 'F1');
  assert.deepEqual(parseSettings(JSON.stringify({ keys: read })).keys, read, 'the same after storing');
  assert.equal(actionFor(read, ' '), undefined);
});
