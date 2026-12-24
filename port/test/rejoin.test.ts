// A player comes back into a running match after the connection broke (P8.6ac), on a virtual network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HOLD_MS, MAX_SNAPSHOT_BYTES, TIMEOUT_MS } from '../src/net/protocol.js';
import { LanSim } from '../src/net/lanSim.js';
import { loadMatch, saveMatch } from '../src/net/snapshot.js';
import { TestSim } from '../src/net/testSim.js';
import { SKIPPED } from '../src/sim/hash.js';
import { testData } from './lanData.js';
import { matchScript } from './lanScript.js';
import { World, random, type Player } from './netWorld.js';

const data = testData();
const lanWorld = (): World<LanSim> => new World((seed, seats, state) => new LanSim(data, seed, seats, state));

const reached = (w: World<never> | World<LanSim> | World, ticks: number) => (): boolean =>
  (w.players as Player[]).every((p) => p.client.ticks >= ticks);

/** Hash of every player's match at the last tick that all have reached, taken with equal turns. */
function assertEqual(w: World<LanSim> | World): void {
  const players = w.players as Player[];
  const tick = Math.max(...players.map((p) => p.client.ticks));
  for (const p of players) while (p.client.ticks < tick && p.client.step());
  assert.deepEqual(new Set(players.map((p) => p.client.ticks)), new Set([tick]));
  assert.equal(new Set(players.map((p) => p.client.sim!.hash())).size, 1);
  for (const p of players) {
    assert.equal(p.client.desync, undefined);
    assert.equal(p.client.refused, undefined);
    assert.deepEqual(p.client.dropped, []);
    assert.deepEqual(p.client.away, []);
  }
}

for (const [how, reloaded] of [['with its match', false], ['after a page reload', true]] as const) {
  for (const seats of [2, 4]) {
    test(`real match, ${seats} players: one comes back ${how} and stays equal`, { timeout: 120_000 }, () => {
      const w = lanWorld();
      for (let i = 0; i < seats; i++) w.add(seats);
      const act = matchScript(20 + seats);
      const player = w.players[1]!;
      for (const at of [1000, 2500]) {
        w.run(() => player.client.ticks >= at, act);
        player.close();
        const { ticks } = w.players[0]!.client;
        w.run(() => w.players[0]!.client.ticks >= ticks + 400, act);
        assert.deepEqual(w.players[0]!.client.away, [player.client.seat]);
        assert.equal(w.players[0]!.client.sim!.sim.castles[player.client.seat]!.lost, false);
        player.comeBack(reloaded);
        w.run(() => !player.client.rejoining, act);
      }
      w.run(reached(w, 5000), act);
      assert.equal(w.players[0]!.client.sim!.sim.over, false);
      assertEqual(w);
    });
  }
}

test('back before the relay noticed: the new connection replaces the old one', () => {
  const w = new World();
  for (let i = 0; i < 3; i++) w.add(3);
  w.run(reached(w, 500));
  const from = w.now;
  w.players[2]!.cut();
  w.players[2]!.comeBack(false);
  w.run(reached(w, 600));
  assert.ok(w.now - from < TIMEOUT_MS);
  w.run(reached(w, 1000));
  assertEqual(w);
});

test('all players lose the relay: the match waits, and goes on when one with the match is back', () => {
  const w = new World();
  for (let i = 0; i < 2; i++) w.add(2);
  w.run(reached(w, 500));
  for (const p of w.players) p.close();
  const until = w.now + HOLD_MS / 2;
  w.run(() => w.now >= until);
  const [a, b] = w.players as [Player, Player];
  b.comeBack(true);
  w.run(() => w.now >= until + 5000);
  assert.equal(b.client.sim, undefined, 'nobody can give it the match yet');
  a.comeBack(false);
  w.run(reached(w, 1000));
  assertEqual(w);
});

test('nobody has the match any more: refused, and the room is gone', () => {
  const w = new World();
  for (let i = 0; i < 2; i++) w.add(2);
  w.run(reached(w, 500));
  for (const p of w.players) p.close();
  const p = w.players[0]!;
  p.comeBack(true);
  w.run(() => p.client.refused !== undefined);
  assert.equal(p.client.refused, 'nobody has the match any more');
  assert.equal(w.relay.roomCount, 0);
});

test('the player who was asked for the state goes away: another one gives it', () => {
  const w = new World();
  for (let i = 0; i < 4; i++) w.add(4);
  w.run(reached(w, 500));
  const back = w.players[3]!;
  back.close();
  w.run(() => w.players[0]!.client.away.length === 1);
  back.comeBack(true);
  const saving = (p: Player): boolean => (p.client as unknown as { saving: boolean }).saving;
  w.run(() => w.players.some(saving));
  const donor = w.players.find(saving)!;
  donor.client.leave();
  w.run(() => back.client.ticks >= 1500);
  const rest = w.players.filter((p) => p !== donor);
  assert.deepEqual(rest[0]!.client.dropped.map((d) => d.seat), [donor.client.seat]);
  assert.equal(back.client.desync, undefined);
});

test('too late, a wrong token, other data, and a player who left on purpose are refused', () => {
  const w = new World();
  for (let i = 0; i < 4; i++) w.add(4, undefined, 'Level00', 'digest');
  w.run(reached(w, 100));
  const [stays, late, left, other] = w.players as [Player, Player, Player, Player];
  late.close();
  left.client.leave();
  w.run(() => stays.client.dropped.length === 2);
  late.comeBack(false);
  left.comeBack(false);
  other.close();
  other.client.ticket = { ...other.client.ticket!, data: 'changed' };
  other.comeBack(false);
  w.run(() => [late, left, other].every((p) => p.client.refused !== undefined));
  assert.equal(late.client.refused, 'no such seat');
  assert.equal(left.client.refused, 'no such seat');
  assert.equal(other.client.refused, 'level data differs');
  assert.equal(stays.client.refused, undefined);
});

test('a state that does not survive the trip costs the returning player the seat, not the room', () => {
  class Broken extends TestSim {
    constructor(seed: number, seats: number, state?: string) {
      super(seed, seats, state);
      if (state !== undefined) this.tick();
    }
  }
  const w = new World();
  w.add(3);
  w.add(3);
  const back = w.add(3, (seed, seats, state) => new Broken(seed, seats, state));
  w.run(reached(w, 500));
  back.close();
  back.comeBack(true);
  w.run(() => back.client.refused !== undefined);
  assert.equal(back.client.refused, 'match state differs');
  const rest = w.players.slice(0, 2);
  w.run(() => rest.every((p) => p.client.ticks >= 2000));
  for (const p of rest) assert.equal(p.client.desync, undefined);
});

test('a player whose match is over frees the seat by just closing', () => {
  const w = new World();
  for (let i = 0; i < 2; i++) w.add(2);
  w.run(reached(w, 100));
  for (const p of w.players) p.client.over();
  const until = w.now + 1000;
  w.run(() => w.now >= until);
  for (const p of w.players) p.close();
  w.run(() => w.relay.roomCount === 0);
  assert.ok(w.now - until < 1000);
});

test('a snapshot nobody asked for closes that connection only', () => {
  const w = new World();
  for (let i = 0; i < 3; i++) w.add(3);
  w.run(reached(w, 100));
  const bad = w.players[2]!;
  (bad.client as unknown as { post(m: object): void }).post({ t: 'snapshot', n: 40, state: '{}' });
  w.run(() => bad.closed);
  w.run(() => w.players.slice(0, 2).every((p) => p.client.ticks >= 1000));
});

test('a saved match equals the original, shares no changing object within itself, and goes on the same', () => {
  const w = lanWorld();
  for (let i = 0; i < 4; i++) w.add(4);
  const act = matchScript(3);
  const rng = random(99);
  /**
   * A copy has two of an object that the state holds twice. That is right for a point or a wind, which is replaced and
   * never written to: those are frozen here, so that a write would throw later in this match.
   */
  const walk = (v: unknown, seen: Set<unknown>, path: string): void => {
    if (typeof v !== 'object' || v === null) return;
    if (seen.has(v)) {
      assert.ok(Array.isArray(v) && v.every((x) => typeof x === 'number'), `${path} is in the state twice`);
      Object.freeze(v);
      return;
    }
    seen.add(v);
    for (const [k, x] of Object.entries(v)) if (!SKIPPED.has(k) && !(v instanceof Uint8Array)) walk(x, seen, `${path}.${k}`);
  };
  let checked = 0, largest = 0, balls = 0;
  w.run(() => w.players[0]!.client.ticks >= 4000, (p) => {
    act(p);
    if (p !== w.players[0] || rng() > 0.02) return;
    const lan = p.client.sim!;
    const text = lan.save();
    largest = Math.max(largest, text.length);
    balls += Number(lan.sim.actions.some((a) => a.state === 6));
    const copy = new LanSim(data, 1234, 4, text);
    assert.equal(copy.hash(), lan.hash());
    assert.equal(copy.save(), text);
    walk(lan.sim, new Set(), 'sim');
    const twin = new LanSim(data, 1234, 4, text);
    loadMatch(twin.game.match, saveMatch(copy.game.match));
    for (let i = 0; i < 50; i++) for (const s of [copy, twin]) s.tick();
    assert.equal(copy.hash(), twin.hash());
    checked += 1;
  });
  assert.ok(checked > 50 && balls > 5, `${checked} states, ${balls} with a ball in flight`);
  assert.ok(largest < MAX_SNAPSHOT_BYTES / 4, `${largest} bytes`);
  console.log(`# ${checked} states, largest ${largest} bytes`);
  assert.throws(() => new LanSim(data, 1234, 2, w.players[0]!.client.sim!.save()), /other castles/);
});

test('a value that a snapshot cannot carry is an error, not a silent loss', () => {
  for (const value of [new Map(), new Set(), new Int16Array(2), null, 0.5, () => 0]) {
    const lan = new LanSim(data, 1, 2);
    (lan.sim as unknown as { extra: unknown }).extra = value;
    assert.throws(() => lan.save());
  }
});
