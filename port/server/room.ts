// Relay core (P8.6a; docs/spec/network.md): lobby rooms, turn packets, hash comparison and dropped players.
// It has no socket and no timer. The caller passes the time in milliseconds and calls poll() often.
// The relay runs no game logic: orders are opaque to it, it only stamps them with the sender's seat.
import {
  MAX_CLIENT_BYTES,
  MAX_NAME,
  MAX_SEATS,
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
  seed: () => number;
}

const DEFAULTS: RelayOptions = {
  turnMs: 520,
  maxLead: 8,
  maxRooms: 64,
  seed: () => (Math.random() * 0x100000000) >>> 0,
};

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
    for (const room of this.rooms.values()) this.advance(room, now);
  }

  private receive(s: Session, data: string, now: number): void {
    if (s.gone) return;
    s.lastHeard = now;
    const m = parse(data);
    if (m === undefined) return this.drop(s, now);
    if (m.t === 'join') return this.join(s, m, now);
    if (m.t === 'pong') return;
    if (m.t === 'leave') return this.drop(s, now);
    if (m.t === 'list') return this.list(s);
    const room = s.room;
    if (room === undefined || !room.started || room.halted) return;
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
    const slowest = Math.min(...live(room).map((s) => s.acked));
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
    const seed = this.options.seed();
    for (const p of live(room)) {
      p.progressAt = now;
      send(p, { t: 'start', seat: p.seat, seats: room.seats.length, seed });
    }
  }

  private advance(room: Room, now: number): void {
    if (!room.started || room.halted) return;
    for (const s of live(room)) {
      if (s.acked === room.turn - 1) s.progressAt = now;
      // A peer that answers pings but never gets on with the match would hold the room for ever.
      else if (now - s.progressAt >= TIMEOUT_MS) this.drop(s, now);
    }
    if (now < room.nextTurnAt) return;
    const players = live(room);
    if (players.length === 0) return;
    if (players.some((s) => room.turn - 1 - s.acked >= this.options.maxLead)) return;
    broadcast(room, { t: 'turn', n: room.turn, drops: room.drops, orders: room.orders });
    room.turn += 1;
    room.orders = [];
    room.orderBytes = 0;
    room.drops = [];
    // Keep the pace, but do not send a burst after a wait.
    room.nextTurnAt = Math.max(room.nextTurnAt + this.options.turnMs, now);
  }

  private drop(s: Session, now: number): void {
    if (s.gone) return;
    s.gone = true;
    this.sessions.delete(s);
    const room = s.room;
    if (room !== undefined) {
      room.seats[s.seat] = undefined;
      // In a running match the drop travels in the turn stream, so every peer applies it at the same tick.
      if (room.started) room.drops.push(s.seat);
      if (live(room).length === 0) this.rooms.delete(room.name);
      else if (!room.started) waiting(room);
    }
    s.peer.close();
  }
}

function waiting(room: Room): void {
  broadcast(room, { t: 'lobby', taken: live(room).length, seats: room.seats.length });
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
function parse(data: string): ClientMsg | undefined {
  if (Buffer.byteLength(data) > MAX_CLIENT_BYTES) return undefined;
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
    case 'list':
    case 'leave':
      return msg;
    case 'order':
      return msg.o === undefined ? undefined : msg;
    case 'ack':
      return Number.isInteger(msg.n) ? msg : undefined;
    default:
      return undefined;
  }
}
