// Plays a scripted real-time match on every level with the game's own castles (P8.5ef, P8.3p), twice with the same seed
// and orders: both runs must have the same state hash after every 256 ticks, and every match must end. The player fires
// every loaded weapon at the enemy palace; a player without a weapon buys one. The player aims once per weapon and does not
// allow for wind, so the matches to the end are calm; a shorter pair with wind only has to give the same hashes.
// Prints counts only.
// Needs `npm run assets` and `npm run build`. Usage: node scripts/castle-match-check.mjs [seed]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { castlesForLevel, parseLayoutDoc } from '../dist/src/castleLayout.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { aimAt, buy, fireWeapon, isOver, newGame, status, tickGame, weaponsOf } from '../dist/src/play.js';
import { readShotTables } from '../dist/src/shotPhysics.js';
import { hashSim } from '../dist/src/sim/hash.js';
import { TICK_SECONDS } from '../dist/src/sounds.js';

const seed = Number(process.argv[2] ?? 1);
const TREBUCHET = 0x26;
const MAX_TICKS = 100000, WINDY_TICKS = 8192;
const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const doc = parseLayoutDoc(json(`${cpr}castle_layouts.json`));
const files = new Map(json(`${cpr}manifest.json`).records.filter((r) => r.status === 'entry').map((r) => [r.name, cpr + r.file]));
const shots = readShotTables(read(`${root}extracted/exe/Ballerburg.exe`));

function play(terrain, level, wind, ticks = MAX_TICKS) {
  const g = newGame(terrain, shots, seed, castlesForLevel(doc, level), wind);
  const start = status(g);
  const aims = new Map();
  const hashes = [];
  while (!isOver(g) && status(g).tick < ticks) {
    const weapons = weaponsOf(g);
    if (weapons.length === 0) buy(g, TREBUCHET);
    for (const { slot, type, refusal } of weapons) {
      if (refusal !== undefined) continue;
      const key = `${slot} ${type}`;
      if (!aims.has(key)) aims.set(key, aimAt(g, slot, g.anchors.cpu));
      fireWeapon(g, slot, aims.get(key));
    }
    tickGame(g);
    if (status(g).tick % 256 === 0 || isOver(g)) hashes.push(hashSim(g.match.sim));
  }
  return { start, end: status(g), hashes };
}

let bad = 0;
for (const { level, record } of doc.levels) {
  const name = `Level\\Level${String(level).padStart(2, '0')}`;
  const terrain = loadCollisionTables(read(files.get(`${name}.pln`)), read(files.get(`${name}.hmm`)));
  const { start, end, hashes } = play(terrain, level);
  const same = play(terrain, level).hashes.join() === hashes.join();
  const windy = () => play(terrain, level, { strength: 1 + level % 8, change: level % 6 }, WINDY_TICKS).hashes.join();
  const wind = windy();
  const sameWindy = wind === windy() && !hashes.join().startsWith(wind);
  if (!end.over || !same || !sameWindy) bad += 1;
  console.log(`level ${level} (${record ?? 'default'}): buildings ${start.cellsAlive.join('/')}, weapons ${start.weapons.join('/')}, `
    + `shots ${end.fired.join('/')}, ${(end.tick * TICK_SECONDS / 60).toFixed(1)} min, palace ${end.palaceHp.join('/')}, `
    + `hash ${hashes.at(-1).toString(16).padStart(8, '0')}${end.over ? '' : ' NOT OVER'}${same ? '' : ' RUNS DIFFER'}${sameWindy ? '' : ' WIND RUNS DIFFER'}`);
}
console.log(`${doc.levels.length - bad} of ${doc.levels.length} matches ended and gave the same hashes twice`);
process.exit(bad === 0 ? 0 : 1);
