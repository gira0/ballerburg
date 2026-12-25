// Plays every mission without a browser and lists the lines of mission, Genie and Magier that the match asks for and those
// that pass the speech gate (P8.4da). Each mission is played twice: once the player fires every loaded weapon at the enemy,
// once he only watches and no building of his team or of the enemies' goals wears down, so that the match lasts. In missions
// with two stages another run starts in the second one. Usage, after
// `npm run assets` and `npm run build` (the missions can be split over several runs):
//   node scripts/mission-speech-check.mjs [part] [parts] [minutes]
// Fails when a mission line comes in the wrong mission, or when a line that only waits for the time does not come.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MISSIONS, stageCount } from '../dist/src/campaign/missions.js';
import { planLevel } from '../dist/src/campaign/setup.js';
import { entryFiles } from '../dist/src/campaign/userRecords.js';
import { parseCastleDoc } from '../dist/src/castles.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { fullDurability } from '../dist/src/damage.js';
import { HUMAN, aimAt, fireWeapon, isOver, newLevelGame, tickGame, weaponsOf } from '../dist/src/play.js';
import { readShotTables } from '../dist/src/shotPhysics.js';
import { applyLevel } from '../dist/src/sim/economy.js';
import { SpeechGate, readSpeechTables } from '../dist/src/speech.js';
import { MatchSpeech } from '../dist/src/speechMatch.js';

const [part, parts, minutes] = [0, 1, 26].map((byDefault, i) => Number(process.argv[2 + i] ?? byDefault));
const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const exe = read(`${root}extracted/exe/Ballerburg.exe`);
const shots = readShotTables(exe);
const tables = readSpeechTables(exe);
const files = entryFiles(json(`${cpr}manifest.json`));
const source = { files, read: async (path) => read(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)) };
/** Lines whose only condition is the time: clip and second. */
const TIMED = {
  '1/1': ['K1012', 1500], '1/3': ['K1032', 900], '1/4': ['K1042', 900], '1/5': ['K1051', 4], '1/6': ['K1061', 600],
  '2/3': ['K2031', 600], '3/5': ['K3051', 600], '3/6': ['K3062', 720], '4/3': ['K4031', 4], '4/6': ['K4061', 1080], '4/7': ['K4071', 4],
};

function play(plan, stage, watch) {
  const seed = 1;
  const name = `Level\\Level${String(plan.map).padStart(2, '0')}`;
  const terrain = loadCollisionTables(read(cpr + files.get(`${name}.pln`)), read(cpr + files.get(`${name}.hmm`)));
  const g = newLevelGame(terrain, shots, seed, plan);
  const { sim } = g.match;
  if (stage > 0) {
    sim.stage = stage;
    applyLevel(sim);
  }
  let state = seed;
  const random = () => { state = (Math.imul(state, 0x343fd) + 0x269ec3) | 0; return (state >>> 16) & 0x7fff; };
  const speech = new MatchSpeech(HUMAN, () => random() % 100);
  const gate = new SpeechGate(tables, random);
  const asked = new Set(), heard = new Set();
  const say = (line) => {
    asked.add(line.name);
    if (gate.request(line, sim.clock, 5) !== null) heard.add(line.name);
  };
  speech.start(sim).forEach(say);
  g.onEvent = (e) => speech.event(e, sim);
  g.onTick = () => {
    speech.tick(sim).forEach(say);
  };
  const aims = new Map();
  while (!isOver(g) && sim.clock < minutes * 60 * 16) {
    if (watch) {
      for (const { cells } of sim.castles) for (const c of cells) if (c && c.type > 0x11) c.durability = Math.max(c.durability, fullDurability(c.type) - 40);
    } else if (sim.clock % 16 === 0) {
      for (const { slot, type, refusal } of weaponsOf(g)) {
        if (refusal !== undefined) continue;
        const key = `${slot} ${type}`;
        if (!aims.has(key)) aims.set(key, aimAt(g, slot, g.anchors.cpu));
        fireWeapon(g, slot, aims.get(key));
      }
    }
    tickGame(g);
  }
  return { asked, heard, seconds: sim.clock >> 4 };
}

const problems = [];
for (const mission of MISSIONS.filter((_, i) => i % parts === part)) {
  const key = `${mission.chapter}/${mission.level}`;
  const plan = await planLevel({ kind: 'mission', mission }, source, 1);
  const asked = new Set(), heard = new Set();
  let longest = 0;
  for (const [stage, watch] of [[0, false], [0, true], ...(stageCount(mission) > 1 ? [[1, true]] : [])]) {
    const r = play(plan, stage, watch);
    r.asked.forEach((n) => asked.add(n));
    r.heard.forEach((n) => heard.add(n));
    longest = Math.max(longest, r.seconds);
  }
  const special = (set) => [...set].filter((n) => /^[KUM]|^D501|^B101|^C10[37]/.test(n)).sort();
  for (const n of asked) {
    const foreign = /^K/.test(n) && !n.startsWith(`K${mission.chapter}0${mission.level}`) && !(key === '1/8' && n === 'K1072');
    if (foreign) problems.push(`${key}: ${n} belongs to another mission`);
  }
  const briefing = `K${mission.chapter}0${mission.level}0`;
  if (!heard.has(briefing)) problems.push(`${key}: ${briefing}, the line of the mission's start, was not heard`);
  const timed = TIMED[key];
  if (timed && longest >= timed[1] && !heard.has(timed[0])) problems.push(`${key}: ${timed[0]} was not heard`);
  console.log(`${key} longest ${longest} s, asked ${special(asked).join(' ') || '-'} | heard ${special(heard).join(' ') || '-'}`);
}
console.log(problems.length === 0 ? 'ok' : problems.join('\n'));
process.exit(problems.length === 0 ? 0 : 1);
