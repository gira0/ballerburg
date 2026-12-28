import assert from 'node:assert/strict';
import test from 'node:test';
import { flatOf, type PlacedModel } from '../src/render/castleModels.js';
import { NO_FOG, fogOf, nearestCastle, spellLevel } from '../src/render/fog.js';
import { SPELL } from '../src/spells.js';

const spell = (type: number, start = 100, end = 1000) => ({ type, start, end });
const NOON = 0x40, MIDNIGHT = 0xc0;

test('a spell level rises and falls over 64 ticks', () => {
  const s = spell(SPELL.FOG);
  assert.deepEqual([99, 100, 101, 163, 164, 936, 937, 1000, 1001].map((t) => spellLevel(s, t)),
    [0, 0, 4, 252, 255, 255, 252, 0, 0]);
});

test('no spell, no fog; other spells make none', () => {
  assert.equal(fogOf([], 500, NOON), NO_FOG);
  assert.equal(fogOf([spell(SPELL.SHIELD)], 500, NOON), NO_FOG);
});

test('the fog spell at full strength, by day and by night', () => {
  const day = fogOf([spell(SPELL.FOG)], 500, NOON);
  assert.deepEqual([day.start, day.end, day.strength], [-1200, 450, 255]);
  assert.deepEqual(day.colour.map((v) => Math.round(v * 255)), [158, 165, 181]);
  assert.deepEqual(fogOf([spell(SPELL.FOG)], 500, MIDNIGHT).colour.map((v) => Math.round(v * 255)), [12, 18, 21]);
});

test('a weak spell ends farther off; several take the smallest start and end and mix colours', () => {
  const rising = fogOf([spell(SPELL.FOG)], 132, NOON); // level 128
  assert.equal(rising.end, -1200 + (1650 * 255) / 128);
  const both = fogOf([spell(SPELL.RAIN), spell(SPELL.MAGIC_SAND)], 500, NOON);
  assert.deepEqual([both.start, both.end], [-1400, 1400]);
  assert.deepEqual(both.colour.map((v) => Math.round(v * 255)), [186, 181, 156]);
});

test('the nearest castle has ground pictures and shadows, and loses them far off', () => {
  const at = (d: number) => [d, 0, 0] as const;
  assert.deepEqual(nearestCastle(at(0), [at(2000), at(200)]), { side: 1, fade: 1 });
  assert.equal(nearestCastle(at(0), [at(410), at(2000)])!.fade, 0.5);
  assert.equal(nearestCastle(at(0), [at(600), at(2000)])!.fade, 0);
  // Two castles 408 away together: the limits shrink to 204 and 124.
  assert.equal(nearestCastle(at(0), [at(164), at(244)])!.fade, 0.5);
  assert.equal(nearestCastle(at(0), []), undefined);
});

test('only flat things are marked with their castle', () => {
  const m = (layer: PlacedModel['layer']): PlacedModel => ({ model: 'x', at: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], layer });
  assert.deepEqual(flatOf(2, [m('ground'), m('solid'), m('shadow')]).map((p) => p.side), [2, undefined, 2]);
});
