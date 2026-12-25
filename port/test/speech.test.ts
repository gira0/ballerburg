import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fullDurability } from '../src/damage.js';
import {
  CHATTER, COMPARISONS, ENEMY_DAMAGED, ENEMY_ONE_SHOT, HINTS, SpeechGate, clipFile, hitSpeech, lossLine,
  readSpeechTables, speechChance, speechEvents, type SpeechTables,
} from '../src/speech.js';
import { campaignEvents } from '../src/speechCampaign.js';

// Made-up tables: level 3 for every line, 32 ticks for every clip.
const tables: SpeechTables = { level: () => 3, length: () => 32 };
const low = () => 0;

test('events: distinct ids, no overlap of their variants, all inside the chance rule', () => {
  assert.deepEqual([speechEvents().length, campaignEvents().length], [69, 62]);
  const events = [...speechEvents(), ...campaignEvents()].sort((a, b) => a.id - b.id);
  events.forEach((e, i) => {
    const next = events[i + 1];
    if (next) assert.ok(e.id + e.variants <= next.id, `${e.name} overlaps ${next.name}`);
    assert.doesNotThrow(() => speechChance(e.id, 0, 3));
  });
});

test('a hit: damaged buildings above type 0x10, and undamaged ones destroyed at once', () => {
  assert.equal(hitSpeech(0x12, 4, false)?.name, 'D201');
  assert.equal(hitSpeech(0x1d, 4, false)?.name, 'D201');
  assert.equal(hitSpeech(0x10, 4, false), undefined);
  assert.equal(hitSpeech(0x13, fullDurability(0x13), true)?.name, 'D203');
  assert.equal(hitSpeech(0x13, 3, true), undefined);
});

test('lost buildings and weapons of both sides; some lines only for the last one', () => {
  const name = (own: boolean, type: number, left: number): string | undefined => lossLine(own, type, left)?.name;
  assert.equal(name(false, 0x13, 0), 'D404');
  assert.equal(name(false, 0x13, 1), undefined);
  assert.equal(name(false, 0x12, 1), 'D401');
  assert.equal(name(false, 0x12, 0), 'D502');
  assert.equal(name(true, 0x12, 0), 'B102');
  assert.equal(name(true, 0x12, 2), 'B301');
  assert.equal(name(true, 0x10, 0), undefined);
  assert.equal(name(true, 0x2e, 0), 'B209');
  assert.equal(name(false, 0x31, 0), 'D301');
  assert.equal(name(false, 0x28, 0), undefined);
});

test('chance rule: hints once, comparisons and chatter after 80 s of quiet', () => {
  assert.equal(speechChance(HINTS.fewPeople.id, 0, 0), 100);
  assert.equal(speechChance(HINTS.fewPeople.id, 1, 3), 0);
  assert.equal(speechChance(COMPARISONS.people.behind.id, 0, 2), 0);
  assert.equal(speechChance(COMPARISONS.people.behind.id, 0, 3), 100);
  assert.equal(speechChance(COMPARISONS.people.behind.id, 1, 3), 0);
  assert.equal(speechChance(CHATTER.calm.id, 5, 3), 100);
  assert.equal(speechChance(CHATTER.bored.id, 5, 2), 0);
});

test('every eleventh chatter line resets the counters', () => {
  const gate = new SpeechGate(tables, low);
  const second = 16;
  let now = 0;
  const after = (event: typeof CHATTER.calm): string | null => gate.request(event, (now += 90 * second), 5);
  assert.notEqual(gate.request(HINTS.fewPeople, 16, 5), null);
  assert.notEqual(after(COMPARISONS.people.behind), null);
  assert.equal(after(HINTS.fewPeople), null);
  assert.equal(after(COMPARISONS.people.behind), null);
  for (let i = 0; i < 10; i++) assert.notEqual(after(CHATTER.calm), null);
  assert.notEqual(after(HINTS.fewPeople), null);
  assert.notEqual(after(COMPARISONS.people.behind), null);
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
  assert.equal(speechChance(34, 0, 0), 100);
  assert.equal(speechChance(34, 1, 3), 0);
  assert.throws(() => speechChance(499, 0, 3), RangeError);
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

test('gate: a line of higher priority cuts off a running one, not the other way round', () => {
  const gate = new SpeechGate({ level: () => 0, length: () => 4000 }, low);
  const event = (id: number, priority: number) => ({ ...ENEMY_DAMAGED, id, priority });
  assert.notEqual(gate.request(ENEMY_DAMAGED, 160, 5), null);
  assert.notEqual(gate.request(event(0, 2), 161, 5), null);
  assert.equal(gate.request(event(10, 2), 162, 5), null);
  assert.notEqual(gate.request(event(35, 3), 163, 5), null);
  assert.equal(gate.request(ENEMY_DAMAGED, 400, 5), null);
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
