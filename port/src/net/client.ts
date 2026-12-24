// Lockstep client (P8.6a; docs/spec/network.md). It owns no socket and no timer: feed it the frames from the
// relay with receive(), and call step() once per game tick. Works in Node and in the browser.
import { HASH_TICKS, NET_TURN_TICKS, PROTOCOL_VERSION, type ClientMsg, type RoomInfo, type ServerMsg } from './protocol.js';

/**
 * What the network layer needs from a match core. It must be deterministic: the same seed, seat count and
 * sequence of calls give the same hash on every machine. An order the rules do not allow, or one that is
 * malformed, must be ignored the same way everywhere (orders come from other players and are not checked).
 */
export interface LockstepSim {
  applyOrder(seat: number, order: unknown): void;
  /** The seat has left; it gives no more orders. */
  dropSeat(seat: number): void;
  tick(): void;
  /** Unsigned 32-bit hash of everything that affects later ticks. */
  hash(): number;
}

export type SimFactory<S extends LockstepSim> = (seed: number, seats: number) => S;

export interface ClientSink {
  send(data: string): void;
}

export class NetClient<S extends LockstepSim> {
  seat = -1;
  seats = 0;
  sim: S | undefined;
  /** Ticks simulated so far. */
  ticks = 0;
  refused: string | undefined;
  /** Seats taken while the room waits for players. */
  taken = 0;
  rooms: RoomInfo[] | undefined;
  desync: { tick: number; seats: number[]; hashes: number[] } | undefined;
  /** Seats that have left, with the tick at which the drop was applied. */
  readonly dropped: { seat: number; tick: number }[] = [];
  private readonly turns: Extract<ServerMsg, { t: 'turn' }>[] = [];
  private nextTurn = 0;

  constructor(
    private readonly sink: ClientSink,
    private readonly makeSim: SimFactory<S>,
  ) {}

  join(room: string, seats: number, level?: string, data?: string, setup?: string): void {
    this.post({ t: 'join', v: PROTOCOL_VERSION, room, seats, level, data, setup });
  }

  /** Ask for the relay's rooms; they arrive in `rooms`. */
  list(): void {
    this.post({ t: 'list' });
  }

  /** Give an order. It takes effect on every peer in a later turn packet, not now. */
  order(o: unknown): void {
    this.post({ t: 'order', o });
  }

  leave(): void {
    this.post({ t: 'leave' });
  }

  receive(data: string): void {
    const m = JSON.parse(data) as ServerMsg;
    switch (m.t) {
      case 'joined':
        this.seat = m.seat;
        this.seats = m.seats;
        break;
      case 'lobby':
        this.taken = m.taken;
        break;
      case 'rooms':
        this.rooms = m.rooms;
        break;
      case 'start':
        this.seat = m.seat;
        this.seats = m.seats;
        this.sim = this.makeSim(m.seed, m.seats);
        break;
      case 'turn': {
        const expected = this.nextTurn + this.turns.length;
        if (m.n !== expected) throw new Error(`turn ${m.n} received, expected ${expected}`);
        this.turns.push(m);
        break;
      }
      case 'refused':
        this.refused = m.why;
        break;
      case 'desync':
        this.desync = { tick: m.tick, seats: m.seats, hashes: m.hashes };
        break;
      case 'ping':
        this.post({ t: 'pong' });
        break;
      case 'rejected':
        break;
    }
  }

  /** Turn packets received and not yet finished. A caller that sees more than one can step faster. */
  get backlog(): number {
    return this.turns.length;
  }

  /** Run one tick. Returns false, and does nothing, while the turn packet for that tick has not arrived. */
  step(): boolean {
    const turn = this.turns[0];
    if (turn === undefined || this.sim === undefined || this.desync !== undefined) return false;
    if (this.ticks % NET_TURN_TICKS === 0) {
      for (const seat of turn.drops) {
        this.sim.dropSeat(seat);
        this.dropped.push({ seat, tick: this.ticks });
      }
      for (const [seat, o] of turn.orders) this.sim.applyOrder(seat, o);
    }
    this.sim.tick();
    this.ticks += 1;
    if (this.ticks % NET_TURN_TICKS === 0) {
      this.turns.shift();
      this.nextTurn += 1;
      const hash = this.ticks % HASH_TICKS === 0 ? this.sim.hash() : undefined;
      this.post({ t: 'ack', n: turn.n, hash });
    }
    return true;
  }

  private post(m: ClientMsg): void {
    this.sink.send(JSON.stringify(m));
  }
}
