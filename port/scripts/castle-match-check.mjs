// Plays a scripted match on every level with the game's own castles (P8.5ef): the human aims at the enemy palace each
// turn, and every match must end with a fallen palace. Prints counts only. Needs `npm run assets` and `npm run build`.
// Usage: node scripts/castle-match-check.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { castlesForLevel, parseLayoutDoc } from '../dist/src/castleLayout.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { CPU, WEAPONS, aimAt, humanShot, isOver, newGame, status, viewCellOf } from '../dist/src/play.js';
import { readShotTables } from '../dist/src/shotPhysics.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const doc = parseLayoutDoc(json(`${cpr}castle_layouts.json`));
const files = new Map(json(`${cpr}manifest.json`).records.filter((r) => r.status === 'entry').map((r) => [r.name, cpr + r.file]));
const shots = readShotTables(read(`${root}extracted/exe/Ballerburg.exe`));

let open = 0;
for (const { level, record } of doc.levels) {
  const name = `Level\\Level${String(level).padStart(2, '0')}`;
  const terrain = loadCollisionTables(read(files.get(`${name}.pln`)), read(files.get(`${name}.hmm`)));
  const g = newGame(terrain, shots, 1, castlesForLevel(doc, level));
  const start = status(g).cellsAlive;
  for (let n = 0; !isOver(g) && n < 300; n++) {
    const weapon = WEAPONS[n % WEAPONS.length].type;
    humanShot(g, weapon, aimAt(g, viewCellOf(g.match.sides[CPU].cells[0]), weapon));
  }
  const s = status(g);
  if (!s.over) open += 1;
  console.log(`level ${level} (${record ?? 'default'}): buildings ${start.join('/')}, shots ${s.fired.join('/')}, `
    + `palace durability ${s.palaceHp.join('/')}${s.over ? '' : ' NOT OVER'}`);
}
console.log(`${doc.levels.length - open} of ${doc.levels.length} matches ended with a fallen palace`);
process.exit(open === 0 ? 0 : 1);
