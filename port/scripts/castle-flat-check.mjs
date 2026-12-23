// Checks the castle frame (P8.5ea): on the castle rectangles of levels 0..27 the terrain height
// under (x, z) = (rect x, rect y) should be constant (the castle stands on a flat plateau).
// Needs the local media: extracted_out/port/cpr (run `npm run assets` first). Nothing is written.
// Usage: node scripts/castle-flat-check.mjs   (prints one line per level and the count of flat castles)
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCollisionTables, surfaceAt, CELL } from '../dist/src/collision.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const entries = `${root}extracted_out/port/cpr/entries/`;
if (!existsSync(entries)) {
  console.error(`no ${entries} (run npm run assets first)`);
  process.exit(2);
}
const doc = JSON.parse(execFileSync('python3', ['-I', `${root}tools_src/castle_anchors.py`, `${root}extracted/exe/Ballerburg.exe`]).toString());
const files = readdirSync(entries);
const find = (suffix) => files.find((f) => f.endsWith(suffix));
let flat = 0;
let total = 0;
const bad = [];
for (const lv of doc.levels) {
  const id = String(lv.level).padStart(2, '0');
  const pln = find(`_Level${id}.pln.bin`);
  const hmm = find(`_Level${id}.hmm.bin`);
  if (!pln || !hmm) {
    console.log(`Level${id}: no pln/hmm in the cpr`);
    continue;
  }
  const t = loadCollisionTables(new Uint8Array(readFileSync(entries + pln)), new Uint8Array(readFileSync(entries + hmm)));
  const sds = [];
  for (const c of lv.castles) {
    const [x0, x1, z0, z1] = c.rect;
    const vals = [];
    for (let x = x0 + 512; x < x1; x += CELL) for (let z = z0 + 512; z < z1; z += CELL) vals.push(surfaceAt(t, x, z));
    const spread = Math.max(...vals) - Math.min(...vals);
    sds.push(spread);
    total++;
    if (spread === 0) flat++;
    else bad.push(`Level${id} player ${c.player} spread ${spread}`);
  }
  console.log(`Level${id}: spread per castle ${sds.join(' ')}`);
}
console.log(`flat castles: ${flat} of ${total}`);
if (bad.length) console.log(bad.join('\n'));
process.exit(total === 0 ? 1 : 0); // informational: the count above is the result
