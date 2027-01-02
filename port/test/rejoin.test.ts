// Players come back into a running match after a connection broke, a page was reloaded or the relay was restarted
// (P8.6ac, P8.6ag), on a virtual network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAT_BURST, CHAT_WINDOW_MS, EMPTY_HOLD_MS, HOLD_MS, MAX_CHAT, MAX_SNAPSHOT_BYTES, TIMEOUT_MS } from '../src/net/protocol.js';
import { LanSim } from '../src/net/lanSim.js';
import { loadMatch, saveMatch } from '../src/net/snapshot.js';
import { TestSim } from '../src/net/testSim.js';
import { SKIPPED } from '../src/sim/hash.js';
import { testData } from './lanData.js';
import { matchScript } from './lanScript.js';
import { World, memoryStore, random, type Player } from './netWorld.js';

const data = testData();
const lanWorld = (): World<LanSim> => new World((seed, seats, state) => new LanSim(data, seed, seats, state));

const reached = (w: World<never> | World<LanSim> | World, ticks: number) => (): boolean =>
  (w.players as Player[]).every((p) => p.client.ticks >= ticks);

/** Hash of every player's match at the last tick that all have reached, taken with equal turns. */
function assertEqual(w: World<LanSim> | World): void {
  const players = w.players as Player[];
  const tick = Math.max(...players.map((p) => p.client.ticks));
  // A turn packet may still be on its way to some player: let it arrive, without stepping anybody past `tick`.
  const frozen = players.map((p) => p.frozen);
  for (const p of players) p.frozen = true;
  (w as World).run(() => {
    for (const p of players) while (p.client.ticks < tick && p.client.step());
    return players.every((p) => p.client.ticks === tick);
  }, undefined, 10_000);
  players.forEach((p, i) => (p.frozen = frozen[i]!));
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
  w.run(() => b.client.sim !== undefined);
  a.comeBack(false);
  w.run(reached(w, 1000));
  assertEqual(w);
});

for (const [when, ticks] of [['before the first state', 200], ['after several states', 3000]] as const) {
  test(`every player reloads ${when}: the relay brings the match back by itself`, { timeout: 120_000 }, () => {
    const w = lanWorld();
    for (let i = 0; i < 3; i++) w.add(3);
    const act = matchScript(5);
    w.run(() => w.players[0]!.client.ticks >= ticks, act);
    for (const p of w.players) p.close();
    const until = w.now + 5 * HOLD_MS;
    w.run(() => w.now >= until);
    assert.equal(w.relay.roomCount, 1);
    for (const p of w.players) p.comeBack(true);
    w.run(reached(w, ticks + 2000), act);
    assertEqual(w);
  });
}

test('a match that nobody comes back to is dropped in the end', () => {
  const store = memoryStore();
  const w = new World(undefined, { store });
  for (let i = 0; i < 2; i++) w.add(2);
  w.run(reached(w, 500));
  assert.equal(store.rooms.size, 1);
  for (const p of w.players) p.close();
  const until = w.now + EMPTY_HOLD_MS - 1000;
  w.run(() => w.now >= until);
  assert.equal(w.relay.roomCount, 1);
  w.run(() => w.relay.roomCount === 0);
  assert.equal(store.rooms.size, 0);
});

for (const [who, reloaded] of [['with their matches', false], ['with every page reloaded', true]] as const) {
  for (const ticks of [200, 3000]) {
    test(`the relay restarts at tick ${ticks}: players come back ${who}, with equal hashes`, { timeout: 120_000 }, () => {
      const store = memoryStore();
      const w = new World<LanSim>((seed, seats, state) => new LanSim(data, seed, seats, state), { store });
      for (let i = 0; i < 3; i++) w.add(3);
      const act = matchScript(6);
      w.run(() => w.players[0]!.client.ticks >= ticks, act);
      const before = w.players[0]!.client.ticks;
      w.restart();
      assert.equal(w.relay.roomCount, 1);
      for (const p of w.players) p.comeBack(reloaded);
      w.run(reached(w, before + 2000), act);
      assertEqual(w);
      // And once more, from what the second relay stored.
      w.restart();
      for (const p of w.players) p.comeBack(true);
      w.run(reached(w, before + 3000), act);
      assertEqual(w);
    });
  }
}

test('a seat that was given up stays given up over a restart, and its drop is not lost', () => {
  const store = memoryStore();
  const w = new World(undefined, { store });
  for (let i = 0; i < 3; i++) w.add(3);
  w.run(reached(w, 300));
  const [a, b, c] = w.players as [Player, Player, Player];
  c.client.leave();
  w.run(() => w.relay.roomCount === 1 && a.client.away.length === 0 && store.rooms.get('room')!.some((l) => l.includes('lost')));
  w.restart(); // before the next turn packet
  for (const p of [a, b, c]) p.comeBack(false);
  w.run(() => c.client.refused !== undefined && a.client.dropped.length === 1 && b.client.ticks >= 1500);
  assert.equal(c.client.refused, 'no such seat');
  assert.deepEqual(a.client.dropped, b.client.dropped);
  assert.equal(a.client.desync, undefined);
});

test('without any state the turns are kept only so long: then a reloaded page is refused', () => {
  // These players never answer the relay's request for a state.
  const store = memoryStore();
  const w = new World(undefined, { snapshotTurns: 1e9, store });
  for (let i = 0; i < 2; i++) w.add(2);
  w.run(reached(w, 8 * 2100));
  const p = w.players[0]!;
  p.close();
  p.comeBack(true);
  w.run(() => p.client.refused !== undefined);
  assert.equal(p.client.refused, 'the match cannot be restored');
  assert.equal(store.rooms.size, 0, 'nor is it kept on disk');
});

test('the player who was asked for the state goes away: another one is asked', () => {
  const w = new World();
  for (let i = 0; i < 4; i++) w.add(4);
  const saving = (p: Player): boolean => (p.client as unknown as { saving: boolean }).saving;
  w.run(() => w.players.some(saving));
  const donor = w.players.find(saving)!;
  donor.client.leave();
  const rest = w.players.filter((p) => p !== donor);
  w.run(() => rest.some(saving));
  w.run(() => rest[0]!.client.ticks >= 1500);
  assert.deepEqual(rest[0]!.client.dropped.map((d) => d.seat), [donor.client.seat]);
  assert.equal(rest[0]!.client.desync, undefined);
});

test('chat reaches everybody in the room, before and during the match, as one clean line', () => {
  const w = new World();
  const said = (p: Player): string[] => p.client.chats.map((c) => `${c.seat}: ${c.text}`);
  const a = w.add(3);
  const b = w.add(3);
  w.run(() => b.client.seat === 1);
  assert.equal(a.client.chat('hello\n  <b>there</b>\u202e '), true);
  assert.equal(a.client.chat(' \u0007 '), false);
  w.run(() => b.client.chats.length === 1);
  assert.deepEqual(said(b), ['0: hello   <b>there</b>']);
  const c = w.add(3);
  w.run(reached(w, 100));
  c.client.chat('x'.repeat(MAX_CHAT + 50));
  w.run(() => a.client.chats.length === 2);
  assert.equal(a.client.chats[1]!.text, 'x'.repeat(MAX_CHAT));
  assert.equal(c.client.chats.length, 1);
  // A relay does not trust the sender to have cleaned the line.
  (c.client as unknown as { post(m: object): void }).post({ t: 'chat', text: `a\nb${'y'.repeat(300)}` });
  w.run(() => a.client.chats.length === 3);
  assert.equal(a.client.chats[2]!.text, `a b${'y'.repeat(MAX_CHAT - 3)}`);
});

test('too many chat lines are refused for a while, and the match goes on', () => {
  const w = new World();
  const a = w.add(2);
  const b = w.add(2);
  w.run(reached(w, 100));
  for (let i = 0; i < CHAT_BURST + 3; i++) a.client.chat(`line ${i}`);
  w.run(() => a.client.rejected !== undefined);
  assert.equal(a.client.rejected, 'too many messages');
  const until = w.now + CHAT_WINDOW_MS + 1000;
  w.run(() => w.now >= until);
  assert.equal(b.client.chats.length, CHAT_BURST);
  a.client.chat('later');
  w.run(() => b.client.chats.length === CHAT_BURST + 1);
  w.run(reached(w, 500));
  assertEqual(w);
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
  const w = new World(undefined, { snapshotTurns: 8 });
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
