// Starts every campaign mission and every free-play mode without a page, with the user's own files (`npm run assets`),
// and plays each to a win through all its stages (P8.5fa). Skipped without the files.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { allowance } from '../src/campaign/freePlay.js';
import { MISSIONS, stageCount } from '../src/campaign/missions.js';
import { FREE_MAPS, planLevel, type Choice, type LevelPlan, type LevelSource } from '../src/campaign/setup.js';
import { entryFiles } from '../src/campaign/userRecords.js';
import { parseCastleDoc } from '../src/castles.js';
import { loadCollisionTables, type CollisionTables } from '../src/collision.js';
import { HUMAN, isOver, newLevelGame, status, tickGame, type Game } from '../src/play.js';
import { COUNTER_GROUP } from '../src/removal.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { START_TAX, allowed, levelNow } from '../src/sim/economy.js';
import { hashSim } from '../src/sim/hash.js';
import { windTable } from '../src/sim/wind.js';
import { TYPE_FARM, TYPE_PALACE, count } from '../src/sim/state.js';

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const cpr = `${root}extracted_out/port/cpr/`;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const there = [`${cpr}manifest.json`, `${cpr}castles.json`, exe].every(existsSync);
const skip = there ? false : 'no converted game files';
const bytes = (path: string): Uint8Array => new Uint8Array(readFileSync(path));
const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

let source: LevelSource;
let shots: ShotTables;
const terrains = new Map<number, CollisionTables>();
if (there) {
  shots = readShotTables(bytes(exe));
  source = {
    files: entryFiles(json(`${cpr}manifest.json`)), read: async (path) => bytes(cpr + path),
    castles: parseCastleDoc(json(`${cpr}castles.json`)),
  };
}

function terrainOf(map: number): CollisionTables {
  const name = `Level\\Level${String(map).padStart(2, '0')}`;
  if (!terrains.has(map)) {
    const read = (ending: string): Uint8Array => bytes(cpr + source.files.get(`${name}.${ending}`)!);
    terrains.set(map, loadCollisionTables(read('pln'), read('hmm')));
  }
  return terrains.get(map)!;
}
const start = (plan: LevelPlan): Game => newLevelGame(terrainOf(plan.map), shots, 7, plan);

/** What every started level must have, and the same hash from a second run. */
function check(plan: LevelPlan): Game {
  const g = start(plan);
  const { castles } = g.match.sim;
  const rec = plan.rules.goals.records[0]!;
  assert.equal(castles.length, rec.present.filter(Boolean).length);
  assert.ok(castles.length >= 2 && castles.length <= 4);
  assert.equal(new Set(castles.map((c) => c.side)).size, castles.length);
  castles.forEach((c, i) => {
    assert.equal(c.level > 0, i !== HUMAN && rec.cpuLevel[c.side]! > 0);
    assert.equal(c.team, rec.team[c.side]);
    assert.equal(count(c, TYPE_PALACE), 1, `castle ${i} has a palace`);
    assert.equal(c.tax, START_TAX);
    assert.equal(c.wealth.gold + c.wealth.unassigned, plan.rules.action ? 0 : rec.startGold[c.side]);
    assert.equal(c.wealth.people, rec.startPeople[c.side]! + rec.farmPeople * count(c, TYPE_FARM));
  });
  castles.forEach(({ side }, i) => {
    assert.equal(g.match.sim.magic.allowed[i], rec.spellsAllowed[side]! | 4);
    assert.equal(g.match.sim.magic.delay[i], 10 * rec.attackStart[side]!);
  });
  assert.equal(g.match.sim.truce, rec.truceMinutes);
  assert.deepEqual(g.match.sim.inputs.wind, windTable(7, rec.wind));
  assert.ok(castles.some((c) => c.team !== castles[HUMAN]!.team), 'there is an enemy');
  tickGame(g, 700);
  assert.equal(isOver(g), false, 'nobody wins at the start');
  const again = start(plan);
  tickGame(again, 700);
  assert.equal(hashSim(again.match.sim), hashSim(g.match.sim));
  return g;
}

/** Puts the running stage's goals into effect: the enemies lose what they may lose, the player gets what the record asks. */
function fulfil(g: Game): void {
  const { sim } = g.match;
  const rec = levelNow(sim)!;
  const own = sim.castles[HUMAN]!;
  sim.actions.length = 0;
  // Goals are judged on every 32nd tick; the time asked must have passed, but not the time limit.
  sim.clock = Math.max(sim.clock + (-sim.clock & 31), rec.winMinutes * 60 * 16);
  for (const c of sim.castles) {
    if (c.team === own.team) continue;
    // Some missions forbid to destroy the enemy's palace.
    const palaces = rec.keepPalaces & (1 << c.side) ? count(c, TYPE_PALACE) : 0;
    c.finished.fill(0);
    c.finished[COUNTER_GROUP[TYPE_PALACE]!] = palaces;
  }
  for (let bit = 0; bit < 12; bit++) if (rec.need[rec.human]! & (1 << bit)) own.finished[COUNTER_GROUP[0x12 + bit]!]! += 1;
  own.wealth.people = Math.max(own.wealth.people, rec.winPeople);
  own.wealth.gold = Math.max(own.wealth.gold, rec.winGold);
  own.research |= 0x400;
  sim.owed = sim.owed.map((row) => row.map(() => 0));
  tickGame(g, 1);
}

for (const mission of MISSIONS) {
  test(`mission ${mission.chapter}.${mission.level} starts, and is won stage by stage`, { skip }, async () => {
    const g = check(await planLevel({ kind: 'mission', mission }, source, 1));
    const before = g.match.sim.clock;
    for (let stage = 0; stage < stageCount(mission); stage++) {
      assert.deepEqual([g.match.sim.stage, isOver(g)], [stage, false]);
      fulfil(g);
    }
    assert.equal(isOver(g), true);
    assert.ok(g.match.sim.clock > before, 'the clock goes on through the stages');
    assert.equal(status(g).result, 'You have won.');
  });
}

for (const [mode, name] of ['Action', 'Schnellspiel', 'Taktik', 'Strategie'].entries()) {
  for (const enemies of [1, 2, 3]) {
    test(`${name} against ${enemies} starts and can be won`, { skip }, async () => {
      const choice = { kind: 'free', mode: mode as 0 | 1 | 2 | 3, enemies, cpuLevel: 5 } as const satisfies Choice;
      const plan = await planLevel(choice, source, 11 * enemies + mode);
      const weapons = (cpu: boolean): number => [...allowance(choice.mode, enemies, cpu)].reduce((n, [id, k]) => n + (id >= 0x22 ? k : 0), 0);
      const g = start(plan);
      const { castles } = g.match.sim;
      assert.equal(castles.length, enemies + 1);
      castles.forEach((c, i) => {
        assert.equal(c.liveWeapons, weapons(i !== HUMAN));
        assert.ok(c.weaponCap >= c.liveWeapons);
        assert.equal(c.team, i === HUMAN ? 0 : 1);
      });
      check(plan);
      if (mode === 0) for (const c of castles.slice(1)) c.liveWeapons = 0;
      else for (const c of castles.slice(1)) c.finished.fill(0);
      tickGame(g, 33);
      assert.equal(status(g).result, 'You have won.');
    });
  }
}

test('one mission has wind: Vulkan 3', { skip }, async () => {
  const windy = [];
  for (const mission of MISSIONS) {
    const { rules } = await planLevel({ kind: 'mission', mission }, source, 1);
    if (rules.goals.records[0]!.wind.strength > 0) windy.push([mission.chapter, mission.level]);
  }
  assert.deepEqual(windy, [[4, 3]]);
});

test('free play takes the chosen landscape and realm, and the 28 landscapes all have four castles', { skip }, async () => {
  assert.deepEqual([...FREE_MAPS].sort((a, b) => a - b), Array.from({ length: 28 }, (_, i) => i));
  for (const map of FREE_MAPS) {
    const plan = await planLevel({ kind: 'free', mode: 1, enemies: 3, cpuLevel: 10, map, queen: 2 }, source, map);
    assert.equal(plan.map, map);
    const g = start(plan);
    assert.equal(g.match.sim.castles.length, 4);
    assert.ok(allowed(g.match.sim, g.match.sim.castles[HUMAN]!, 0x31), 'the weapon of the third queen');
  }
});
