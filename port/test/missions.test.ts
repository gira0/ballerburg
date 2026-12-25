// A win and a loss for every stage of the 32 missions, judged with the user's own level records
// (`npm run assets`). Skipped without them. The expectations are our words for each mission goal
// (notes/P2.9-campaign-goals.md); the records supply the rules.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { judge, type GoalState } from '../src/campaign/goals.js';
import { parseLevelRecord } from '../src/campaign/levelRecord.js';
import { DROPPED, allowance, msvcRand, plateauWords, thinPlateau, type Mode } from '../src/campaign/freePlay.js';
import { MISSIONS, stageCount } from '../src/campaign/missions.js';
import { entryFiles, freeRecordFile, missionFiles } from '../src/campaign/userRecords.js';

const cpr = fileURLToPath(new URL('../../../extracted_out/port/cpr/', import.meta.url)); // dist/test/
const skip = existsSync(`${cpr}manifest.json`) ? false : 'no converted game files';
const files = skip ? new Map<string, string>() : entryFiles(JSON.parse(readFileSync(`${cpr}manifest.json`, 'utf8')));
const bytes = (path: string) => new Uint8Array(readFileSync(cpr + path));

const PALACE = 29;
const FARM = 18;
const GENIUS = 26;
const TOWER = 27;
const STATUE = 28;
const ALL = [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29];

interface Stage {
  you: number;
  /** Sides whose palace the winner destroys. */
  palaces?: number[];
  /** Buildings the winner destroys, per side. */
  raze?: [number, number[]][];
  build?: number[];
  people?: number;
  minutes?: number;
  pay?: true;
  /** Losses besides your own palace: a side whose palace must stand, a building you must keep, a time limit. */
  guard?: number[];
  keep?: number;
  limit?: number;
}

const EXPECT: Record<string, Stage[]> = {
  '1_1': [{ you: 0, raze: [[3, [18, 19, 20, 21, 25]]], guard: [3], limit: 30 }],
  '1_2': [{ you: 2, raze: [[1, [FARM]]], build: [GENIUS], guard: [1] }],
  '1_3': [{ you: 0, palaces: [2, 3], keep: GENIUS }],
  '1_4': [{ you: 0, raze: [[3, [18, 19, 20, 22, 24, 26]]], guard: [3], limit: 20 }],
  '1_5': [{ you: 0, palaces: [2] }],
  '1_6': [{ you: 3, palaces: [0], limit: 15 }],
  '1_7': [{ you: 3, palaces: [2], guard: [1] }],
  '1_8': [{ you: 0, palaces: [2, 3], guard: [1] }],
  '2_1': [{ you: 0, build: [STATUE], people: 50 }, { you: 0, palaces: [3] }],
  '2_2': [{ you: 1, palaces: [0, 2], guard: [3] }],
  '2_3': [{ you: 0, raze: [[1, [STATUE]], [2, [STATUE]]], guard: [1, 2], limit: 15 }],
  '2_4': [{ you: 3, build: [STATUE] }, { you: 3, palaces: [0, 2] }],
  '2_5': [{ you: 0, raze: [[3, [STATUE]]], guard: [3] }, { you: 0, palaces: [3] }],
  '2_6': [{ you: 0, pay: true, guard: [2] }, { you: 0, palaces: [1], limit: 20 }],
  '2_7': [{ you: 0, palaces: [3] }],
  '2_8': [{ you: 3, palaces: [0, 2], guard: [1] }],
  '3_1': [{ you: 0, palaces: [2] }],
  '3_2': [{ you: 0, palaces: [1, 2], guard: [3] }, { you: 0, palaces: [3] }],
  '3_3': [{ you: 1, minutes: 15, guard: [2], limit: 20 }],
  '3_4': [{ you: 3, palaces: [1, 2] }],
  '3_5': [{ you: 0, minutes: 3, limit: 3 }, { you: 0, palaces: [1] }],
  '3_6': [{ you: 0, build: ALL.filter((t) => t !== 23 && t !== PALACE), people: 80 }],
  '3_7': [{ you: 0, palaces: [3] }],
  '3_8': [{ you: 0, palaces: [2, 3] }],
  '4_1': [{ you: 0, raze: [[3, [TOWER]]] }, { you: 0, palaces: [2] }],
  '4_2': [{ you: 0, palaces: [2, 3] }],
  '4_3': [{ you: 0, palaces: [2, 3] }],
  '4_4': [{ you: 1, palaces: [0] }],
  '4_5': [{ you: 1, raze: [[3, [TOWER]]], minutes: 5, limit: 5 }, { you: 1, palaces: [3] }],
  '4_6': [{ you: 2, minutes: 5, limit: 5 }, { you: 2, minutes: 10, limit: 10 }],
  '4_7': [{ you: 2, palaces: [0, 1], limit: 20 }],
  '4_8': [{ you: 2, palaces: [0, 1, 3] }],
};

for (const m of MISSIONS) {
  test(`chapter ${m.chapter} mission ${m.level}: every stage can be won and lost`, { skip }, () => {
    const paths = missionFiles(files, m)!;
    const expected = EXPECT[`${m.chapter}_${m.level}`]!;
    assert.equal(paths.length, stageCount(m));
    assert.equal(expected.length, paths.length);
    paths.forEach((path, k) => {
      const want = expected[k]!;
      const rec = parseLevelRecord(bytes(path));
      assert.equal(rec.human, want.you);
      const start = rec.present.map((there, i) =>
        !there ? [] : i === want.you ? ALL.filter((t) => !want.build?.includes(t)) : [...ALL]);
      const state = (sides: number[][], over: Partial<GoalState> = {}): GoalState => ({
        units: 0, gold: 0, people: 0, research: 0x400, ...over,
        sides: sides.map((b) => ({ palace: b.includes(PALACE), buildings: b })),
      });
      const run = (sides: number[][], over?: Partial<GoalState>) => judge(rec, state(sides, over), m.chapter, m.level).outcome;
      const without = (sides: number[][], side: number, types: number[]) =>
        sides.map((b, i) => (i === side ? b.filter((t) => !types.includes(t)) : b));

      assert.equal(run(start), 'open', `stage ${k + 1} start`);

      let won = start;
      for (const s of want.palaces ?? []) won = without(won, s, [PALACE]);
      for (const [s, types] of want.raze ?? []) won = without(won, s, types);
      won = won.map((b, i) => (i === want.you ? [...b, ...(want.build ?? [])] : b));
      const goal: Partial<GoalState> = {
        units: (want.minutes ?? 0) * 60, people: want.people ?? 0, ...(want.pay && { owed: [[0, 0, 0, 0]] }),
      };
      assert.equal(run(won, goal), 'won', `stage ${k + 1} win`);

      assert.equal(run(without(start, want.you, [PALACE])), 'lost', `stage ${k + 1} own palace`);
      for (const s of want.guard ?? []) assert.equal(run(without(start, s, [PALACE])), 'lost', `stage ${k + 1} side ${s}`);
      if (want.keep !== undefined) assert.equal(run(without(start, want.you, [want.keep])), 'lost');
      if (want.limit !== undefined) assert.equal(run(start, { units: want.limit * 60 + 1 }), 'lost', `stage ${k + 1} time`);
    });
  });
}

test('free-play start counts from the user\'s plateau lists', { skip }, () => {
  const human = [[6, 6, 6], [6, 6, 6], [1, 2, 3], [1, 2, 3]];
  const cpu = [[6, 4, 3], [6, 4, 3], [1, 1, 1], [1, 1, 1]];
  for (const mode of [0, 1, 2, 3] as Mode[]) {
    assert.ok(freeRecordFile(files, mode));
    for (let i = 0; i < 5; i++) {
      const words = plateauWords(bytes(files.get(`Data\\Plateaus\\plateau.${200 + 10 * mode + i}`)!));
      for (const enemies of [1, 2, 3]) {
        const weapons = (isCpu: boolean) => thinPlateau(words, mode, allowance(mode, enemies, isCpu), msvcRand(i + 1))
          .filter((w) => (w >>> 16 & 0x3f) >= 0x22 && w !== DROPPED).length;
        assert.equal(weapons(false), human[mode]![enemies - 1]);
        assert.equal(weapons(true), cpu[mode]![enemies - 1]);
      }
    }
  }
});
