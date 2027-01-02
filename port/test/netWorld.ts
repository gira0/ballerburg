// The relay and lockstep clients over a virtual network with delay and jitter, for the tests (P8.6a, P8.6aa).
import assert from 'node:assert/strict';
import { Relay, type RelayOptions, type RoomRecord, type RoomStore } from '../server/room.js';
import { NetClient, type LockstepSim, type SimFactory } from '../src/net/client.js';
import { NET_TURN_TICKS, type LobbyChoice } from '../src/net/protocol.js';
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

/** A store in memory that keeps text, as a disk does. */
export function memoryStore(): RoomStore & { rooms: Map<string, string[]> } {
  const rooms = new Map<string, string[]>();
  const text = (r: RoomRecord): string => JSON.stringify(r);
  return {
    rooms,
    write: (room, records) => void rooms.set(room, records.map(text)),
    append: (room, record) => void (rooms.get(room) ?? rooms.set(room, []).get(room)!).push(text(record)),
    remove: (room) => void rooms.delete(room),
    load: () => [...rooms.values()].map((lines) => lines.map((l) => JSON.parse(l) as RoomRecord)),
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
  /** The connection is dead, but the relay does not know. */
  cut(): void;
  /** Rejoin over a new connection, with the old match or, after a page reload, without it. */
  comeBack(reloaded: boolean): void;
}

export class World<S extends LockstepSim = TestSim> {
  now = 0;
  relay: Relay;
  private readonly relayOptions: Partial<RelayOptions>;
  readonly players: Player<S>[] = [];
  private readonly rng = random(7);
  private readonly queue = new Map<number, (() => void)[]>();

  constructor(private readonly factory = ((seed: number, n: number, state?: string) => new TestSim(seed, n, state)) as unknown as SimFactory<S>, options: Partial<RelayOptions> = {}) {
    this.relayOptions = { turnMs: NET_TURN_TICKS * TICK_MS, seed: () => 1234, ...options };
    this.relay = new Relay(this.relayOptions);
  }

  /** The relay process ends and a new one starts with what the store holds. Every connection is dead. */
  restart(): void {
    for (const p of this.players) p.close = p.cut, p.cut(), (p.closed = true);
    this.queue.clear();
    this.relay = new Relay(this.relayOptions);
    this.relay.restore(this.now);
  }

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

  add(seats: number, makeSim: SimFactory<S> = this.factory, level?: string, data?: string, setup?: string, lobby?: Partial<LobbyChoice>): Player<S> {
    let send = (_: string): void => {};
    const newClient = (): NetClient<S> => new NetClient<S>({ send: (text) => send(text) }, makeSim);
    const connect = (): void => {
      const up = this.link();
      const down = this.link();
      let open = true;
      const connection = this.relay.connect(
        {
          send: (text) => down(() => void (player.silent || !open || player.client.receive(text))),
          // After what was sent before. A new connection may have taken over by then.
          close: () => down(() => {
            if (open) player.closed = true;
            open = false;
          }),
        },
        this.now,
      );
      send = (text) => {
        if (open) up(() => void (player.silent || connection.receive(text, this.now)));
      };
      player.cut = () => {
        open = false;
      };
      player.close = () => {
        open = false;
        player.closed = true;
        up(() => connection.closed(this.now));
      };
    };
    const player: Player<S> = {
      client: newClient(), hashes: [], silent: false, frozen: false, closed: false, close: () => {}, cut: () => {},
      comeBack: (reloaded) => {
        player.cut();
        const { ticket } = player.client;
        if (reloaded) player.client = newClient();
        player.closed = player.silent = false;
        connect();
        player.client.rejoin(ticket);
      },
    };
    connect();
    this.players.push(player);
    player.client.join('room', seats, level, data, setup, lobby);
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

