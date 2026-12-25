// Lockstep client (P8.6a; docs/spec/network.md). It owns no socket and no timer: feed it the frames from the
// relay with receive(), and call step() once per game tick. Works in Node and in the browser.
import {
  HASH_TICKS, NET_TURN_TICKS, PROTOCOL_VERSION, cleanChat, hashDue, type ClientMsg, type LobbyChoice, type RoomInfo, type ServerMsg,
} from './protocol.js';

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
  /** Everything that affects later ticks, as text from which the SimFactory makes an equal match. */
  save(): string;
}

/**
 * Makes a new match, or with `state` (from save()) one that goes on from there. It may throw for a bad `state`.
 * `choices` is what each seat chose in the lobby.
 */
export type SimFactory<S extends LockstepSim> =
  (seed: number, seats: number, state: string | undefined, choices: readonly (string | undefined)[]) => S;

/** What a player needs to take their seat back, also after the page was reloaded. */
export interface Ticket { readonly room: string; readonly token: string; readonly level?: string; readonly data?: string }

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
  /** Who sits where while the room waits, and what they chose; null is a free seat. */
  lobby: readonly (Partial<LobbyChoice> | null)[] = [];
  rooms: RoomInfo[] | undefined;
  desync: { tick: number; seats: number[]; hashes: number[] } | undefined;
  /** Seats that have left, with the tick at which the drop was applied. */
  readonly dropped: { seat: number; tick: number }[] = [];
  /** Seats whose player is gone but may still come back. */
  away: readonly number[] = [];
  /** Chat lines not yet taken; the page removes them as it shows them. */
  readonly chats: { seat: number; text: string }[] = [];
  /** Why the relay last did not take an order or a chat line. The page clears it. */
  rejected: string | undefined;
  /** Set when the match starts. */
  ticket: Ticket | undefined;
  /** The relay has not answered rejoin() yet. The match stands still. */
  rejoining = false;
  private saving = false;
  private asked: Omit<Ticket, 'token'> = { room: '' };
  private readonly turns: Extract<ServerMsg, { t: 'turn' }>[] = [];
  private nextTurn = 0;

  constructor(
    private readonly sink: ClientSink,
    private readonly makeSim: SimFactory<S>,
  ) {}

  /** Without `lobby` this player is ready at once, with the default choice. */
  join(room: string, seats: number, level?: string, data?: string, setup?: string, lobby?: Partial<LobbyChoice>): void {
    this.asked = { room, level, data };
    this.post({ t: 'join', v: PROTOCOL_VERSION, room, seats, level, data, setup, ...lobby });
  }

  /** While the room waits: what this player wants, and whether the match may start. */
  choose(choice: string, ready: boolean): void {
    this.post({ t: 'choose', choice, ready });
  }

  /**
   * Take the seat back over a new connection: the sink must send there from now on. A client that still has its
   * match goes on from where it is; a new one gets the match state from another player.
   */
  rejoin(ticket = this.ticket): void {
    if (ticket === undefined) throw new Error('no match to go back to');
    this.ticket = ticket;
    this.rejoining = true;
    this.saving = false;
    const done = this.sim === undefined ? undefined : this.nextTurn - 1;
    this.post({ t: 'rejoin', v: PROTOCOL_VERSION, ...ticket, done });
  }

  /** Ask for the relay's rooms; they arrive in `rooms`. */
  list(): void {
    this.post({ t: 'list' });
  }

  /** Give an order. It takes effect on every peer in a later turn packet, not now. */
  order(o: unknown): void {
    this.post({ t: 'order', o });
  }

  /** Say something to the room. Returns false when there is nothing to send. */
  chat(text: string): boolean {
    const clean = cleanChat(text);
    if (clean !== '') this.post({ t: 'chat', text: clean });
    return clean !== '';
  }

  /** The match is over here; the relay need not hold the seat once this player goes. */
  over(): void {
    this.post({ t: 'over' });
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
        this.lobby = m.players;
        break;
      case 'rooms':
        this.rooms = m.rooms;
        break;
      case 'start':
        this.seat = m.seat;
        this.seats = m.seats;
        this.ticket = { ...this.asked, token: m.token };
        this.sim = this.makeSim(m.seed, m.seats, undefined, m.choices.map((c) => c ?? undefined));
        break;
      case 'resume':
        this.resume(m);
        break;
      case 'save':
        this.saving = true;
        break;
      case 'away':
        this.away = m.seats;
        break;
      case 'turn': {
        const expected = this.nextTurn + this.turns.length;
        // After rejoin() the relay repeats turns that arrived before the connection broke.
        if (m.n < expected) break;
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
        this.rejected = m.why;
        break;
      case 'chat':
        this.chats.push({ seat: m.seat, text: cleanChat(m.text) });
        break;
    }
  }

  /** Turn packets received and not yet finished. A caller that sees more than one can step faster. */
  get backlog(): number {
    return this.turns.length;
  }

  private resume(m: Extract<ServerMsg, { t: 'resume' }>): void {
    this.rejoining = false;
    this.seat = m.seat;
    this.seats = m.seats;
    if (m.turns === undefined) return;
    this.sim = this.makeSim(m.seed, m.seats, m.state, m.choices.map((c) => c ?? undefined));
    this.turns.length = 0;
    this.nextTurn = m.n + 1;
    this.ticks = this.nextTurn * NET_TURN_TICKS;
    if (m.state !== undefined) this.post({ t: 'ack', n: m.n, hash: this.sim.hash() });
    // At once, so that a page does not show or sound what happened while the player was gone as if it were now.
    this.turns.push(...m.turns);
    while (this.step());
  }

  /** Run one tick. Returns false, and does nothing, while the turn packet for that tick has not arrived. */
  step(): boolean {
    const turn = this.turns[0];
    if (turn === undefined || this.sim === undefined || this.desync !== undefined || this.rejoining) return false;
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
      if (this.saving && hashDue(turn.n)) {
        this.saving = false;
        this.post({ t: 'snapshot', n: turn.n, state: this.sim.save() });
      }
      const hash = this.ticks % HASH_TICKS === 0 ? this.sim.hash() : undefined;
      this.post({ t: 'ack', n: turn.n, hash });
    }
    return true;
  }

  private post(m: ClientMsg): void {
    this.sink.send(JSON.stringify(m));
  }
}
