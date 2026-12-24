// Plays a scripted real-time match on every level with the game's own castles (P8.5ef, P8.3p), twice with the same seed
// and orders: both runs must have the same state hash after every 256 ticks. A match that does not end is a stalemate (the
// computer mends its palace as fast as the player hits it): printed, but no error. The player fires
// every loaded weapon at the enemy palace; a player without a weapon buys one. Prints counts only.
// Then the same for half an hour in which nobody can win: a palace never falls below half, and the player fires one weapon
// a minute. In that time the computer must shoot, buy, build and repair on every level (P8.3qa), and research on most: on
// some levels its gold goes into repairs for the whole time. It must cast spells on some. Both castles start with more people here, because a poor
// castle only saves for its next shot.
// Last, a short match with wind has to give the same hashes twice, other ones than without wind. The player aims once per
// weapon and does not allow for wind, so the other matches are calm.
// Needs `npm run assets` and `npm run build`. The levels can be split over several runs:
// node scripts/castle-match-check.mjs [seed] [part] [parts]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { castlesForLevel, parseLayoutDoc } from '../dist/src/castleLayout.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { aimAt, buy, fireWeapon, isOver, newGame, status, tickGame, weaponsOf } from '../dist/src/play.js';
import { readShotTables } from '../dist/src/shotPhysics.js';
import { hashSim } from '../dist/src/sim/hash.js';
import { TICK_SECONDS } from '../dist/src/sounds.js';

const [seed, part, parts] = [1, 0, 1].map((byDefault, i) => Number(process.argv[2 + i] ?? byDefault));
const TREBUCHET = 0x26;
const CPU = 1;
const FIRST_WEAPON = 0x22;
const MAX_TICKS = 100000, WINDY_TICKS = 8192;
const SIEGE_TICKS = 30 * 60 / TICK_SECONDS;
const SIEGE_PAUSE = 60 / TICK_SECONDS;
const TYPE_PALACE = 0x1d;
const PALACE_FLOOR = 100;
const SIEGE_PEOPLE = 100;
/** What a computer castle does not get to in half an hour on every level. */
const RARE = ['research', 'learnt', 'casts'];
const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const doc = parseLayoutDoc(json(`${cpr}castle_layouts.json`));
const files = new Map(json(`${cpr}manifest.json`).records.filter((r) => r.status === 'entry').map((r) => [r.name, cpr + r.file]));
const shots = readShotTables(read(`${root}extracted/exe/Ballerburg.exe`));

function play(terrain, level, { siege = false, wind, ticks = siege ? SIEGE_TICKS : MAX_TICKS } = {}) {
  const g = newGame(terrain, shots, seed, castlesForLevel(doc, level), wind);
  const start = status(g);
  const aims = new Map();
  const hashes = [];
  const did = { shots: 0, buys: 0, builds: 0, repairs: 0, research: 0, learnt: 0, casts: 0 };
  g.onEvent = (e) => {
    if (e.side !== CPU) return;
    if (e.kind === 'launch') did.shots += 1;
    if (e.kind === 'built') did[e.type >= FIRST_WEAPON ? 'buys' : 'builds'] += 1;
    if (e.kind === 'repaired') did.repairs += 1;
    if (e.kind === 'researched') did.research += 1;
    if (e.kind === 'magic' && e.what === 'learnt') did.learnt += 1;
    if (e.kind === 'magic' && e.what === 'cast') did.casts += 1;
  };
  const { castles } = g.match.sim;
  if (siege) for (const { wealth } of castles) wealth.people = SIEGE_PEOPLE;
  let nextShot = 0;
  while (!isOver(g) && status(g).tick < ticks) {
    if (siege) {
      for (const { cells } of castles) {
        const palace = cells.find((cell) => cell?.type === TYPE_PALACE);
        palace.durability = Math.max(palace.durability, PALACE_FLOOR);
      }
    }
    const weapons = weaponsOf(g);
    if (weapons.length === 0) buy(g, TREBUCHET);
    for (const { slot, type, refusal } of weapons) {
      if (refusal !== undefined || status(g).tick < nextShot) continue;
      const key = `${slot} ${type}`;
      if (!aims.has(key)) aims.set(key, aimAt(g, slot, g.anchors.cpu));
      fireWeapon(g, slot, aims.get(key));
      if (siege) nextShot = status(g).tick + SIEGE_PAUSE;
    }
    tickGame(g);
    if (status(g).tick % 256 === 0 || isOver(g)) hashes.push(hashSim(g.match.sim));
  }
  return { start, end: status(g), hashes, did };
}

let bad = 0;
const researching = [], withoutResearch = [], casting = [], withoutSpell = [];
for (const { level, record } of doc.levels.filter((_, i) => i % parts === part)) {
  const name = `Level\\Level${String(level).padStart(2, '0')}`;
  const terrain = loadCollisionTables(read(files.get(`${name}.pln`)), read(files.get(`${name}.hmm`)));
  for (const siege of [false, true]) {
    const { start, end, hashes, did } = play(terrain, level, { siege });
    const problems = [
      play(terrain, level, { siege }).hashes.join() !== hashes.join() && 'RUNS DIFFER',
      siege && end.over && 'OVER',
      siege && Object.entries(did).some(([kind, n]) => n === 0 && !RARE.includes(kind)) && 'COMPUTER IDLE',
    ].filter(Boolean);
    bad += problems.length;
    if (siege) (did.research > 0 ? researching : withoutResearch).push(level);
    if (siege) (did.casts > 0 ? casting : withoutSpell).push(level);
    console.log(`level ${level} ${siege ? 'siege' : 'match'} (${record ?? 'default'}): `
      + `buildings ${start.cellsAlive.join('/')} -> ${end.cellsAlive.join('/')}, `
      + `weapons ${start.weapons.join('/')} -> ${end.weapons.join('/')}, player's shots ${end.fired[0]}, `
      + `computer ${Object.entries(did).map(([kind, n]) => `${kind} ${n}`).join(' ')}, `
      + `${(end.tick * TICK_SECONDS / 60).toFixed(1)} min, palace ${end.palaceHp.join('/')}, `
      + `hash ${hashes.at(-1).toString(16).padStart(8, '0')} ${siege || end.over ? '' : 'stalemate '}${problems.join(', ')}`.trimEnd());
  }
  const wind = { strength: 1 + level % 8, change: level % 6 };
  const [windy, again, calm] = [wind, wind, undefined].map((w) => play(terrain, level, { wind: w, ticks: WINDY_TICKS }).hashes.join());
  const ok = windy === again && windy !== calm;
  if (!ok) bad += 1;
  console.log(`level ${level} wind ${wind.strength}/${wind.change}: ${ok ? 'ok' : 'RUNS DIFFER OR EQUAL THE CALM ONE'}`);
}
if (researching.length <= withoutResearch.length) {
  bad += 1;
  console.log('NO RESEARCH ON MOST LEVELS');
}
if (casting.length === 0) {
  bad += 1;
  console.log('NO SPELLS ON ANY LEVEL');
}
if (withoutSpell.length > 0) console.log(`no spell in half an hour on level ${withoutSpell.join(', ')}`);
if (withoutResearch.length > 0) console.log(`no research in half an hour on level ${withoutResearch.join(', ')}`);
console.log(bad === 0 ? 'all levels ok: every run gave the same hashes twice' : `${bad} problems`);
process.exit(bad === 0 ? 0 : 1);
