// The free play with own rules (P8.5fb): what the switches do to each other, the link, the level record, and matches
// with the user's own files.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_PLAYERS, START_WEAPONS, SWITCHES, VALUES, ownQuery, parseOwn, playersProblem, presetRules, stepped, toggled,
  type Amount, type OwnPlayer, type OwnRules, type Switch,
} from '../src/campaign/ownRules.js';
import { choiceQuery, ownChoice, parseChoice, planLevel, type LevelPlan, type LevelSource } from '../src/campaign/setup.js';
import { entryFiles } from '../src/campaign/userRecords.js';
import { parseCastleDoc } from '../src/castles.js';
import { loadCollisionTables } from '../src/collision.js';
import { HUMAN, isOver, newLevelGame, status, tickGame, type Game } from '../src/play.js';
import { readShotTables } from '../src/shotPhysics.js';
import { TYPE_PALACE, count, isComputer } from '../src/sim/state.js';
import { tooLateToBuild, tooLateToRepair } from '../src/sim/workTimes.js';
import { giveOrder } from '../src/sim/orders.js';

const on = (r: OwnRules): Switch[] => SWITCHES.filter((name) => r[name]);
/** Turns the named switches one after the other. */
const turn = (r: OwnRules, ...names: Switch[]): OwnRules => names.reduce(toggled, r);
const readBack = (r: OwnRules): OwnRules | undefined => {
  const { rules, players } = ownQuery(r);
  return parseOwn(rules, players);
};

test('the presets are the ones of the game', () => {
  const [taktik, strategie] = [presetRules(0), presetRules(1)];
  assert.deepEqual([taktik.gold, taktik.farms, taktik.catapults, taktik.cannons], [1500, 6, 0, 1]);
  assert.deepEqual([strategie.gold, strategie.farms, strategie.catapults, strategie.cannons], [500, 3, 1, 0]);
  assert.deepEqual(on(taktik).filter((name) => !strategie[name]), ['treasury', 'smithy']);
  assert.deepEqual(SWITCHES.filter((name) => !taktik[name]), ['genius', 'tower', 'peaceAtNight', 'restAtNight']);
});

test('a switch turns others with it as in the game', () => {
  const r = presetRules(0);
  const bare = turn(r, 'repair', 'magic', 'research', 'build'); // nothing left that needs a building
  assert.deepEqual(on(bare), ['treasury', 'mason', 'smithy', 'day']);
  // Without building, what is allowed needs its building at the start.
  const noBuild = toggled(r, 'build');
  assert.ok(noBuild.mason && noBuild.tower && noBuild.genius);
  assert.equal(toggled(noBuild, 'mason').build, true);
  assert.equal(toggled(noBuild, 'tower').magic, false);
  assert.deepEqual(on(toggled(noBuild, 'genius')), ['treasury', 'mason', 'smithy', 'tower', 'repair', 'magic', 'day']);
  assert.equal(toggled(bare, 'magic').tower, true);
  assert.equal(toggled(bare, 'research').genius, true);
  assert.equal(toggled(turn(bare, 'mason'), 'repair').mason, true);
  // Research and what it is for.
  assert.deepEqual(on(toggled(r, 'research')).filter((n) => ['genius', 'zeppelin', 'queenWeapon', 'superweapon'].includes(n)), []);
  assert.equal(toggled(toggled(r, 'research'), 'zeppelin').research, true);
  assert.equal(toggled(r, 'queenWeapon').superweapon, false);
  assert.equal(toggled(toggled(r, 'queenWeapon'), 'superweapon').queenWeapon, true);
  // The game asks for the repairs here (0x46d130).
  assert.equal(turn(r, 'zeppelin', 'zeppelin').genius, false);
  assert.equal(turn(r, 'repair', 'zeppelin').genius, true);
  // Night.
  assert.equal(toggled(turn(r, 'peaceAtNight'), 'restAtNight').peaceAtNight, false);
  assert.equal(toggled(turn(r, 'restAtNight'), 'day').restAtNight, false);
  assert.equal(turn(r, 'day', 'peaceAtNight').day, true);
  // Gold and Schatzkammer.
  assert.equal(toggled({ ...r, gold: 9000 }, 'treasury').gold, 2000);
  assert.equal(stepped({ ...toggled(r, 'treasury'), gold: 2000 }, 'gold', 1).treasury, true);
});

test('the steps end where the game ends them', () => {
  for (const name of Object.keys(VALUES) as Amount[]) {
    let r: OwnRules = { ...presetRules(0), catapults: 0, cannons: 0 };
    for (let i = 0; i < 50; i++) r = stepped(r, name, 1);
    assert.equal(r[name], VALUES[name].at(-1));
    for (let i = 0; i < 50; i++) r = stepped(r, name, -1);
    assert.equal(r[name], VALUES[name][0]);
  }
  let r = presetRules(0);
  for (let i = 0; i < 9; i++) r = stepped(stepped(r, 'cannons', 1), 'catapults', 1);
  assert.equal(r.cannons + r.catapults, START_WEAPONS);
});

test('whatever is clicked survives the link', () => {
  // All settings that can be reached from both presets by switches.
  const seen = new Map<string, OwnRules>();
  const open = [presetRules(0), presetRules(1)];
  for (let r = open.pop(); r; r = open.pop()) {
    const key = ownQuery(r).rules;
    if (seen.has(key)) continue;
    seen.set(key, r);
    assert.deepEqual(readBack(r), r, key);
    for (const name of SWITCHES) open.push(toggled(r, name));
  }
  assert.ok(seen.size > 500, String(seen.size));
  const players: OwnPlayer[] = [{ level: 0, queen: 2, team: 3, money: 6 }, { level: 10, team: 3, money: 3 }, { level: 1, queen: 0, team: 0, money: 2 }];
  const choice = ownChoice({ ...presetRules(1, players), gold: 20000, treasury: true, suddenDeath: 5, windStrength: 8, windChange: 5 }, 27);
  assert.deepEqual(parseChoice(`?${choiceQuery(choice)}`), choice);
});

test('broken or impossible links choose nothing', () => {
  const { rules, players } = ownQuery(presetRules(0));
  assert.ok(parseOwn(rules, players));
  for (const bad of ['', '0', `${rules}-0`, `2${rules.slice(1)}`, rules.replace(/\d+$/, '99'), rules.replace(/^0-\d+/, '0-99999'), rules.replace(/^0-\d+/, '0-x')]) {
    assert.equal(parseOwn(bad, players), undefined, bad);
  }
  for (const bad of ['', '0-0-0-2', '0-0-0-2.0-0-1-2', '0-0-0-2.5-0-0-2', '5-0-0-2.5-0-1-2', '0-0-0-2.11-0-1-2', '0-0-0-2.5-5-1-2', '0-0-0-2.5-0-4-2', '0-0-0-2.5-0-1-7',
    '0-0-0-2.5-0-1', '0-0-0-2.5-0-1-2-0', Array(5).fill('0-0-0-2').join('.')]) assert.equal(parseOwn(rules, bad), undefined, bad);
  // Settings the page never makes.
  const bent: Partial<OwnRules>[] = [{ catapults: 5, cannons: 5 }, { treasury: false, gold: 2500 }, { research: false }, { queenWeapon: false },
    { tower: true, magic: false }, { day: false, peaceAtNight: true }, { peaceAtNight: true, restAtNight: true }, { build: false }];
  for (const change of bent) assert.equal(readBack({ ...presetRules(0), ...change }), undefined, JSON.stringify(change));
  assert.equal(parseChoice(`?rules=${rules}`), undefined);
});

test('a match needs an opponent and two teams', () => {
  assert.equal(playersProblem(DEFAULT_PLAYERS), undefined);
  assert.match(playersProblem(DEFAULT_PLAYERS.slice(0, 1))!, /computer castles/);
  assert.match(playersProblem(DEFAULT_PLAYERS.map((p) => ({ ...p, team: 2 })))!, /one team/);
});

// ---- matches with the user's files ----

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const cpr = `${root}extracted_out/port/cpr/`;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = [`${cpr}manifest.json`, `${cpr}castles.json`, exe].every(existsSync) ? false : 'no converted game files';
const bytes = (path: string): Uint8Array => new Uint8Array(readFileSync(path));
const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

async function plan(r: OwnRules, seed = 1, map = 0): Promise<LevelPlan> {
  const source: LevelSource = {
    files: entryFiles(json(`${cpr}manifest.json`)), read: async (path) => bytes(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)),
  };
  return planLevel(ownChoice(r, map), source, seed);
}
function start(p: LevelPlan): Game {
  const files = entryFiles(json(`${cpr}manifest.json`));
  const read = (ending: string): Uint8Array => bytes(cpr + files.get(`Level\\Level${String(p.map).padStart(2, '0')}.${ending}`)!);
  return newLevelGame(loadCollisionTables(read('pln'), read('hmm')), readShotTables(bytes(exe)), 7, p);
}
const four = (change: Partial<OwnPlayer> = {}): OwnPlayer[] =>
  [0, 3, 6, 9].map((level, i) => ({ level, team: i === 0 ? 0 : 1, money: 2, ...change }));

test('every castle gets what the rules say, on all start castles', { skip }, async () => {
  const full: OwnRules = {
    ...presetRules(0, four()), farms: 12, catapults: 3, cannons: 5, genius: true, tower: true, farmPeople: 10, gold: 20000,
  };
  const wanted = (r: OwnRules): number[] => [r.farms, Number(r.mason), Number(r.smithy), Number(r.treasury), Number(r.genius), Number(r.tower), r.catapults, r.cannons];
  for (const preset of [0, 1] as const) {
    for (const r of [presetRules(preset, four()), { ...full, preset }, { ...full, preset, catapults: 5, cannons: 3 }]) {
      for (let seed = 0; seed < 12; seed++) {
        const { castles } = await plan(r, seed);
        assert.equal(castles.length, 4);
        for (const c of castles) {
          const got = [0x12, 0x14, 0x16, 0x18, 0x1a, 0x1b, 0x22, 0x2e].map((id) => c.pieces!.filter(([type]) => type === id).length);
          assert.deepEqual(got, wanted(r), `preset ${preset}, seed ${seed}`);
        }
      }
    }
  }
});

test('the record holds the rules', { skip }, async () => {
  const players: OwnPlayer[] = [{ level: 0, queen: 1, team: 0, money: 3 }, { level: 1, queen: 3, team: 1, money: 6 }, { level: 9, queen: 0, team: 0, money: 2 }];
  const { rules, castles } = await plan({ ...presetRules(0, players), gold: 500, peace: 5, suddenDeath: 30, windStrength: 8, windChange: 5, restAtNight: true });
  const rec = rules.goals.records[0]!;
  const me = rec.human;
  assert.equal(castles[0]!.side, me);
  // The others come in the order of their sides, so look the players up by level.
  const sideOf = (level: number): number => rec.cpuLevel.findIndex((l, side) => rec.present[side] && l === level);
  const [low, high] = [sideOf(1), sideOf(9)];
  assert.deepEqual([me, low, high].map((s) => rec.startGold[s]), [750, 1500, 500]);
  assert.deepEqual([me, low, high].map((s) => rec.incomeFactor[s]), [18, 36, 12]);
  assert.deepEqual([me, low, high].map((s) => rec.queen[s]), [1, 3, 0]);
  assert.deepEqual([me, low, high].map((s) => rec.enemies[s]), [1 << low, (1 << me) | (1 << high), 1 << low]);
  assert.deepEqual([rec.wallMinutes, rec.buildMinutes, rec.repairMinutes, rec.truceMinutes, rec.attackStart[me], rec.nightWork], [30, 30, 30, 5, 30, false]);
  assert.deepEqual([rec.wind.strength, rec.wind.change], [8, 5]);
  assert.deepEqual([me, low, high].map((s) => rec.research[s]), [0, 0, 0xf0000]);
  const common = 0xf166e | 0x101 | 0x10; // research, zeppelin, Superwaffe; then the own weapon of the queen
  assert.deepEqual([me, low, high].map((s) => rec.researchAllowed[s]), [common | 0x800, common | 0x8000, common | 0x2000]);

  const bare = (await plan(turn(presetRules(0), 'repair', 'magic', 'research', 'build'))).rules.goals.records[0]!;
  assert.deepEqual([bare.buildAllowed[bare.human], bare.weaponsAllowed[bare.human], bare.spellsAllowed[bare.human], bare.researchAllowed[bare.human]], [0, 0, 4, 0]); // rain is always allowed
  assert.deepEqual([bare.wallMinutes, bare.buildMinutes, bare.repairMinutes], [0, 0, 0]);
});

test('matches start, run and end for the teams', { skip }, async () => {
  for (const [i, r] of [
    presetRules(0), presetRules(1, four()), { ...presetRules(0, four()), farms: 12, farmPeople: 10, catapults: 3, cannons: 5 },
    turn(presetRules(1, four()), 'build'), turn(presetRules(0), 'repair', 'magic', 'research', 'build'), { ...presetRules(0), farms: 0 },
  ].entries()) {
    const g = start(await plan(r, i));
    const { castles } = g.match.sim;
    for (const c of castles) {
      assert.equal(c.wealth.people, r.farms * r.farmPeople);
      assert.equal(count(c, TYPE_PALACE), 1);
    }
    tickGame(g, 700);
    assert.equal(isOver(g), false);
  }
  const teams = four().map((p, i) => ({ ...p, team: i % 2 }));
  const g = start(await plan(presetRules(0, teams), 5));
  const { castles } = g.match.sim;
  const own = castles[HUMAN]!;
  assert.equal(castles.filter((c) => c.team === own.team).length, 2);
  const foes = castles.filter((c) => c.team !== own.team);
  foes[0]!.finished.fill(0);
  tickGame(g, 33);
  assert.equal(isOver(g), false, 'one enemy is left');
  foes[1]!.finished.fill(0);
  tickGame(g, 33);
  assert.equal(status(g).result, 'You have won.');
});

test('a person cannot build or repair after the time of the level', { skip }, async () => {
  const g = start(await plan({ ...presetRules(0), suddenDeath: 5 }));
  const { sim } = g.match;
  const me = sim.castles[HUMAN]!;
  const cpu = sim.castles.find(isComputer)!;
  const late = (): boolean[] => [tooLateToBuild(sim, me), tooLateToRepair(sim, me), tooLateToBuild(sim, cpu), tooLateToRepair(sim, cpu)];
  sim.clock = 5 * 60 * 16 + 15;
  assert.deepEqual(late(), [false, false, false, false]);
  assert.notEqual(giveOrder(sim, HUMAN, { k: 'build', type: 0x12, b: 0, c: 0 }), 'too late');
  sim.clock += 1;
  assert.deepEqual(late(), [true, true, false, false]);
  assert.equal(giveOrder(sim, HUMAN, { k: 'build', type: 0x12, b: 0, c: 0 }), 'too late');
  const wall = me.cells.findIndex((c) => c !== undefined && c.durability > 0);
  me.cells[wall]!.durability -= 1;
  assert.equal(giveOrder(sim, HUMAN, { k: 'repair', cell: wall }), 'too late');
});
