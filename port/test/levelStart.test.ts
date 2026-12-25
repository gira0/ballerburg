import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { msvcRand, thinPlateau, allowance, type Mode } from '../src/campaign/freePlay.js';
import type { LevelRecord } from '../src/campaign/levelRecord.js';
import type { OwnRules } from '../src/campaign/ownRules.js';
import { FREE_MAPS, ownChoice, planLevel, type Choice, type LevelSource } from '../src/campaign/setup.js';
import { entryFiles } from '../src/campaign/userRecords.js';
import { parseCastleDoc } from '../src/castles.js';
import { loadCollisionTables, type CollisionTables } from '../src/collision.js';
import { newLevelGame, type Game } from '../src/play.js';
import { readShotTables } from '../src/shotPhysics.js';
import { STATE } from '../src/sim/queue.js';
import type { OrderRecord, SimCastle } from '../src/sim/state.js';
import { digest } from './castleScene.js';

// The state of every mission, tutorial, free mode and set of own rules after tick 0's placement: the original start code in an
// emulator on the user's own files (tools_src/level_start_vectors.py) against the port. The golden file has digests only.
// LEVEL_START="mission 1.1" prints the port's state of one case; the tool prints the original's with --state.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const cpr = `${root}extracted_out/port/cpr/`;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = [`${cpr}manifest.json`, `${cpr}castles.json`, exe].every(existsSync) ? false : 'no converted game files';
interface Start {
  name: string; chapter: number; level: number; seed: number;
  mode?: Mode; enemies?: number; cpuLevel?: number; map?: number; queen?: number; own?: OwnRules;
  want: Record<string, unknown>;
}
interface List {
  mode: Mode; enemies: number; cpu: number; queen: number; seed: number; words: number[]; left: number[]; random: number;
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/level_starts.json`, 'utf8')) as { starts: Start[]; lists: List[] };
const POWER = 99; // range table entry of every weapon in the emulator

const bytes = (path: string): Uint8Array => new Uint8Array(readFileSync(path));
const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
const source: LevelSource | undefined = skip ? undefined : {
  files: entryFiles(json(`${cpr}manifest.json`)), read: async (path) => bytes(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)),
};
const shots = skip ? undefined : readShotTables(bytes(exe));
const terrains = new Map<number, CollisionTables>();
function terrainOf(map: number): CollisionTables {
  const read = (ending: string): Uint8Array => bytes(cpr + source!.files.get(`Level\\Level${String(map).padStart(2, '0')}.${ending}`)!);
  if (!terrains.has(map)) terrains.set(map, loadCollisionTables(read('pln'), read('hmm')));
  return terrains.get(map)!;
}

const choiceOf = (s: Start): Choice => {
  const map = s.map === undefined ? undefined : FREE_MAPS[s.map]!; // the menu sends a place in its list
  if (s.own) return ownChoice(s.own, map);
  if (s.chapter === 6) return { kind: 'tutorial', tutorial: s.level };
  if (s.chapter < 5) return { kind: 'mission', mission: { chapter: s.chapter, level: s.level } };
  const { mode, enemies, cpuLevel, queen } = s;
  return { kind: 'free', mode: mode!, enemies: enemies!, cpuLevel: cpuLevel!, ...(map !== undefined && { map }), ...(queen !== undefined && { queen }) };
};

/** The record as tools_src/level_start_vectors.py `fields` lists it. */
const recordOf = (r: LevelRecord): unknown => ({
  map: r.map, human: r.human, cpuLevel: r.cpuLevel, plateau: r.plateau, team: r.team, keepPalaces: r.keepPalaces, need: r.need, keep: r.keep,
  owed: r.owed, loseMinutes: r.loseMinutes, winGold: r.winGold, winPeople: r.winPeople, winMinutes: r.winMinutes, gravity: r.gravity,
  buildingLimit: r.buildingLimit, farmPeople: r.farmPeople, research: r.research, queen: r.queen, crest: r.crest, attack: r.attack,
  enemies: r.enemies, peaceAtNight: r.peaceAtNight, nightWork: r.nightWork, maxFarms: r.maxFarms, wallMinutes: r.wallMinutes,
  buildMinutes: r.buildMinutes, repairMinutes: r.repairMinutes, wind: [r.wind.angle, r.wind.strength, r.wind.change], dayTime: r.dayTime,
  attackStart: r.attackStart, truceMinutes: r.truceMinutes, chooseMinutes: r.chooseMinutes, startGold: r.startGold,
  startPeople: r.startPeople, incomeFactor: r.incomeFactor, buildAllowed: r.buildAllowed, weaponsAllowed: r.weaponsAllowed,
  spellsAllowed: r.spellsAllowed, researchAllowed: r.researchAllowed,
});

/** Without what the record of a free match says about sides that do not play: nothing reads it. */
function playing(r: LevelRecord): LevelRecord {
  const only = (values: readonly number[]): number[] => values.map((v, i) => (r.plateau[i] === 0xff ? 0 : v));
  return {
    ...r, cpuLevel: only(r.cpuLevel), team: only(r.team), need: only(r.need), keep: only(r.keep), research: only(r.research),
    queen: only(r.queen), crest: only(r.crest), attack: only(r.attack), enemies: only(r.enemies), attackStart: only(r.attackStart),
    startGold: only(r.startGold), startPeople: only(r.startPeople), incomeFactor: only(r.incomeFactor),
    buildAllowed: only(r.buildAllowed), weaponsAllowed: only(r.weaponsAllowed), spellsAllowed: only(r.spellsAllowed),
    researchAllowed: only(r.researchAllowed),
  };
}

function castleState(g: Game, c: SimCastle): Record<string, unknown> {
  const { sim } = g.match;
  const [a, b, d] = c.autoRepair.priority;
  return {
    place: [c.start.col, c.start.row, c.start.type],
    cells: c.cellOrder.map((i) => {
      const cell = c.cells[i]!;
      return [i, cell.type, cell.b, cell.c, cell.flags, cell.durability];
    }),
    weapons: c.weaponOrder.map((i) => {
      const w = c.weapons[i]!;
      return [i, w.type, w.b, w.c, w.state, w.countdown, w.heading, w.elevation, w.power];
    }),
    counters: [...c.finished, ...c.building, c.liveBuildings, c.liveWeapons, 0, 0],
    money: [c.wealth.gold, c.wealth.unassigned, c.wealth.account, c.wealth.people, c.wealth.peopleRoom, c.growth, c.tax],
    side: [c.level, sim.magic.players[sim.castles.indexOf(c)]!.queen, c.research, c.weaponCap, c.team],
    kind: c.kind,
    repair: [a, b, d, c.autoRepair.threshold, c.autoRepair.keep],
  };
}

async function stateOf(s: Start): Promise<{ records: unknown[]; castles: Record<string, unknown>[]; wind: number[]; waiting: unknown[]; match: unknown }> {
  const plan = await planLevel(choiceOf(s), source!, s.seed);
  const g = newLevelGame(terrainOf(plan.map), { ...shots! }, s.seed, plan);
  const { sim } = g.match;
  // The emulator has one range for all weapons.
  for (const c of sim.castles) for (const w of c.weapons) if (w && w.power === sim.ranges.get(w.type)?.power) w.power = POWER;
  return {
    records: plan.rules.goals.records.map((r) => (s.chapter === 8 ? playing(r) : r)).map(recordOf),
    castles: [...sim.castles].sort((a, b) => a.side - b.side).map((c) => castleState(g, c)),
    waiting: (sim.actions as OrderRecord[]).map((a) => [a.state === STATE.upgrade ? 2 : a.state, a.start, sim.castles[a.owner]!.side]),
    wind: sim.inputs.wind!.flatMap(([x, z]) => [x, z]),
    // The match's counters at tick 0 (P2.13a), as the vectors list them.
    match: { sharedLoss: sim.sharedLossPlayer ?? -1, rain: sim.magic.weather.rain, fog: sim.magic.weather.fogCount },
  };
}

const asked = process.env['LEVEL_START'];
if (asked !== undefined) {
  console.log(`STATE ${JSON.stringify(await stateOf(golden.starts.find((s) => s.name === asked)!))}`);
}

for (const s of golden.starts) {
  test(`${s.name} starts as in the original`, { skip }, async () => {
    const { records, castles, wind, waiting, match } = await stateOf(s);
    // An upgrade that waits for tick 1: kind of the order, tick and side.
    const sides = new Set((records[0] as { plateau: number[] }).plateau.flatMap((p, side) => (p === 0xff ? [] : [side])));
    const due = (s.want['waiting'] as number[][]).map((w) => w.slice(0, 3)).filter((w) => sides.has(w[2]!));
    const got: Record<string, unknown> = { records: digest(records), wind: digest(wind), waiting: due, match: digest(match) };
    assert.deepEqual([...waiting].sort(), due.sort());
    for (const part of Object.keys(castles[0]!)) got[part] = digest(castles.map((c) => c[part]));
    // The page of own rules does not send a character, so the port draws one.
    if (s.own) got['kind'] = s.want['kind'];
    assert.deepEqual(got, { ...s.want, waiting: due });
  });
}

test('the start castle is thinned out as in the original', () => {
  for (const [n, l] of golden.lists.entries()) {
    const rand = msvcRand(l.seed);
    const left = thinPlateau(l.words, l.mode, allowance(l.mode, l.enemies, l.cpu > 0), rand, l.queen);
    assert.deepEqual(left, l.left, `list ${n}`);
    assert.equal(rand(), msvcRand(l.random)(), `list ${n}: random numbers`);
  }
});
