// HotSeat through the calls the page makes (P8.5h): turns on the captured ticks, the box that stops the clock, whose orders
// count, and how rounds end. The last tests need the user's own files (`npm run assets`).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { hotSeatQuery, playerNames, type HotSeatChoice } from '../src/campaign/hotSeat.js';
import { choiceQuery, parseChoice, planLevel, type LevelSource } from '../src/campaign/setup.js';
import { entryFiles } from '../src/campaign/userRecords.js';
import { hotSeatRules, presetRules } from '../src/campaign/ownRules.js';
import { parseCastleDoc } from '../src/castles.js';
import { FLAG_COUNT, HEIGHT_COUNT, loadCollisionTables } from '../src/collision.js';
import { losers, newMatch } from '../src/match.js';
import {
  aimAt, buy, castleOf, fireWeapon, freshEvents, isOver, newLevelGame, setTax, sideName, status, takeTurn, tickGame, viewCellOf,
  palaceOf, weaponsOf, type Game,
} from '../src/play.js';
import { removeCell, removeWeapon } from '../src/removal.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { hashSim } from '../src/sim/hash.js';
import { parMinutes } from '../src/sim/score.js';
import { TICK_SECONDS } from '../src/sounds.js';
import { TYPE_FARM, TYPE_PALACE, count } from '../src/sim/state.js';

const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const NAMES = ['Ada', 'Bo'];

/** A HotSeat game without the user's files. */
function game(limitMinutes = 0, action = false): Game {
  const castle = (col: number) => ({
    start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8], [12, 20, 10], [0x2f, 20, 10], [TYPE_FARM, 4, 4]] as const,
    level: 0, kind: 0, gold: 2000, income: 12, tax: 30, people: 0, weaponCap: 8, limitMinutes,
  });
  const match = newMatch({
    chapter: 5, level: 9, terrain, shots, gravity: 34, seed: 1, castles: [castle(-20), castle(10)], ...(action && { mode: 0 }),
  });
  return {
    terrain, shots, gravity: 34, match, anchors: { human: [0, 0], cpu: [0, 0] }, me: 0, names: NAMES, handover: true,
    waiting: new Set(), fired: [0, 0], lines: [],
  };
}

test('the match waits for Start, and turns pass on the captured ticks', () => {
  const g = game();
  tickGame(g, 50);
  assert.equal(status(g).tick, 0, 'the box of the first player is open');
  assert.equal(setTax(g, 40).reason, 'Not your turn.');
  const { turns } = JSON.parse(readFileSync(new URL('../../../tools_src/golden/turns.json', import.meta.url), 'utf8')) as
    { turns: Record<string, { tick: number; player: number }[]> };
  const captured = Object.values(turns).sort((a, b) => b.length - a.length)[0]!;
  let calls = 0;
  g.onTurn = () => { calls += 1; };
  for (const [i, { tick }] of captured.entries()) {
    assert.equal(g.me, i % 2);
    takeTurn(g);
    tickGame(g, 100000);
    // The turn passes at the end of the captured tick, so the clock shows the next one.
    assert.equal(status(g).tick, tick + 1);
    assert.equal(g.handover, true);
    tickGame(g, 1000);
    assert.equal(status(g).tick, tick + 1, 'the clock stands still');
  }
  assert.equal(calls, captured.length);
  assert.ok(captured.length >= 13);
});

test('orders and values belong to the side on turn', () => {
  const g = game();
  takeTurn(g);
  assert.equal(setTax(g, 40).ok, true);
  assert.equal(buy(g, TYPE_FARM).ok, true);
  assert.deepEqual([castleOf(g, 0).tax, castleOf(g, 1).tax], [40, 30]);
  assert.deepEqual(status(g).turn, { name: 'Ada', seconds: Math.ceil(480 * TICK_SECONDS) });
  tickGame(g, 481);
  assert.deepEqual([g.me, status(g).tax, status(g).turn!.name], [1, 30, 'Bo']);
  assert.ok(freshEvents(g).includes('Bauernhaus is ready.'));
  takeTurn(g);
  assert.equal(setTax(g, 20).ok, true);
  assert.deepEqual([castleOf(g, 0).tax, castleOf(g, 1).tax], [40, 20]);
  assert.deepEqual([sideName(g, 0), sideName(g, 1)], NAMES);
});

test('a weapon that is still turning when the turn ends does not fire', () => {
  const g = game();
  takeTurn(g);
  tickGame(g, 470);
  const { slot } = weaponsOf(g)[0]!;
  assert.equal(fireWeapon(g, slot, { heading: 0, elevation: 300, power: 60 }).ok, true);
  assert.equal(g.waiting.size, 1);
  tickGame(g, 100);
  assert.equal(g.waiting.size, 0);
  takeTurn(g);
  tickGame(g, 400);
  assert.deepEqual(g.fired, [0, 0]);
});

test('the round is judged for the side on turn', () => {
  const end = (g: Game): string => {
    while (!isOver(g)) { takeTurn(g); tickGame(g, 100000); }
    return status(g).result;
  };
  const won = game();
  removeCell(won.match.sim, 1, 0);
  assert.equal(end(won), 'Ada has won.');
  const lost = game();
  removeCell(lost.match.sim, 0, 0);
  assert.equal(end(lost), 'Ada has lost.');
  assert.deepEqual(losers(lost.match), [0]);
  const late = game(1);
  assert.equal(end(late), 'Ada has lost.');
  assert.equal(status(late).tick, 993, 'the captured tick 992 was the last');
  const action = game(0, true);
  removeCell(action.match.sim, 1, 0);
  takeTurn(action);
  tickGame(action, 100);
  assert.equal(isOver(action), false, 'a palace does not count in Action');
  removeWeapon(action.match.sim, 1, 0);
  assert.equal(end(action), 'Ada has won.');
});

test('the link holds the numbers of the players and reads back', () => {
  const choice: HotSeatChoice = { kind: 'hotseat', mode: 2, players: [3, 0], queens: [1, undefined], map: 7 };
  assert.deepEqual(parseChoice(`?${choiceQuery(choice)}`), choice);
  for (const bad of ['hotseat=4&players=0_1', 'hotseat=1&players=1_1', 'hotseat=1&players=1', 'hotseat=1&players=0_1_2', 'hotseat=1&players=0_10']) {
    assert.equal(parseChoice(bad), undefined, bad);
  }
  assert.equal(hotSeatQuery({ ...choice, map: 0 }).includes('map=0'), true);
  const store = { getItem: () => JSON.stringify({ list: [{ name: 'Ada', mask: 0, best: {} }], active: 0 }), setItem: () => undefined };
  assert.deepEqual(playerNames(store, [0, 5]), ['Ada', 'Player 2']);
});

// ---- with the user's files ----

const root = fileURLToPath(new URL('../../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`, exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = [`${cpr}manifest.json`, `${cpr}castles.json`, exe].every(existsSync) ? false : 'no converted game files';
const bytes = (path: string): Uint8Array => new Uint8Array(readFileSync(path));

test('every mode is played to its end by two people, twice with the same state', { skip }, async () => {
  const json = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));
  const tables = readShotTables(bytes(exe));
  const source: LevelSource = {
    files: entryFiles(json(`${cpr}manifest.json`)), read: async (path) => bytes(cpr + path), castles: parseCastleDoc(json(`${cpr}castles.json`)),
  };
  for (const mode of [0, 1, 2, 3] as const) {
    const choice: HotSeatChoice = { kind: 'hotseat', mode, players: [0, 1], queens: [0, 3], map: 1 };
    const plan = await planLevel(choice, source, 5);
    const [rec] = plan.rules.goals.records;
    const [a, b] = plan.castles;
    assert.deepEqual([rec!.queen[a!.side!], rec!.queen[b!.side!]], [0, 3]);
    assert.deepEqual([a!.gold, a!.income, a!.people, a!.weaponCap], [b!.gold, b!.income, b!.people, b!.weaponCap], 'nobody has a better start');
    assert.equal(parMinutes(plan.rules), 45);
    const read = (ending: string): Uint8Array => bytes(cpr + source.files.get(`Level\\Level01.${ending}`)!);
    const ground = loadCollisionTables(read('pln'), read('hmm'));
    const play = (): Game => {
      const g = newLevelGame(ground, tables, 7, plan, NAMES);
      assert.ok(g.match.sim.castles.every((c) => c.level === 0 && count(c, TYPE_PALACE) === 1));
      const seen = new Set<number>();
      while (!isOver(g) && status(g).tick < 60000) {
        takeTurn(g);
        const foe = 1 - g.me;
        for (const w of weaponsOf(g)) {
          if (w.refusal !== undefined) continue;
          const gun = mode === 0 ? weaponsOf(g, foe)[0] : undefined;
          const aim = aimAt(g, w.slot, gun?.cell ?? viewCellOf(palaceOf(g, foe) ?? castleOf(g, foe).cells.find(Boolean)!));
          if (fireWeapon(g, w.slot, aim).ok) seen.add(g.me);
        }
        tickGame(g, 32);
      }
      assert.deepEqual([...seen].sort(), [0, 1], 'both have fired');
      return g;
    };
    const g = play();
    assert.equal(isOver(g), true, `mode ${mode} ends`);
    assert.match(status(g).result, /^(Ada|Bo) has (won|lost)\.$/);
    assert.equal(hashSim(play().match.sim), hashSim(g.match.sim));
  }
});

test('HotSeat by own rules keeps the money factor of each player', () => {
  const rules = presetRules(0, [{ level: 0, team: 0, money: 4 }, { level: 0, team: 1, money: 6 }]);
  assert.deepEqual(hotSeatRules(rules, [undefined, 2]).players, [{ level: 0, team: 0, money: 4 }, { level: 0, team: 1, money: 6, queen: 2 }]);
});
