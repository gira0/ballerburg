// A scripted player plays all 32 missions and the four free-play modes to their end (P8.5j), each twice with the same seed:
// both runs must give the same state hash after every 256 ticks. Prints one line per match: result, time, shots, what is left.
// Fails when a match throws, has no end at its time limit, when two runs differ, or when a mission is not won.
// Usage, after `npm run assets` and `npm run build` (no list means everything; the work can be split over several runs):
//   node scripts/play-levels-check.mjs [--seed 1] [--part 0/4] [--once] [1_3 2_7 mode0 ...]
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
const once = args.includes('--once');
const verbose = args.includes('--log');
const only = args.filter((a) => !a.startsWith('--'));
const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const shots = readShotTables(read(`${root}extracted/exe/Ballerburg.exe`));
const files = entryFiles(json(`${cpr}manifest.json`));
const source = { files, read: async (path) => read(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)) };

const matches = [
  ...MISSIONS.map((mission) => ({ name: `${mission.chapter}_${mission.level}`, stages: stageCount(mission), choice: { kind: 'mission', mission } })),
  ...[0, 1, 2, 3].map((mode) => ({ name: `mode${mode}`, stages: 1, choice: { kind: 'free', mode, enemies: 1, cpuLevel: 5 } })),
];

function play(plan) {
  const name = `Level\\Level${String(plan.map).padStart(2, '0')}`;
  const terrain = loadCollisionTables(read(cpr + files.get(`${name}.pln`)), read(cpr + files.get(`${name}.hmm`)));
  const g = newLevelGame(terrain, shots, seed, plan);
  const { sim } = g.match;
  const player = new ScriptedPlayer(g);
  const hashes = [];
  g.onEvent = (e) => player.event(e);
  while (!isOver(g) && sim.clock <= (levelNow(sim).loseMinutes * 60 + 4) * 16) {
    player.tick();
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
  const r = play(plan);
  const problems = [
    !r.over && 'NO END',
    r.over && !r.won && (choice.kind === 'mission' ? 'LOST' : 'lost'),
    !once && play(plan).hashes.join() !== r.hashes.join() && 'RUNS DIFFER',
  ].filter(Boolean);
  bad += problems.filter((p) => p === p.toUpperCase()).length;
  console.log(`${name} ${r.won ? 'won' : r.over ? 'lost' : 'running'} stage ${r.stage + 1}/${stages} ${r.clock} ticks (${(r.clock / 960).toFixed(1)} min), `
    + `${r.player.shots} shots, damage ${r.player.damage}, palaces ${r.end.palaceHp.join('/')}, hash ${r.hashes.at(-1).toString(16).padStart(8, '0')} ${problems.join(', ')}`.trimEnd());
}
console.log(bad === 0 ? 'ok' : `${bad} problems`);
process.exit(bad === 0 ? 0 : 1);
