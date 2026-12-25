// Campaign, profile and free-play rules (P8.5f) on hand-made records; no game files are needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeGoals, judge, type GoalState, type SideState } from '../src/campaign/goals.js';
import { parseLevelRecord, RECORD_BYTES } from '../src/campaign/levelRecord.js';
import { DROPPED, allowance, judgeAction, judgeActionPalace, moneyFactor, msvcRand, plateauWords, thinPlateau } from '../src/campaign/freePlay.js';
import { isUnlocked, judgeMission, MISSIONS, missionIndex, stageCount, startMission } from '../src/campaign/missions.js';
import { addProfile, deleteProfile, loadProfiles, recordWin, saveProfiles } from '../src/campaign/profiles.js';
import { campaignMenu } from '../src/menu/menuModel.js';

/** A record with side 0 (human) against side 1, palaces required of side 0. */
function record(edit: (v: DataView) => void = () => {}): Uint8Array {
  const b = new Uint8Array(RECORD_BYTES);
  const v = new DataView(b.buffer);
  b.set([1, 1, 0xff, 0xff], 0xac);
  v.setUint8(0xc7, 0b11100100); // teams 0, 1, 2, 3
  v.setUint8(0x109, 1);
  v.setUint8(0xff, 240);
  v.setUint16(0x11a, 0x800, true);
  edit(v);
  return b;
}
const side = (...buildings: number[]): SideState => ({ palace: buildings.includes(29), buildings });
const state = (over: Partial<GoalState> = {}): GoalState =>
  ({ units: 0, gold: 0, people: 0, research: 0, sides: [side(29, 18), side(29, 18), side(), side()], ...over });

test('the last palace wins at once; losing the required palace loses', () => {
  const rec = parseLevelRecord(record((v) => v.setUint16(0x11c, 0x800, true)));
  assert.equal(judge(rec, state(), 1, 1).outcome, 'open');
  assert.deepEqual(judge(rec, state({ sides: [side(29), side(18), side(), side()] }), 1, 1), { outcome: 'won', reason: 'last-palace' });
  assert.deepEqual(judge(rec, state({ sides: [side(18), side(29), side(), side()] }), 1, 1), { outcome: 'lost', reason: 'palace-kept' });
});

test('time limit, gold, people and owed gold are read from the record', () => {
  const rec = parseLevelRecord(record((v) => {
    v.setUint8(0xff, 2); v.setInt32(0x10c, 500, true); v.setUint8(0x110, 5); v.setUint8(0x111, 1); v.setInt16(0x26, -30, true);
  }));
  const paid = [[0, 0, 0, 0], [], [], []];
  const done = state({ units: 60, gold: 500, people: 5, owed: paid });
  assert.equal(judge(rec, done, 2, 1).outcome, 'won');
  for (const miss of [{ units: 59 }, { gold: 499 }, { people: 4 }, { owed: rec.owed }]) {
    assert.equal(judge(rec, { ...done, ...miss }, 2, 1).outcome, 'open');
  }
  assert.deepEqual(judge(rec, { ...done, units: 121 }, 2, 1), { outcome: 'lost', reason: 'time' });
  assert.ok(describeGoals(rec).win.includes('Give side 2 3000 gold.'));
});

test('Wald 2 asks the Langer Fritz research besides the building', () => {
  const rec = parseLevelRecord(record((v) => v.setUint16(0x112, 0x100, true)));
  const built = state({ sides: [side(29, 0x1a), side(29), side(), side()] });
  assert.equal(judge(rec, built, 1, 2).outcome, 'open');
  assert.equal(judge(rec, { ...built, research: 0x400 }, 1, 2).outcome, 'won');
  assert.equal(judge(rec, built, 1, 3).outcome, 'won');
});

test('a two-stage mission moves on after the first stage', () => {
  const first = parseLevelRecord(record((v) => v.setUint8(0x110, 5)));
  const second = parseLevelRecord(record((v) => v.setUint16(0x11c, 0x800, true)));
  const run = startMission({ chapter: 2, level: 1 }, [first, second]);
  assert.deepEqual(judgeMission(run, state({ people: 5 })), { outcome: 'open', nextStage: true });
  assert.equal(judgeMission(run, state({ people: 5 })).outcome, 'open');
  assert.equal(judgeMission(run, state({ sides: [side(29), side(), side(), side()] })).outcome, 'won');
  assert.equal(MISSIONS.filter((m) => stageCount(m) === 2).length, 9);
});

test('unlocks open the next level of the same campaign only and survive a reload', () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  let p = addProfile(loadProfiles(store), ' Anna ');
  assert.throws(() => recordWin(p, { chapter: 1, level: 2 }, 100), /locked/);
  p = recordWin(p, { chapter: 1, level: 1 }, 100);
  p = recordWin(p, { chapter: 1, level: 1 }, 200);
  saveProfiles(store, p);
  const again = loadProfiles(store);
  assert.deepEqual(again, p);
  assert.equal(again.list[0]!.name, 'Anna');
  assert.equal(again.list[0]!.best[0], 100);
  const menu = campaignMenu(again.list[0]!);
  assert.deepEqual(menu.map((c) => c.levels.length), [2, 1, 1, 1]);
  assert.equal(isUnlocked(again.list[0]!.mask, { chapter: 2, level: 2 }), false);
  assert.equal(new Set(MISSIONS.map(missionIndex)).size, 32);
  assert.throws(() => deleteProfile(again, 0));
  assert.equal(deleteProfile(addProfile(again, 'B'), 0).active, 0);
  kept.set('ballerburg.profiles.v1', '{broken');
  assert.deepEqual(loadProfiles(store), { list: [], active: -1 });
});

test('free play: money factor, Action win rule and start slots', () => {
  assert.deepEqual([1, 2, 3].map((n) => moneyFactor(1, n)), [1, 1.5, 2]);
  assert.equal(moneyFactor(0, 3), 1);
  const s = (team: number, weapons: number) => ({ present: true, team, weapons });
  assert.equal(judgeAction(0, [s(0, 1), s(1, 0)]).outcome, 'won');
  assert.equal(judgeAction(0, [s(0, 0), s(1, 2)]).outcome, 'lost');
  assert.equal(judgeAction(0, [s(0, 1), s(1, 2)]).outcome, 'open');
  assert.equal(judgeActionPalace(0, [0, 1], 0).outcome, 'lost');
  assert.equal(judgeActionPalace(0, [0, 1], 1).outcome, 'won');
  // A made-up plateau: one palace and ten candidate farms.
  const words = [0x1d << 16, ...Array.from({ length: 10 }, (_, i) => (0x12 << 16) | (i << 10))];
  const bytes = new Uint8Array(4 * words.length + 4);
  words.forEach((w, i) => new DataView(bytes.buffer).setUint32(4 * i, w >>> 0, true));
  new DataView(bytes.buffer).setUint32(4 * words.length, 0xffffffff, true);
  assert.deepEqual(plateauWords(bytes), words);
  for (const seed of [1, 2, 3, 99]) {
    const kept = thinPlateau(words, 3, allowance(3, 1, false), msvcRand(seed));
    assert.equal(kept.filter((k) => k !== DROPPED && k >>> 16 === 0x12).length, 3);
  }
});
