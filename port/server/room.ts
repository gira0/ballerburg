// Relay core (P8.6a, P8.6ac; docs/spec/network.md): lobby rooms, turn packets, hash comparison, dropped players and
// their return.
// It has no socket and no timer. The caller passes the time in milliseconds and calls poll() often.
// The relay runs no game logic: orders are opaque to it, it only stamps them with the sender's seat.
import { randomUUID } from 'node:crypto';
import {
  HOLD_MS,
  MAX_CLIENT_BYTES,
  MAX_NAME,
  MAX_SEATS,
  MAX_SNAPSHOT_BYTES,
  MAX_TURN_BYTES,
  MIN_SEATS,
  NET_TURN_TICKS,
  PING_MS,
  PROTOCOL_VERSION,
  TIMEOUT_MS,
  hashDue,
  type ClientMsg,
  type ServerMsg,
} from '../src/net/protocol.js';

export interface Peer {
  send(data: string): void;
  close(): void;
}

export interface RelayOptions {
  /** Time between turn packets. 8 ticks at about 15.3 ticks per second (P4.5k, unit unverified). */
  turnMs: number;
  /** Most turn packets a player may leave unacknowledged before the room waits for them. */
  maxLead: number;
  maxRooms: number;
  /** How long a broken connection's seat waits for its player; 0 drops them at once. */
  holdMs: number;
  seed: () => number;
}

const DEFAULTS: RelayOptions = {
  turnMs: 520,
  maxLead: 8,
  maxRooms: 64,
  holdMs: HOLD_MS,
  seed: () => (Math.random() * 0x100000000) >>> 0,
};

/** Turn packets kept for players who come back: more than HOLD_MS and TIMEOUT_MS need at the usual pace. */
const LOG_TURNS = 256;
const LOG_BYTES = 0x100000;

interface Session {
  readonly peer: Peer;
  room: Room | undefined;
  seat: number;
  readonly connectedAt: number;
  lastHeard: number;
  lastPing: number;
  /** Last turn acknowledged. */
  acked: number;
  /** Last time this player acknowledged a turn, or had none outstanding. */
  progressAt: number;
  /** Back in the seat, but without the match state yet. */
  waiting: boolean;
  /** Turn of the snapshot this player got. Its first acknowledgement shows whether the state is right. */
  restored: number;
  /** This player's match is over. */
  finished: boolean;
  gone: boolean;
}

interface Room {
  readonly name: string;
  readonly level: string | undefined;
  readonly data: string | undefined;
  readonly setup: string | undefined;
  readonly seats: (Session | undefined)[];
  started: boolean;
  /** A desync stops the room for good. */
  halted: boolean;
  /** Next turn number to send. */
  turn: number;
  nextTurnAt: number;
  orders: [number, unknown][];
  orderBytes: number;
  drops: number[];
  seed: number;
  /** Per seat, the secret that takes it back. */
  tokens: string[];
  /** Seats whose player may come back, with the time at which the seat is lost. */
  readonly away: Map<number, number>;
  /** The latest turn packets as sent; the last one is turn - 1. */
  readonly log: string[];
  logBytes: number;
  /** The player asked for a snapshot. */
  donor: Session | undefined;
  /** First hash reported per turn. */
  hashes: Map<number, { seat: number; hash: number }>;
}

export interface Connection {
  receive(data: string, now: number): void;
  closed(now: number): void;
}

export class Relay {
  readonly options: RelayOptions;
  private readonly sessions = new Set<Session>();
  private readonly rooms = new Map<string, Room>();

  constructor(options: Partial<RelayOptions> = {}) {
    this.options = { ...DEFAULTS, ...options };
  }

  get roomCount(): number {
    return this.rooms.size;
  }

  connect(peer: Peer, now: number): Connection {
    const s: Session = {
      peer,
      room: undefined,
      seat: -1,
      connectedAt: now,
      lastHeard: now,
      lastPing: now,
      acked: -1,
      progressAt: now,
      waiting: false,
      restored: -1,
      finished: false,
      gone: false,
    };
    this.sessions.add(s);
    return {
      receive: (data, t) => this.receive(s, data, t),
      closed: (t) => this.drop(s, t),
    };
  }

  /** Send due turn packets, ping quiet peers and drop dead or stuck ones. */
  poll(now: number): void {
    for (const s of this.sessions) {
      const silent = now - s.lastHeard;
      // A connection that never takes a seat is closed after the same time.
      if (silent >= TIMEOUT_MS || (s.room === undefined && now - s.connectedAt >= TIMEOUT_MS)) this.drop(s, now);
      else if (silent >= PING_MS && now - s.lastPing >= PING_MS) {
        s.lastPing = now;
        send(s, { t: 'ping' });
      }
    }
    for (const room of this.rooms.values()) {
      this.expire(room, now);
      this.askForState(room, now);
      this.advance(room, now);
    }
  }

  private receive(s: Session, data: string, now: number): void {
    if (s.gone) return;
    s.lastHeard = now;
    const m = parse(data, s.room?.donor === s ? MAX_SNAPSHOT_BYTES : MAX_CLIENT_BYTES);
    if (m === undefined) return this.drop(s, now);
    if (m.t === 'join') return this.join(s, m, now);
    if (m.t === 'rejoin') return this.rejoin(s, m, now);
    if (m.t === 'pong') return;
    if (m.t === 'leave') return this.drop(s, now, true);
    if (m.t === 'list') return this.list(s);
    const room = s.room;
    if (room === undefined || !room.started || room.halted || s.waiting) return;
    if (m.t === 'over') {
      s.finished = true;
      return;
    }
    if (m.t === 'snapshot') return this.handOver(room, s, m, now);
    if (m.t === 'order') {
      const bytes = Buffer.byteLength(data);
      if (room.orderBytes + bytes > MAX_TURN_BYTES) return send(s, { t: 'rejected', why: 'turn full' });
      room.orderBytes += bytes;
      room.orders.push([s.seat, m.o]);
      return;
    }
    // ack: turns are acknowledged in order, and only turns that were sent
    if (m.n !== s.acked + 1 || m.n >= room.turn) return this.drop(s, now);
    if (hashDue(m.n) && typeof m.hash !== 'number') return this.drop(s, now);
    s.acked = m.n;
    s.progressAt = now;
    const agreed = room.hashes.get(m.n)?.hash;
    if (m.n === s.restored && agreed !== undefined && agreed !== m.hash! >>> 0) {
      // The state did not survive the trip. That is this player's trouble, not the room's.
      send(s, { t: 'refused', why: 'match state differs' });
      return this.drop(s, now, true);
    }
    if (hashDue(m.n)) this.compare(room, s.seat, m.n, m.hash! >>> 0);
  }

  private compare(room: Room, seat: number, n: number, value: number): void {
    const first = room.hashes.get(n);
    if (first === undefined) {
      room.hashes.set(n, { seat, hash: value });
    } else if (first.hash !== value) {
      room.halted = true;
      broadcast(room, {
        t: 'desync',
        tick: (n + 1) * NET_TURN_TICKS,
        seats: [first.seat, seat],
        hashes: [first.hash, value],
      });
    }
    // Entries every player has passed are done with.
    const slowest = Math.min(...playing(room).map((s) => s.acked));
    for (const k of room.hashes.keys()) if (k <= slowest) room.hashes.delete(k);
  }

  private list(s: Session): void {
    send(s, {
      t: 'rooms',
      rooms: [...this.rooms.values()].map((r) => ({
        room: r.name, level: r.level, setup: r.setup, seats: r.seats.length, taken: live(r).length, running: r.started,
      })),
    });
  }

  private join(s: Session, m: Extract<ClientMsg, { t: 'join' }>, now: number): void {
    const refuse = (why: string): void => send(s, { t: 'refused', why });
    if (s.room !== undefined) return refuse('already joined');
    if (m.v !== PROTOCOL_VERSION) return refuse('protocol version');
    if (typeof m.room !== 'string' || m.room.length < 1 || m.room.length > MAX_NAME) return refuse('room name');
    const short = (v: unknown): boolean => v === undefined || (typeof v === 'string' && v.length <= MAX_NAME);
    if (!short(m.level) || !short(m.data)) return refuse('level');
    if (!short(m.setup)) return refuse('settings');
    let room = this.rooms.get(m.room);
    if (room === undefined) {
      if (!Number.isInteger(m.seats) || m.seats < MIN_SEATS || m.seats > MAX_SEATS) return refuse('seat count');
      if (this.rooms.size >= this.options.maxRooms) return refuse('server full');
      room = {
        name: m.room,
        level: m.level,
        data: m.data,
        setup: m.setup,
        seats: new Array<Session | undefined>(m.seats).fill(undefined),
        started: false,
        halted: false,
        turn: 0,
        nextTurnAt: now,
        orders: [],
        orderBytes: 0,
        drops: [],
        hashes: new Map(),
        seed: 0,
        tokens: [],
        away: new Map(),
        log: [],
        logBytes: 0,
        donor: undefined,
      };
      this.rooms.set(m.room, room);
    }
    if (room.started) return refuse('match running');
    if (m.level !== room.level) return refuse(`the room plays ${room.level ?? 'no level'}`);
    if (m.data !== room.data) return refuse('level data differs');
    if (m.setup !== room.setup) return refuse('match settings differ');
    const seat = room.seats.indexOf(undefined);
    room.seats[seat] = s;
    s.room = room;
    s.seat = seat;
    send(s, { t: 'joined', seat, seats: room.seats.length });
    if (room.seats.includes(undefined)) return waiting(room);
    room.started = true;
    room.nextTurnAt = now + this.options.turnMs;
    room.seed = this.options.seed();
    room.tokens = room.seats.map(() => randomUUID());
    for (const p of live(room)) {
      p.progressAt = now;
      send(p, { t: 'start', seat: p.seat, seats: room.seats.length, seed: room.seed, token: room.tokens[p.seat]! });
    }
  }

  /** A player of a running match is back, perhaps before the relay noticed that the old connection is dead. */
  private rejoin(s: Session, m: Extract<ClientMsg, { t: 'rejoin' }>, now: number): void {
    const refuse = (why: string): void => send(s, { t: 'refused', why });
    if (s.room !== undefined) return refuse('already joined');
    if (m.v !== PROTOCOL_VERSION) return refuse('protocol version');
    const room = this.rooms.get(m.room);
    const seat = room?.tokens.indexOf(m.token) ?? -1;
    // One answer for a room that is gone and a wrong token.
    if (room === undefined || seat < 0) return refuse('no such seat');
    if (room.halted) return refuse('match stopped');
    if (m.level !== room.level || m.data !== room.data) return refuse('level data differs');
    const old = room.seats[seat];
    if (old !== undefined) {
      send(old, { t: 'refused', why: 'joined again elsewhere' });
      this.detach(old);
    }
    room.away.delete(seat);
    room.seats[seat] = s;
    s.room = room;
    s.seat = seat;
    s.progressAt = now;
    const { done } = m;
    if (done !== undefined && Number.isInteger(done) && done < room.turn && done + 1 >= room.turn - room.log.length) {
      this.resume(room, s, done, done);
    } else {
      s.waiting = true;
    }
    tellAway(room);
  }

  /** Lets a player go on after turn `n`: the turns since then follow at once. */
  private resume(room: Room, s: Session, n: number, acked: number, state?: string): void {
    s.waiting = false;
    s.acked = acked;
    send(s, { t: 'resume', seat: s.seat, seats: room.seats.length, seed: room.seed, n, state });
    for (const turn of room.log.slice(room.log.length - (room.turn - 1 - n))) s.peer.send(turn);
  }

  /** The donor's match state goes to everybody who waits for one. */
  private handOver(room: Room, s: Session, m: Extract<ClientMsg, { t: 'snapshot' }>, now: number): void {
    // It is taken at the end of a turn with a hash and sent before that turn's acknowledgement.
    if (room.donor !== s || m.n !== s.acked + 1 || m.n >= room.turn || !hashDue(m.n)) return this.drop(s, now);
    room.donor = undefined;
    for (const p of live(room)) {
      if (!p.waiting) continue;
      p.restored = m.n;
      p.progressAt = now;
      // The new player acknowledges turn n itself, with the hash of what it made of the state.
      this.resume(room, p, m.n, m.n - 1, m.state);
    }
  }

  /** Seats that nobody took back in time are lost. */
  private expire(room: Room, now: number): void {
    for (const [seat, until] of room.away) if (now >= until) this.lose(room, seat);
  }

  /** The seat is out for good. The drop travels in the turn stream, so every peer applies it at the same tick. */
  private lose(room: Room, seat: number): void {
    room.away.delete(seat);
    room.tokens[seat] = '';
    room.drops.push(seat);
    if (live(room).length === 0 && room.away.size === 0) this.rooms.delete(room.name);
    else tellAway(room);
  }

  private askForState(room: Room, now: number): void {
    const waiting = live(room).filter((s) => s.waiting);
    if (waiting.length === 0 || room.halted) return;
    const able = playing(room);
    if (able.length > 0) {
      if (room.donor !== undefined && able.includes(room.donor)) return;
      // The one who is furthest is the least likely to be in trouble.
      room.donor = able.reduce((a, b) => (b.acked > a.acked ? b : a));
      send(room.donor, { t: 'save' });
    } else if (room.away.size === 0) {
      // Nobody is left who has the match, and nobody can come back with it.
      for (const s of waiting) {
        send(s, { t: 'refused', why: 'nobody has the match any more' });
        this.drop(s, now, true);
      }
    }
  }

  private advance(room: Room, now: number): void {
    if (!room.started || room.halted) return;
    for (const s of playing(room)) {
      if (s.acked === room.turn - 1) s.progressAt = now;
      // A peer that answers pings but never gets on with the match would hold the room for ever.
      else if (now - s.progressAt >= TIMEOUT_MS) this.drop(s, now);
    }
    if (now < room.nextTurnAt) return;
    const players = playing(room);
    if (players.length === 0) return;
    if (players.some((s) => room.turn - 1 - s.acked >= this.options.maxLead)) return;
    const packet = JSON.stringify({ t: 'turn', n: room.turn, drops: room.drops, orders: room.orders } satisfies ServerMsg);
    for (const s of players) s.peer.send(packet);
    room.log.push(packet);
    room.logBytes += packet.length;
    while (room.log.length > LOG_TURNS || room.logBytes > LOG_BYTES) room.logBytes -= room.log.shift()!.length;
    room.turn += 1;
    room.orders = [];
    room.orderBytes = 0;
    room.drops = [];
    // Keep the pace, but do not send a burst after a wait.
    room.nextTurnAt = Math.max(room.nextTurnAt + this.options.turnMs, now);
  }

  /** Ends a connection. `forGood` also gives up the seat of a running match; else the player may come back. */
  private drop(s: Session, now: number, forGood = false): void {
    if (s.gone) return;
    this.detach(s);
    const { room } = s;
    if (room === undefined) return;
    if (!room.started) {
      if (live(room).length === 0) this.rooms.delete(room.name);
      else waiting(room);
    } else if (forGood || s.finished || room.halted || this.options.holdMs <= 0) {
      this.lose(room, s.seat);
    } else {
      room.away.set(s.seat, now + this.options.holdMs);
      tellAway(room);
    }
  }

  private detach(s: Session): void {
    s.gone = true;
    this.sessions.delete(s);
    if (s.room !== undefined) s.room.seats[s.seat] = undefined;
    s.peer.close();
  }
}

function waiting(room: Room): void {
  broadcast(room, { t: 'lobby', taken: live(room).length, seats: room.seats.length });
}

function tellAway(room: Room): void {
  broadcast(room, { t: 'away', seats: [...room.away.keys()].sort() });
}

/** The connected players that have the match state. */
function playing(room: Room): Session[] {
  return live(room).filter((s) => !s.waiting);
}

function live(room: Room): Session[] {
  return room.seats.filter((s): s is Session => s !== undefined);
}

function send(s: Session, m: ServerMsg): void {
  s.peer.send(JSON.stringify(m));
}

function broadcast(room: Room, m: ServerMsg): void {
  const data = JSON.stringify(m);
  for (const s of live(room)) s.peer.send(data);
}

/** A well-formed client message, or undefined. */
function parse(data: string, maxBytes: number): ClientMsg | undefined {
  if (Buffer.byteLength(data) > maxBytes) return undefined;
  let m: unknown;
  try {
    m = JSON.parse(data);
  } catch {
    return undefined;
  }
  if (typeof m !== 'object' || m === null) return undefined;
  const msg = m as ClientMsg;
  switch (msg.t) {
    case 'join':
    case 'pong':
    case 'over':
    case 'list':
    case 'leave':
      return msg;
    case 'rejoin':
      return typeof msg.room === 'string' && typeof msg.token === 'string' && msg.token !== '' ? msg : undefined;
    case 'snapshot':
      return Number.isInteger(msg.n) && typeof msg.state === 'string' ? msg : undefined;
    case 'order':
      return msg.o === undefined ? undefined : msg;
    case 'ack':
      return Number.isInteger(msg.n) ? msg : undefined;
    default:
      return undefined;
  }
}
