// The collision walk against calls captured in the running game (tools_src/golden/collision_walk.json,
// notes/P8.3ab-collision-walk-capture.md). Needs the level tables of the local media; skipped without them.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { collide, FLAG_HIT, loadCollisionTables, type ShotRecord } from '../src/collision.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/collision_walk.json`, 'utf8')) as { rows: number[][] };
const dir = ['Main.cpr', 'Main'].map((n) => `${root}extracted_out/cpr/${n}/entries/`).find((d) => existsSync(d));
const entry = (name: string): Uint8Array | null => {
  const file = dir && readdirSync(dir).find((f) => f.endsWith(`_${name}.bin`));
  return file ? new Uint8Array(readFileSync(dir + file)) : null;
};
const pln = entry('Level00.pln'), hmm = entry('Level00.hmm');

test('collide equals the captured calls: result and hit point', { skip: pln && hmm ? false : 'no local media' }, () => {
  const tables = loadCollisionTables(pln!, hmm!);
  let terrain = 0, none = 0, object = 0;
  for (const r of golden.rows) {
    const rec: ShotRecord = { prev: [r[1]!, r[2]!, r[3]!], cur: [r[4]!, r[5]!, r[6]!], hit: [0, 0, 0], flag: 0 };
    const got = collide(rec, tables, 0);
    if (r[7] !== 0 && r[7] !== FLAG_HIT) { object++; continue; }   // hit on a building: needs the castles, not tested here
    assert.equal(got, r[7], JSON.stringify(r));
    if (r[7] === FLAG_HIT) { terrain++; assert.deepEqual(rec.hit, r.slice(8), JSON.stringify(r)); } else none++;
  }
  assert.deepEqual([terrain, object], [131, 8]);
  assert.ok(none > 200);
});
