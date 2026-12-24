import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Flight } from '../src/aim.js';
import { fullDurability } from '../src/damage.js';
import { CPU, HUMAN, type FiredShot } from '../src/play.js';
import {
  ENEMY_DAMAGED, ENEMY_ONE_SHOT, SpeechGate, clipFile, readSpeechTables, shotSpeech, speechChance, speechEvents,
  type SpeechTables,
} from '../src/speech.js';

const flight: Flight = { cells: [[60, 64], [61, 64]], end: 'hit', ticks: 90, hit: [61, 64], track: [], impact: [5120, 0, 512], flagged: false };
const hit = (target: number, type: number, damage: number, removed: boolean): FiredShot => ({
  weapon: 0x24, flight, report: { target, cell: 0, damage, removed }, struck: { cell: [61, 64], type },
});
const names = (shot: FiredShot, left: number): string[] => shotSpeech(shot, left).map((e) => e.name);
// Made-up tables: level 3 for every line, 32 ticks for every clip.
const tables: SpeechTables = { level: () => 3, length: () => 32 };
const low = () => 0;

test('events: distinct ids, no overlap of their variants, all inside the chance rule', () => {
  const events = speechEvents();
  assert.equal(events.length, 48);
  events.forEach((e, i) => {
    const next = events[i + 1];
    if (next) assert.ok(e.id + e.variants <= next.id, `${e.name} overlaps ${next.name}`);
    assert.doesNotThrow(() => speechChance(e.id, 0, 3));
  });
});

test('a miss and a hit on the ground say nothing', () => {
  assert.deepEqual(shotSpeech({ weapon: 0x24, flight, report: null }, 0), []);
});

test('damage: only the player\'s hit on an enemy building above type 0x10 is commented', () => {
  assert.deepEqual(names(hit(CPU, 0x12, 4, false), 1), ['D201']);
  assert.deepEqual(names(hit(CPU, 0x1d, 4, false), 1), ['D201']);
  assert.deepEqual(names(hit(CPU, 0x10, 4, false), 1), []);
  assert.deepEqual(names(hit(CPU, 0, 4, false), 1), []);
  assert.deepEqual(names(hit(HUMAN, 0x12, 4, false), 1), []);
});

test('enemy building lost: one-shot line first, some lines only for the last one', () => {
  assert.deepEqual(names(hit(CPU, 0x13, fullDurability(0x13), true), 0), ['D203', 'D404']);
  assert.deepEqual(names(hit(CPU, 0x13, 3, true), 1), []);
  assert.deepEqual(names(hit(CPU, 0x12, 3, true), 1), ['D401']);
  assert.deepEqual(names(hit(CPU, 0x12, 3, true), 0), ['D502']);
  assert.deepEqual(names(hit(CPU, 0x18, 3, true), 2), ['D402']);
  assert.deepEqual(names(hit(CPU, 0, fullDurability(0), true), 1), ['D203']);
  assert.deepEqual(names(hit(CPU, 0x1d, 3, true), 0), []);
});

test('own losses and weapons have their own lines', () => {
  assert.deepEqual(names(hit(HUMAN, 0x12, fullDurability(0x12), true), 0), ['B102']);
  assert.deepEqual(names(hit(HUMAN, 0x12, 1, true), 2), ['B301']);
  assert.deepEqual(names(hit(HUMAN, 0x13, 1, true), 2), ['B302']);
  assert.deepEqual(names(hit(HUMAN, 0x10, 1, true), 0), []);
  assert.deepEqual(names(hit(HUMAN, 0x2e, 1, true), 0), ['B209']);
  assert.deepEqual(names(hit(CPU, 0x31, 1, true), 0), ['D301']);
  assert.deepEqual(names(hit(CPU, 0x28, 1, true), 0), []);
});

test('chance rule: quiet time and counters', () => {
  assert.equal(speechChance(ENEMY_DAMAGED.id, 0, 0), 0);
  assert.equal(speechChance(ENEMY_DAMAGED.id, 1, 1), 80);
  assert.equal(speechChance(ENEMY_ONE_SHOT.id, 6, 3), 0);
  assert.equal(speechChance(181, 0, 3), 0);
  assert.equal(speechChance(202, 0, 1), 0);
  assert.equal(speechChance(202, 2, 2), 60);
  assert.equal(speechChance(235, 0, 1), 0);
  assert.equal(speechChance(235, 2, 2), 33);
  assert.equal(speechChance(385, 1, 1), 50);
  assert.equal(speechChance(421, 9, 1), 100);
  assert.throws(() => speechChance(300, 0, 3), RangeError);
});

test('gate: silent for the first 160 ticks and for 160 ticks after a line', () => {
  const gate = new SpeechGate(tables, low);
  assert.equal(gate.request(ENEMY_DAMAGED, 159, 5), null);
  assert.equal(gate.request(ENEMY_DAMAGED, 160, 5), 'speech/kugelschlepper/d2011.mp3');
  assert.equal(gate.request(ENEMY_DAMAGED, 319, 5), null);
  assert.notEqual(gate.request(ENEMY_DAMAGED, 320, 5), null);
});

test('gate: nothing interrupts a running clip', () => {
  const gate = new SpeechGate({ level: () => 3, length: () => 400 }, low);
  assert.notEqual(gate.request(ENEMY_DAMAGED, 160, 5), null);
  assert.equal(gate.request(ENEMY_DAMAGED, 560, 5), null); // ends at 560, and the game waits for a later tick
  assert.notEqual(gate.request(ENEMY_DAMAGED, 576, 5), null);
});

test('gate: a line above the comment level is not heard, but it counts', () => {
  const gate = new SpeechGate(tables, () => 90);
  assert.equal(gate.request(ENEMY_DAMAGED, 160, 2), null);
  assert.equal(gate.request(ENEMY_DAMAGED, 400, 5), null); // the chance is down to 80 percent
  assert.notEqual(new SpeechGate(tables, () => 90).request(ENEMY_DAMAGED, 160, 5), null);
});

test('clip names: the variant counts from 1', () => {
  assert.equal(clipFile(ENEMY_ONE_SHOT, 7), 'speech/kugelschlepper/d2038.mp3');
  const rolls = [0, 4]; // the chance, then the variant
  assert.equal(new SpeechGate(tables, () => rolls.shift()!).request(ENEMY_DAMAGED, 160, 5), 'speech/kugelschlepper/d2015.mp3');
});

test('speech tables are read by event id; a short file has none', () => {
  const exe = new Uint8Array(0x137000);
  exe[0x136a58 + 323] = 4;
  new DataView(exe.buffer).setInt16(0x11a9d0 + (0x84 + 323) * 8, 48, true);
  const read = readSpeechTables(exe)!;
  assert.equal(read.level(323), 4);
  assert.equal(read.length(323), 48);
  assert.equal(readSpeechTables(exe.subarray(0, 0x136a58 + 498)), null);
});
