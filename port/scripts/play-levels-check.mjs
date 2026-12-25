// A scripted player plays all 32 missions and the four free-play modes to their end (P8.5j), each twice with the same seed:
// both runs must give the same state hash after every 256 ticks. Prints one line per match: result, time, shots, what is left.
// Fails when a match throws, has no end at its time limit, when two runs differ, or when a match is lost that is not listed
// under OPEN (notes/P8.5j-scripted-player.md).
// Usage, after `npm run assets` and `npm run build` (no list means everything; the work can be split over several runs):
//   node scripts/play-levels-check.mjs [--seed 1] [--part 0/4] [--once] [--log] [--gift 0] [--style '{"opening":2}'] [1_3 2_7 mode0 ...]
// --style plays with that way instead of the listed one, for looking for a new one.
// --gift gives the player that much gold every ten seconds. It shows that the level can come to its end, not that it is fair.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MISSIONS, stageCount } from '../dist/src/campaign/missions.js';
import { planLevel } from '../dist/src/campaign/setup.js';
import { entryFiles } from '../dist/src/campaign/userRecords.js';
import { parseCastleDoc } from '../dist/src/castles.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { HUMAN, castleOf, isOver, newLevelGame, status, tickGame } from '../dist/src/play.js';
import { readShotTables } from '../dist/src/shotPhysics.js';
import { levelNow } from '../dist/src/sim/economy.js';
import { hashSim } from '../dist/src/sim/hash.js';
import { ScriptedPlayer } from '../dist/test/scriptedPlayer.js';

const args = process.argv.slice(2);
const option = (name, byDefault) => {
  const i = args.indexOf(name);
  return i < 0 ? byDefault : args.splice(i, 2)[1];
};
const seed = Number(option('--seed', '1'));
const [part, parts] = option('--part', '0/1').split('/').map(Number);
const gift = Number(option('--gift', '0'));
const tried = option('--style', undefined);
const once = args.includes('--once');
const GIFT_TICKS = 160;
const verbose = args.includes('--log');
const only = args.filter((a) => !a.startsWith('--'));
const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const shots = readShotTables(read(`${root}extracted/exe/Ballerburg.exe`));
const files = entryFiles(json(`${cpr}manifest.json`));
const source = { files, read: async (path) => read(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)) };

/** The way to play (scriptedPlayer.ts Style) in missions that the usual way loses, found by trying out many. */
const WAYS = {
  'mode0': { opening: 4, farms: 7, hold: 0, thrift: [0.3, 0.5], farm: 30, weapon: 8, mason: 8, goal: 1, hurry: 0, swap: 0, palace: 0.1, keep: 5, reserve: 150, magic: 'blitz', research: false, zeppelins: 2, siege: false },
  '2_1': { opening: 2, farms: 5, hold: 2, thrift: [0.3, 0.2], farm: 4, weapon: 20, mason: 8, goal: 8, hurry: 0, swap: 0, palace: 0.1, keep: 99, reserve: 0, magic: 'shields', research: false, zeppelins: 2, siege: true },
  '2_4': { opening: 2, farms: 5, hold: 0, thrift: [3, 2], farm: 4, weapon: 8, mason: 3, goal: 8, hurry: 0, swap: 1.3, palace: 0.5, keep: 5, reserve: 0, magic: 'shields', research: true, zeppelins: 2, siege: true },
  '2_5': { opening: 0, farms: 9, hold: 0, thrift: [3, 2], farm: 8, weapon: 3, mason: 8, goal: 1, hurry: 0, swap: 0, palace: 0.25, keep: 99, reserve: 150, magic: 'none', research: false, zeppelins: 1, siege: true },
  '2_6': { opening: 0, hold: 0, thrift: [6, 0.5], farm: 2, weapon: 0, mason: 1, goal: 1, palace: 0.25, reserve: 700, magic: 'none' },
  '3_2': { opening: 3, thrift: [6, 2], farm: 8, weapon: 8, mason: 1, palace: 0.25, keep: 99, reserve: 700, magic: 'attack', research: false, farms: 7, swap: 1.3 },
  '3_3': { opening: 3, farms: 6, hold: 0, thrift: [3, 0.5], farm: 4, weapon: 0, mason: 8, goal: 3, hurry: 2, swap: 0, palace: 0.5, keep: 5, reserve: 700, magic: 'none', research: false, zeppelins: 0, siege: false },
  '3_5': { opening: 4, farms: 7, hold: 0, thrift: [6, 0.5], farm: 8, weapon: 0, goal: 8, palace: 0.25, mason: 8, hurry: 0, swap: 0, keep: 99, reserve: 400, magic: 'shields', research: false, zeppelins: 0, siege: false },
  '3_6': { palace: 0.25, zeppelins: 2 },
  '3_7': { opening: 6, farms: 7, hold: 3, thrift: [1.5, 0.2], farm: 16, weapon: 3, goal: 1, hurry: 2, swap: 0, palace: 0.5, keep: 20, magic: 'attack', zeppelins: 1, mason: 3, reserve: 0, research: true, siege: true },
  '3_8': { opening: 4, farms: 9, hold: 2, thrift: [3, 0.5], weapon: 20, reserve: 150, magic: 'none' },
  '4_3': { opening: 6, farms: 7, hold: 0, thrift: [3, 2], farm: 2, weapon: 20, mason: 1, goal: 1, palace: 0.1, keep: 99, reserve: 400, research: false, siege: true, magic: 'none' },
  '4_4': { mason: 1 },
  '4_5': { opening: 2, thrift: [0.3, 2], mason: 8, goal: 8, reserve: 150, magic: 'blitz', research: false },
  '4_6': { opening: 0, farms: 9, hold: 0, thrift: [6, 2], farm: 30, weapon: 20, mason: 8, palace: 0.1, reserve: 150, magic: 'shields', zeppelins: 0, siege: true, goal: 3, swap: 0, keep: 20, research: true },
  '4_7': { opening: 6, farms: 6, hold: 2, thrift: [0.3, 0.2], weapon: 0, mason: 1, goal: 20, palace: 0.1, keep: 99, reserve: 400, magic: 'blitz', research: false, siege: true },
  '4_2': { farms: 6, hold: 2, thrift: [3, 0.5], farm: 16, weapon: 20, mason: 8, goal: 1, hurry: 2, palace: 0.25, reserve: 150, magic: 'blitz', zeppelins: 2, siege: true },
  // Won only with `--gift 600`; it holds out for 41 minutes against computers without spells, for 6 with them.
  '4_8': { opening: 0, farms: 9, hold: 0, thrift: [3, 2], farm: 30, weapon: 20, mason: 8, keep: 20, magic: 'blitz', research: false, zeppelins: 2, siege: true },
};
/** Missions that this player does not win, and why. */
const OPEN = {
  // Won before the start states were those of the original (P8.3x); no new plan found yet (P8.3xa).
  '4_2': 'no plan found against the true start castles',
  // Won until the computers built past the farm limit as in the original (P8.3sa).
  '4_6': 'no plan found against the computers of the original',
  '4_7': 'no plan found against the true start castles',
  '4_8': 'not settled, see notes/P8.5jb-mission-4-8.md',
};

const matches = [
  ...MISSIONS.map((mission) => ({ name: `${mission.chapter}_${mission.level}`, stages: stageCount(mission), choice: { kind: 'mission', mission } })),
  ...[0, 1, 2, 3].map((mode) => ({ name: `mode${mode}`, stages: 1, choice: { kind: 'free', mode, enemies: 1, cpuLevel: 5 } })),
];

function play(plan, style) {
  const name = `Level\\Level${String(plan.map).padStart(2, '0')}`;
  const terrain = loadCollisionTables(read(cpr + files.get(`${name}.pln`)), read(cpr + files.get(`${name}.hmm`)));
  const g = newLevelGame(terrain, shots, seed, plan);
  const { sim } = g.match;
  const player = new ScriptedPlayer(g, style);
  const hashes = [];
  g.onEvent = (e) => player.event(e);
  while (!isOver(g) && sim.clock <= (levelNow(sim).loseMinutes * 60 + 4) * 16) {
    player.tick();
    if (gift > 0 && sim.clock % GIFT_TICKS === 0) castleOf(g, HUMAN).wealth.gold += gift;
    tickGame(g);
    if (sim.clock % 256 === 0 || isOver(g)) hashes.push(hashSim(sim));
    if (verbose) {
      for (const line of g.lines.splice(0)) if (!/missed|hit/.test(line)) console.log(`  ${sim.clock >> 4} s: ${line}`);
      if (sim.clock % 960 === 0) {
        console.log(`  ${sim.clock >> 4} s gold ${sim.castles.map((c) => c.wealth.gold).join('/')} people ${sim.castles.map((c) => c.wealth.people).join('/')} `
          + `palace ${status(g).palaceHp.join('/')} cells ${status(g).cellsAlive.join('/')} weapons ${status(g).weapons.join('/')} `
          + `farms ${sim.castles.map((c) => c.cells.filter((x) => x?.type === 0x12).length).join('/')} shots ${status(g).fired.join('/')} damage ${player.damage}`);
      }
    }
  }
  return { over: sim.over, won: sim.over && !castleOf(g, HUMAN).lost, stage: sim.stage, clock: sim.clock, end: status(g), player, hashes };
}

let bad = 0;
for (const { name, stages, choice } of matches.filter((m) => only.length === 0 || only.includes(m.name)).filter((_, i) => i % parts === part)) {
  const plan = await planLevel(choice, source, seed);
  const way = tried === undefined ? WAYS[name] : JSON.parse(tried);
  const r = play(plan, way);
  const problems = [
    !r.over && 'NO END',
    !once && r.won && gift === 0 && name in OPEN && 'NO LONGER OPEN',
    r.over && !r.won && (OPEN[name] ?? 'LOST'),
    !once && play(plan, way).hashes.join() !== r.hashes.join() && 'RUNS DIFFER',
  ].filter(Boolean);
  bad += problems.filter((p) => p === p.toUpperCase()).length;
  console.log(`${name} ${r.won ? 'won' : r.over ? 'lost' : 'still running'} stage ${r.stage + 1}/${stages} ${r.clock} ticks (${(r.clock / 960).toFixed(1)} min), `
    + `${r.player.shots} shots, damage ${r.player.damage}, palaces ${r.end.palaceHp.join('/')}, hash ${r.hashes.at(-1).toString(16).padStart(8, '0')} ${problems.join(', ')}`.trimEnd());
}
console.log(bad === 0 ? 'ok' : `${bad} problems`);
process.exit(bad === 0 ? 0 : 1);
