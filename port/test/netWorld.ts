// The relay and lockstep clients over a virtual network with delay and jitter, for the tests (P8.6a, P8.6aa).
import assert from 'node:assert/strict';
import { Relay } from '../server/room.js';
import { NetClient, type LockstepSim, type SimFactory } from '../src/net/client.js';
import { TestSim } from '../src/net/testSim.js';

export const TICK_MS = 65;
export const DELAY_MS = 120;
const JITTER_MS = 200;

export function random(seed: number): () => number {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 0x100000000;
  };
}

export interface Player<S extends LockstepSim = TestSim> {
  client: NetClient<S>;
  /** Hash after each 32 ticks. */
  hashes: number[];
  /** Cable pulled: nothing goes out or comes in, and no close is seen. */
  silent: boolean;
  /** The process is frozen: it does not step, but its socket stays open. */
  frozen: boolean;
  closed: boolean;
  close(): void;
}

export class World<S extends LockstepSim = TestSim> {
  now = 0;
  readonly relay = new Relay({ turnMs: 8 * TICK_MS, seed: () => 1234 });
  readonly players: Player<S>[] = [];
  private readonly rng = random(7);
  private readonly queue = new Map<number, (() => void)[]>();

  constructor(private readonly factory = ((seed: number, n: number) => new TestSim(seed, n)) as unknown as SimFactory<S>) {}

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

  add(seats: number, makeSim: SimFactory<S> = this.factory, level?: string, data?: string, setup?: string): Player<S> {
    const up = this.link();
    const down = this.link();
    const connection = this.relay.connect(
      {
        send: (data) => down(() => void (player.silent || player.closed || player.client.receive(data))),
        close: () => (player.closed = true),
      },
      this.now,
    );
    const player: Player<S> = {
      client: new NetClient<S>(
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
    player.client.join('room', seats, level, data, setup);
    return player;
  }

  /** Advance one millisecond at a time until `done`, calling `each` after every client tick. */
  run(done: () => boolean, each: (p: Player<S>) => void = () => {}, limitMs = 2_000_000): void {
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

