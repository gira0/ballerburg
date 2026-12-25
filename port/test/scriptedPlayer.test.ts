// The scripted player (scriptedPlayer.ts) wins short matches through all their stages, twice with the same states (P8.5j).
// Needs the user's own files (`npm run assets`); scripts/play-levels-check.mjs plays all missions and modes.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { planLevel, type Choice, type LevelSource } from '../src/campaign/setup.js';
import { entryFiles } from '../src/campaign/userRecords.js';
import { parseCastleDoc } from '../src/castles.js';
import { loadCollisionTables } from '../src/collision.js';
import { HUMAN, castleOf, isOver, newLevelGame, tickGame } from '../src/play.js';
import { readShotTables } from '../src/shotPhysics.js';
import { hashSim } from '../src/sim/hash.js';
import { ScriptedPlayer, type Style } from './scriptedPlayer.js';

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const cpr = `${root}extracted_out/port/cpr/`;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = [`${cpr}manifest.json`, `${cpr}castles.json`, exe].every(existsSync) ? false : 'no converted game files';
const bytes = (path: string): Uint8Array => new Uint8Array(readFileSync(path));
const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

const SEED = 1, LONGEST = 10 * 960;
/** A way of play for mission 2.5, which the usual one loses (found by trying out, as WAYS in scripts/play-levels-check.mjs). */
const SAVING: Partial<Style> = {
  opening: 0, farms: 9, hold: 0, thrift: [3, 2], farm: 8, mason: 8, goal: 1, palace: 0.25, keep: 99, reserve: 150, magic: 'none', research: false,
  zeppelins: 1, siege: true,
};
const SHORT: readonly (readonly [name: string, choice: Choice, stages: number, style?: Partial<Style>])[] = [
  ['mission 1.1', { kind: 'mission', mission: { chapter: 1, level: 1 } }, 1],
  ['mission 2.5, two stages', { kind: 'mission', mission: { chapter: 2, level: 5 } }, 2, SAVING],
  ['Schnelles Spiel', { kind: 'free', mode: 1, enemies: 1, cpuLevel: 5 }, 1],
];

for (const [name, choice, stages, style] of SHORT) {
  test(`the scripted player wins ${name}, twice with equal states`, { skip }, async () => {
    const source: LevelSource = {
      files: entryFiles(json(`${cpr}manifest.json`)), read: async (path) => bytes(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)),
    };
    const plan = await planLevel(choice, source, SEED);
    const table = (ending: string): Uint8Array => bytes(cpr + source.files.get(`Level\\Level${String(plan.map).padStart(2, '0')}.${ending}`)!);
    const play = (): number[] => {
      const g = newLevelGame(loadCollisionTables(table('pln'), table('hmm')), readShotTables(bytes(exe)), SEED, plan);
      const { sim } = g.match;
      const player = new ScriptedPlayer(g, style);
      g.onEvent = (e) => player.event(e);
      const hashes: number[] = [];
      while (!isOver(g) && sim.clock < LONGEST) {
        player.tick();
        tickGame(g);
        if (sim.clock % 256 === 0) hashes.push(hashSim(sim));
      }
      assert.ok(isOver(g), 'the match ends');
      assert.equal(castleOf(g, HUMAN).lost, false);
      assert.equal(sim.stage, stages - 1);
      assert.ok(player.shots > 0 && player.damage > 0);
      return [...hashes, hashSim(sim)];
    };
    assert.deepEqual(play(), play());
  });
}
