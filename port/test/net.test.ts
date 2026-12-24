// Relay and lockstep client over a virtual network with delay and jitter (P8.6a). No sockets, no real time.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Relay } from '../server/room.js';
import { NetClient } from '../src/net/client.js';
import { TIMEOUT_MS } from '../src/net/protocol.js';
import { TestSim, type TestOrder } from '../src/net/testSim.js';

const TICK_MS = 65;
const DELAY_MS = 120;
const JITTER_MS = 200;

function random(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 0x100000000;
  };
}

interface Player {
  client: NetClient<TestSim>;
  /** Hash after each 32 ticks. */
  hashes: number[];
  /** Cable pulled: nothing goes out or comes in, and no close is seen. */
  silent: boolean;
  /** The process is frozen: it does not step, but its socket stays open. */
  frozen: boolean;
  closed: boolean;
  close(): void;
}

class World {
  now = 0;
  readonly relay = new Relay({ turnMs: 8 * TICK_MS, seed: () => 1234 });
  readonly players: Player[] = [];
  private readonly rng = random(7);
  private readonly queue = new Map<number, (() => void)[]>();

  /** A one-way link: random delay, order kept (as on TCP). */
  private link(): (deliver: () => void) => void {
    let last = 0;
    return (deliver) => {
      last = Math.max(last, this.now + 1, this.now + Math.round(DELAY_MS + this.rng() * JITTER_MS));
      const list = this.queue.get(last);
      if (list) list.push(deliver);
      else this.queue.set(last, [deliver]);
    };
  }

  add(seats: number, makeSim = (seed: number, n: number) => new TestSim(seed, n)): Player {
    const up = this.link();
    const down = this.link();
    const connection = this.relay.connect(
      {
        send: (data) => down(() => void (player.silent || player.closed || player.client.receive(data))),
        close: () => (player.closed = true),
      },
      this.now,
    );
    const player: Player = {
      client: new NetClient<TestSim>(
        { send: (data) => up(() => void (player.silent || connection.receive(data, this.now))) },
        makeSim,
      ),
      hashes: [],
      silent: false,
      frozen: false,
      closed: false,
      close: () => {
        player.closed = true;
        up(() => connection.closed(this.now));
      },
    };
    this.players.push(player);
    player.client.join('room', seats);
    return player;
  }

  /** Advance one millisecond at a time until `done`, calling `each` after every client tick. */
  run(done: () => boolean, each: (p: Player) => void = () => {}, limitMs = 2_000_000): void {
    const end = this.now + limitMs;
    while (!done()) {
      assert.ok(this.now < end, 'virtual time limit reached');
      this.now += 1;
      for (const deliver of this.queue.get(this.now) ?? []) deliver();
      this.queue.delete(this.now);
      if (this.now % 5 === 0) this.relay.poll(this.now);
      if (this.now % TICK_MS !== 0) continue;
      for (const p of this.players) {
        if (p.closed || p.silent || p.frozen) continue;
        // One tick per tick period; more while behind.
        for (let i = p.client.backlog > 2 ? 4 : 1; i > 0; i--) {
          if (!p.client.step()) break;
          if (p.client.ticks % 32 === 0) p.hashes.push(p.client.sim!.hash());
          each(p);
        }
      }
    }
  }
}

/** Every player gives a random order now and then. */
function orders(seed: number): (p: Player) => void {
  const rng = random(seed);
  return (p) => {
    if (rng() > 0.05) return;
    const r = rng();
    const o: TestOrder =
      r < 0.3
        ? { k: 'aim', angle: Math.floor(rng() * 4096) }
        : r < 0.85
          ? { k: 'fire', power: Math.floor(rng() * 256) }
          : { k: 'build' };
    p.client.order(o);
  };
}

function assertSameHashes(players: readonly Player[], count: number): void {
  const first = players[0]!.hashes.slice(0, count);
  assert.equal(first.length, count);
  for (const p of players) assert.deepEqual(p.hashes.slice(0, count), first);
}

for (const seats of [2, 3, 4]) {
  test(`${seats} players keep the same hash for 10,000 ticks with delay and jitter`, () => {
    const w = new World();
    for (let i = 0; i < seats; i++) w.add(seats);
    w.run(() => w.players.every((p) => p.client.ticks >= 10_000), orders(seats));
    assertSameHashes(w.players, Math.floor(10_000 / 32));
    assert.equal(new Set(w.players.map((p) => p.client.seat)).size, seats);
    for (const p of w.players) {
      assert.equal(p.client.desync, undefined);
      assert.equal(p.closed, false);
    }
  });
}

for (const [how, fault, waits] of [
  ['closes its socket', (p: Player) => p.close(), false],
  ['goes silent', (p: Player) => (p.silent = true), true],
  ['freezes with its socket open', (p: Player) => (p.frozen = true), true],
] as const) {
  test(`a player that ${how} is dropped at the same tick for the others`, () => {
    const w = new World();
    for (let i = 0; i < 4; i++) w.add(4);
    const [lost, ...rest] = [w.players[2]!, w.players[0]!, w.players[1]!, w.players[3]!];
    const order = orders(11);
    w.run(() => rest.every((p) => p.client.ticks >= 3000), order);
    const from = w.now;
    fault(lost);
    w.run(() => rest.every((p) => p.client.ticks >= 10_000), order);
    // The room waits for a quiet player until the time-out, then goes on.
    assert.equal(w.now - from > 7000 * TICK_MS + TIMEOUT_MS / 2, waits);
    assertSameHashes(rest, Math.floor(10_000 / 32));
    const drop = rest[0]!.client.dropped;
    assert.equal(drop.length, 1);
    assert.equal(drop[0]!.seat, lost.client.seat);
    for (const p of rest) assert.deepEqual(p.client.dropped, drop);
  });
}

test('a player whose simulation differs is reported and the room stops', () => {
  class Wrong extends TestSim {
    private n = 0;
    override tick(): void {
      super.tick();
      if (++this.n === 500) super.tick();
    }
  }
  const w = new World();
  w.add(2);
  w.add(2, (seed, n) => new Wrong(seed, n));
  w.run(() => w.players.every((p) => p.client.desync !== undefined), orders(3));
  assert.equal(w.players[0]!.client.desync!.tick, 512);
});

test('joining: seat count, running match and empty rooms', () => {
  const w = new World();
  const bad = w.add(5);
  w.run(() => bad.client.refused !== undefined);
  assert.equal(bad.client.refused, 'seat count');
  const a = w.add(2);
  const b = w.add(2);
  w.run(() => a.client.ticks > 0 && b.client.ticks > 0);
  const late = w.add(2);
  w.run(() => late.client.refused !== undefined);
  assert.equal(late.client.refused, 'match running');
  a.close();
  b.client.leave();
  w.run(() => w.relay.roomCount === 0);
});

test('a connection that answers pings but never joins is closed', () => {
  const relay = new Relay();
  let closed = false;
  const c = relay.connect({ send: () => {}, close: () => (closed = true) }, 0);
  for (let t = 0; t <= TIMEOUT_MS; t += 1000) {
    c.receive('{"t":"pong"}', t);
    relay.poll(t);
  }
  assert.equal(closed, true);
});

test('a malformed message or an ack out of order closes that connection only', () => {
  for (const data of ['nonsense', '{"t":"order"}', '{"t":"ack","n":0}{', 'null', `{"t":"order","o":"${'x'.repeat(2000)}"}`]) {
    const relay = new Relay();
    let closed = false;
    relay.connect({ send: () => {}, close: () => (closed = true) }, 0).receive(data, 0);
    assert.equal(closed, true, data.slice(0, 20));
  }
});
