// The network page's lobby, teams and orders (P8.6ai), without a browser.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { footprint } from '../src/removal.js';
import { castleSides, defaultChoice, encodeChoice, noFoes, parseChoice } from '../src/net/choice.js';
import { LanPlayer } from '../src/net/lanPlayer.js';
import { LanSim } from '../src/net/lanSim.js';
import { DEFAULT_SETUP } from '../src/net/setup.js';
import { buy, changeTax, giveGold, status } from '../src/play.js';
import { TYPE_PALACE } from '../src/sim/state.js';
import { planPlace } from '../src/ui/castlePlan.js';
import { notReady } from '../src/ui/lanLobby.js';
import { testData } from './lanData.js';
import { World, memoryStore } from './netWorld.js';

const data = testData();
const FARM = 0x12;
const setup = { ...DEFAULT_SETUP, gold: 5000 };
const world = (options = {}): World<LanSim> =>
  new World((seed, seats, state, choices) => new LanSim(data, seed, seats, state, setup, choices), options);

test('lobby choices: canonical wire form, bad ones refused', () => {
  assert.deepEqual(parseChoice(encodeChoice({ realm: 2, team: 3 })), { realm: 2, team: 3 });
  assert.deepEqual(parseChoice(encodeChoice({ realm: 1, team: 0, name: '  Ada\u202e Lovelace the First ' })),
    { realm: 1, team: 0, name: 'Ada  Lovelace th' });
  assert.deepEqual(parseChoice(encodeChoice({ realm: 1, team: 0, name: '\n' })), { realm: 1, team: 0 });
  for (const text of [undefined, null, '', '4,0', '0,4', '1', '01,0', '1,1,']) assert.equal(parseChoice(text), undefined, String(text));
});

test('sides: teams are named by their first castle, computers are alone, a match without foes is everybody for themselves', () => {
  const teams = (texts: (string | undefined)[], seats: number, computers: number): number[] =>
    castleSides(texts, seats, computers).map((c) => c.team);
  assert.deepEqual(castleSides([], 3, 0), [0, 1, 2].map(defaultChoice));
  assert.deepEqual(teams(['0,3', '1,1', '2,3'], 3, 1), [0, 1, 0, 3]);
  assert.deepEqual(teams(['0,2', '1,2'], 2, 0), [0, 1]);
  assert.deepEqual(teams(['0,2', '1,2'], 2, 1), [0, 0, 2]);
  assert.equal(noFoes([{ realm: 0, team: 1 }, { realm: 1, team: 1 }], 0), true);
  assert.ok(notReady({ seat: 0, computers: 0, players: [{ choice: '0,1' }, { choice: '1,1' }] }));
  assert.equal(notReady({ seat: 0, computers: 0, players: [{ choice: '0,1' }, null] }), undefined);
  assert.equal(notReady({ seat: 0, computers: 1, players: [{ choice: '0,1' }, { choice: '1,1' }] }), undefined);
});

test('the match gets realm and team: queen, foes and the text of a team win', () => {
  const lan = new LanSim(data, 5, 3, undefined, setup, ['3,1', '1,2', '0,1']);
  const { sim } = lan;
  assert.deepEqual(sim.magic.players.map((p) => p.queen), [3, 1, 0]);
  assert.deepEqual(sim.castles.map((c) => c.team), [0, 1, 0]);
  assert.deepEqual(sim.castles.map((c) => c.rules.attack), [2, 5, 2]);
  lan.dropSeat(1);
  for (let i = 0; i < 40 && !sim.over; i++) lan.tick();
  assert.equal(sim.over, true, 'one team is left');
  assert.equal(sim.castles[0]!.lost || sim.castles[2]!.lost, false);
  const results = [0, 1, 2].map((seat) => status(Object.assign(lan.game, { me: seat, remote: { name: (side: number) => lan.name(side) } })).result);
  assert.match(results[0]!, /you win/);
  assert.equal(results[2], results[0]);
  assert.match(results[1]!, /you lose/);
});

test('the match starts when every seat is taken and everybody is ready, with everyone\'s choice; the choice survives a restart', () => {
  const w = world({ store: memoryStore() });
  const enter = (): (typeof w.players)[number] => w.add(2, undefined, undefined, undefined, undefined, { ready: false });
  const a = enter(), b = enter();
  w.run(() => b.client.seat === 1);
  a.client.choose('1,0', false);
  b.client.choose('2,3', true);
  w.run(() => a.client.lobby[1]?.choice === '2,3' && b.client.lobby[0]?.choice === '1,0');
  assert.equal(a.client.sim, undefined, 'not everybody is ready');
  a.client.choose('1,0', true);
  w.run(() => w.players.every((p) => p.client.ticks > 700));
  const queens = (p: typeof a): number[] => p.client.sim!.sim.magic.players.map((m) => m.queen);
  assert.deepEqual(queens(a), [1, 2]);
  a.client.choose('3,3', true); // too late
  w.run(() => a.client.ticks > 900);
  w.restart();
  for (const p of w.players) p.comeBack(true);
  const back = a.client.ticks + 1200;
  w.run(() => w.players.every((p) => p.client.ticks > back));
  assert.deepEqual(w.players.map(queens), [[1, 2], [1, 2]]);
  assert.equal(a.client.desync, undefined);
});

test('orders follow the ones still on their way: other places, taxes that add up, a refusal at once', () => {
  const w = world();
  const a = w.add(2), b = w.add(2);
  w.run(() => w.players.every((p) => p.client.ticks > 100));
  const player = new LanPlayer(a.client);
  player.update();
  const { game } = a.client.sim!;
  assert.equal(game.me, a.client.seat);
  const farms = (p: typeof a): string[] =>
    p.client.sim!.sim.castles[a.client.seat]!.cells.flatMap((c) => (c?.type === FARM ? [`${c.b},${c.c}`] : []));
  const before = farms(a).length;
  assert.deepEqual([buy(game, FARM), buy(game, FARM)].map((r) => r.ok), [true, true]);
  assert.equal(farms(a).length, before, 'nothing changes before the relay has answered');
  const { tax } = game.match.sim.castles[a.client.seat]!;
  assert.equal(changeTax(game, 5).tax, tax + 5);
  assert.equal(changeTax(game, 5).tax, tax + 10);
  const poor = giveGold(game, b.client.seat);
  assert.equal(poor.ok, false, 'no Schatzkammer');
  assert.ok(poor.reason);
  const until = a.client.ticks + 200;
  w.run(() => w.players.every((p) => p.client.ticks > until));
  for (const p of [a, b]) {
    assert.equal(farms(p).length, before + 2);
    assert.equal(new Set(farms(p)).size, before + 2);
    assert.equal(p.client.sim!.sim.castles[a.client.seat]!.tax, tax + 10);
  }
  assert.equal(status(game).over, false);
});

test('the plan finds what lies under a point', () => {
  const castle = new LanSim(data, 5, 2).sim.castles[1]!;
  const palace = castle.cells.findIndex((c) => c?.type === TYPE_PALACE), { b, c } = castle.cells[palace]!;
  const middle = footprint(TYPE_PALACE) / 2;
  assert.equal(planPlace(castle, 1, (b + middle) / 32, (c + middle) / 24)?.cell, palace);
  assert.equal(planPlace(castle, 1, 1.01, 0.5), undefined);
});
