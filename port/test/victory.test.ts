import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { judge } from '../src/campaign/goals.js';
import { RECORD_BYTES, parseLevelRecord } from '../src/campaign/levelRecord.js';

// The win and loss test of a level against the original's 0x4163f0, from tools_src/victory_vectors.py (P8.3sc).
interface Case {
  readonly chapter: number; readonly level: number; readonly units: number; readonly sides: readonly (readonly number[])[];
  readonly gold: number; readonly people: number; readonly research: number; readonly want: number;
}
const golden = JSON.parse(readFileSync(fileURLToPath(new URL('../../../tools_src/golden/victory.json', import.meta.url)), 'utf8')) as
  { readonly records: string; readonly cases: readonly Case[] };

test('who has won or lost a level is what the original says', () => {
  const records = inflateSync(Buffer.from(golden.records, 'base64'));
  const wrong: string[] = [];
  for (const [n, c] of golden.cases.entries()) {
    const rec = parseLevelRecord(new Uint8Array(records.subarray(n * RECORD_BYTES, (n + 1) * RECORD_BYTES)));
    const { outcome } = judge(rec, {
      units: c.units, sides: c.sides.map((buildings) => ({ palace: buildings.includes(0x1d), buildings })),
      gold: c.gold, people: c.people, research: c.research,
    }, c.chapter, c.level);
    const want = c.want === 1 ? 'won' : c.want === 255 ? 'lost' : 'open';
    if (outcome !== want) wrong.push(`case ${n} chapter ${c.chapter}: ${outcome}, not ${want}`);
  }
  assert.deepEqual([wrong.length, wrong.slice(0, 5)], [0, []]);
});
