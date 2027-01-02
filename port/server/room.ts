// Relay core (P8.6a, P8.6ac, P8.6ag; docs/spec/network.md): lobby rooms, chat, turn packets, hash comparison, dropped
// players and their return. It keeps a recent match state from one player and the turns since, so that it can bring
// anybody back, and with a RoomStore it keeps running matches over a restart.
// It has no socket, timer or file of its own. The caller passes the time in milliseconds and calls poll() often.
// The relay runs no game logic: orders and states are opaque to it, it only stamps orders with the sender's seat.
import {
  CHAT_BURST,
  CHAT_WINDOW_MS,
  EMPTY_HOLD_MS,
  HOLD_MS,
  HOST_LEFT,
  MAX_CLIENT_BYTES,
  MAX_NAME,
  MAX_SEATS,
  MAX_SNAPSHOT_BYTES,
  MAX_TURN_BYTES,
  MIN_SEATS,
  NET_TURN_TICKS,
  PING_MS,
  PRIVATE_ROOM,
  PROTOCOL_VERSION,
  SNAPSHOT_TURNS,
  TIMEOUT_MS,
  cleanChat,
  hashDue,
  type ClientMsg,
  type ServerMsg,
  type TurnMsg,
} from '../src/net/protocol.js';

export interface Peer {
  send(data: string): void;
  close(): void;
}

export interface RelayOptions {
  /** Time between turn packets: NET_TURN_TICKS at about 15.3 ticks per second (P4.5k, unit unverified). */
  turnMs: number;
  /** Most turn packets a player may leave unacknowledged before the room waits for them. */
  maxLead: number;
  maxRooms: number;
  /** How long a broken connection's seat waits for its player; 0 drops them at once. */
  holdMs: number;
  /** How long a match with nobody connected is kept. */
  emptyHoldMs: number;
  /** Turns between two match states that the relay asks a player for. */
  snapshotTurns: number;
  seed: () => number;
  /** Where running matches are kept over a restart. */
  store?: RoomStore;
}

/** A running match, as a list of records: one 'room', then what happened to it. */
export type RoomRecord =
  | { k: 'room'; name: string; level?: string; data?: string; setup?: string; seed: number; tokens: string[]; choices?: (string | null)[] }
  | { k: 'state'; n: number; hash: number; state: string }
  | { k: 'turn'; turn: TurnMsg }
  | { k: 'lost'; seat: number };

export interface RoomStore {
  /** Replaces the room's records. */
  write(room: string, records: readonly RoomRecord[]): void;
  append(room: string, record: RoomRecord): void;
  remove(room: string): void;
  /** The records of every room. */
  load(): RoomRecord[][];
}

const DEFAULTS: RelayOptions = {
  turnMs: 65 * NET_TURN_TICKS,
  maxLead: 64 / NET_TURN_TICKS,
  maxRooms: 64,
  holdMs: HOLD_MS,
  emptyHoldMs: EMPTY_HOLD_MS,
  snapshotTurns: SNAPSHOT_TURNS,
  seed: () => (Math.random() * 0x100000000) >>> 0,
};

/** Turn packets kept for players who come back with their match: more than HOLD_MS and TIMEOUT_MS need. */
const LOG_TURNS = 2048 / NET_TURN_TICKS;
const LOG_BYTES = 0x100000;
/** Turns that no match state covers are kept up to these limits, in case no player ever sends one. */
const MAX_LOG_TURNS = 8 * LOG_TURNS;
const MAX_LOG_BYTES = 4 * LOG_BYTES;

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
  /** Times of the latest chat lines. */
  chats: number[];
  /** Turn of the snapshot this player got. Its first acknowledgement shows whether the state is right. */
  restored: number;
  /** What this player wants in the match, passed on to everybody. */
  choice: string | undefined;
  /** The match may start for this player. */
  ready: boolean;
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
  /** Per seat, what the player chose in the lobby. */
  choices: (string | null)[];
  /** Seats whose player may come back, with the time at which the seat is lost. */
  readonly away: Map<number, number>;
  /** The latest turn packets as sent; the last one is turn - 1. */
  readonly log: string[];
  logBytes: number;
  /** The player asked for a snapshot. */
  donor: Session | undefined;
  /** The donor's state, until its acknowledgement brings the hash. */
  pending: { n: number; state: string } | undefined;
  /** The latest match state with its hash. The turns after it are all in the log. */
  snapshot: { n: number; hash: number; state: string } | undefined;
  /** Turns are missing for a restore, so nothing is stored until the next match state. */
  unstored: boolean;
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
      chats: [],
      restored: -1,
      choice: undefined,
      ready: true,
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
      this.askForState(room);
      this.advance(room, now);
    }
  }

  private receive(s: Session, data: string, now: number): void {
    if (s.gone) return;
    s.lastHeard = now;
    const m = parse(data, s.room?.donor === s ? MAX_SNAPSHOT_BYTES : MAX_CLIENT_BYTES);
    if (m === undefined) return this.drop(s, now);
    if (m.t === 'join') return this.join(s, m, now);
    if (m.t === 'choose') return this.choose(s, m, now);
    if (m.t === 'rejoin') return this.rejoin(s, m, now);
    if (m.t === 'pong') return;
    if (m.t === 'leave') return this.drop(s, now, true);
    if (m.t === 'list') return this.list(s);
    if (m.t === 'chat') return this.chat(s, m.text, now);
    const room = s.room;
    if (room === undefined || !room.started || room.halted) return;
    if (m.t === 'over') {
      s.finished = true;
      return;
    }
    if (m.t === 'snapshot') {
      // It is taken at the end of a turn with a hash and sent before that turn's acknowledgement.
      if (room.donor !== s || room.pending || m.n !== s.acked + 1 || m.n >= room.turn || !hashDue(m.n)) {
        return this.drop(s, now);
      }
      room.pending = { n: m.n, state: m.state };
      return;
    }
    if (m.t === 'order') {
      const bytes = byteLength(data);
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
    if (room.donor === s && room.pending?.n === m.n && !room.halted) {
      room.snapshot = { ...room.pending, hash: m.hash! >>> 0 };
      room.pending = undefined;
      room.donor = undefined;
      this.save(room);
    }
  }

  private chat(s: Session, text: unknown, now: number): void {
    const clean = cleanChat(text);
    if (s.room === undefined || clean === '') return;
    s.chats = s.chats.filter((t) => now - t < CHAT_WINDOW_MS);
    if (s.chats.length >= CHAT_BURST) return send(s, { t: 'rejected', why: 'too many messages' });
    s.chats.push(now);
    broadcast(s.room, { t: 'chat', seat: s.seat, text: clean });
  }

  private compare(room: Room, seat: number, n: number, value: number): void {
    const first = room.hashes.get(n);
    if (first === undefined) {
      room.hashes.set(n, { seat, hash: value });
    } else if (first.hash !== value) {
      room.halted = true;
      this.options.store?.remove(room.name);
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
      rooms: [...this.rooms.values()].filter((r) => !r.name.startsWith(PRIVATE_ROOM)).map((r) => ({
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
    if (!short(m.choice)) return refuse('choice');
    let room = this.rooms.get(m.room);
    if (room === undefined) {
      if (!Number.isInteger(m.seats) || m.seats < MIN_SEATS || m.seats > MAX_SEATS) return refuse('seat count');
      if (this.rooms.size >= this.options.maxRooms) return refuse('server full');
      room = emptyRoom(m.room, m.seats, m, now);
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
    s.choice = m.choice;
    s.ready = m.ready !== false;
    send(s, { t: 'joined', seat, seats: room.seats.length });
    this.startOrWait(room, now);
  }

  private choose(s: Session, m: Extract<ClientMsg, { t: 'choose' }>, now: number): void {
    // One that crossed the start of the match on its way comes too late.
    if (s.room === undefined || s.room.started) return;
    s.choice = m.choice;
    s.ready = m.ready;
    this.startOrWait(s.room, now);
  }

  /** Starts the match once every seat is taken and everybody is ready. */
  private startOrWait(room: Room, now: number): void {
    if (room.seats.some((p) => !p?.ready)) return waiting(room);
    room.started = true;
    room.nextTurnAt = now + this.options.turnMs;
    room.seed = this.options.seed();
    room.tokens = room.seats.map(() => crypto.randomUUID());
    room.choices = room.seats.map((p) => p!.choice ?? null);
    this.save(room);
    for (const p of live(room)) {
      p.progressAt = now;
      send(p, { t: 'start', seat: p.seat, seats: room.seats.length, seed: room.seed, token: room.tokens[p.seat]!, choices: room.choices });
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
    const { done } = m;
    const first = room.turn - room.log.length;
    const own = done !== undefined && Number.isInteger(done) && done < room.turn && done + 1 >= first;
    if (!own && room.snapshot === undefined && first > 0) return refuse('the match cannot be restored');
    // The first one back in an empty room: the others now have the usual time to follow.
    if (live(room).length === 0) {
      for (const [other, until] of room.away) room.away.set(other, Math.min(until, now + this.options.holdMs));
    }
    room.away.delete(seat);
    room.seats[seat] = s;
    s.room = room;
    s.seat = seat;
    s.progressAt = now;
    const start = { t: 'resume', seat, seats: room.seats.length, seed: room.seed, choices: room.choices } as const;
    if (own) {
      s.acked = done;
      send(s, { ...start, n: done });
      for (const turn of room.log.slice(done + 1 - first)) s.peer.send(turn);
    } else {
      const from = room.snapshot;
      const n = from?.n ?? -1;
      if (from) {
        // The new player acknowledges turn n itself, with the hash of what it made of the state.
        if (!room.hashes.has(n)) room.hashes.set(n, { seat, hash: from.hash });
        s.restored = n;
      }
      s.acked = from ? n - 1 : -1;
      const turns = room.log.slice(n + 1 - first).map((t) => JSON.parse(t) as TurnMsg);
      send(s, { ...start, n, state: from?.state, turns });
    }
    tellAway(room);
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
    if (live(room).length === 0 && room.away.size === 0) {
      this.rooms.delete(room.name);
      this.options.store?.remove(room.name);
    } else {
      if (!room.halted && !room.unstored) this.options.store?.append(room.name, { k: 'lost', seat });
      tellAway(room);
    }
  }

  /** A new match state is due: ask the player who is furthest, who is the least likely to be in trouble. */
  private askForState(room: Room): void {
    if (!room.started || room.halted || room.turn - 1 - (room.snapshot?.n ?? -1) < this.options.snapshotTurns) return;
    const able = live(room);
    if (able.length === 0 || (room.donor !== undefined && able.includes(room.donor))) return;
    room.pending = undefined;
    room.donor = able.reduce((a, b) => (b.acked > a.acked ? b : a));
    send(room.donor, { t: 'save' });
  }

  /** Everything needed to go on with the match later. */
  private save(room: Room): void {
    const { store } = this.options;
    if (!store) return;
    const { name, level, data, setup, seed, tokens, choices, snapshot, log } = room;
    const records: RoomRecord[] = [{ k: 'room', name, level, data, setup, seed, tokens, choices }];
    if (snapshot) {
      records.push({ k: 'state', ...snapshot });
      for (const t of log.slice(snapshot.n + 1 - (room.turn - log.length))) {
        records.push({ k: 'turn', turn: JSON.parse(t) as TurnMsg });
      }
    }
    for (const seat of room.drops) records.push({ k: 'lost', seat });
    room.unstored = false;
    store.write(name, records);
  }

  /** Brings the stored matches back after a restart. Every seat waits for its player. */
  restore(now: number): void {
    for (const records of this.options.store?.load() ?? []) {
      const head = records[0];
      if (head?.k !== 'room' || this.rooms.has(head.name)) continue;
      const room = emptyRoom(head.name, head.tokens.length, head, now);
      room.started = true;
      room.seed = head.seed;
      room.tokens = [...head.tokens];
      room.choices = head.choices ?? head.tokens.map(() => null); // stored by an older relay
      for (const r of records) {
        if (r.k === 'state') {
          room.snapshot = { n: r.n, hash: r.hash, state: r.state };
          room.turn = r.n + 1;
        } else if (r.k === 'turn') {
          const packet = JSON.stringify(r.turn);
          room.log.push(packet);
          room.logBytes += packet.length;
          room.turn = r.turn.n + 1;
          room.drops = []; // they were in this turn
        } else if (r.k === 'lost') {
          room.tokens[r.seat] = '';
          room.drops.push(r.seat);
        }
      }
      room.tokens.forEach((token, seat) => {
        if (token !== '') room.away.set(seat, now + this.options.emptyHoldMs);
      });
      if (room.away.size > 0) this.rooms.set(room.name, room);
      else this.options.store?.remove(room.name);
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
    const turn: TurnMsg = { t: 'turn', n: room.turn, drops: room.drops, orders: room.orders };
    const packet = JSON.stringify(turn);
    // Stored before it is sent: no player may be ahead of what a restarted relay knows.
    if (!room.unstored) this.options.store?.append(room.name, { k: 'turn', turn });
    for (const s of players) s.peer.send(packet);
    room.log.push(packet);
    room.logBytes += packet.length;
    room.turn += 1;
    if (!trimLog(room) && !room.unstored) {
      // Without a state the file would only grow, and could not bring the match back anyway.
      room.unstored = true;
      this.options.store?.remove(room.name);
    }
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
      // The room is its creator's (seat 0): when they go, the others are told and let go.
      if (s.seat === 0) {
        for (const other of live(room)) {
          send(other, { t: 'refused', why: HOST_LEFT });
          this.detach(other);
        }
      }
      if (live(room).length === 0) this.rooms.delete(room.name);
      else waiting(room);
    } else if (forGood || s.finished || room.halted || this.options.holdMs <= 0) {
      this.lose(room, s.seat);
    } else {
      room.away.set(s.seat, now + this.options.holdMs);
      if (live(room).length === 0) {
        for (const seat of room.away.keys()) room.away.set(seat, now + this.options.emptyHoldMs);
      }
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

function emptyRoom(
  name: string, seats: number, of: { level?: string; data?: string; setup?: string }, now: number,
): Room {
  return {
    name,
    level: of.level,
    data: of.data,
    setup: of.setup,
    seats: new Array<Session | undefined>(seats).fill(undefined),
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
    choices: [],
    away: new Map(),
    log: [],
    logBytes: 0,
    donor: undefined,
    pending: undefined,
    snapshot: undefined,
    unstored: false,
  };
}

/**
 * Drops old turns, but none that the match state does not cover until the hard limits. False when such a turn had to
 * go: the match cannot be restored until the next state.
 */
function trimLog(room: Room): boolean {
  const { log } = room;
  const covered = (): boolean => room.turn - log.length <= (room.snapshot?.n ?? -1);
  let whole = true;
  while (((log.length > LOG_TURNS || room.logBytes > LOG_BYTES) && covered())
    || log.length > MAX_LOG_TURNS || room.logBytes > MAX_LOG_BYTES) {
    whole &&= covered();
    room.logBytes -= log.shift()!.length;
  }
  return whole;
}

function waiting(room: Room): void {
  broadcast(room, {
    t: 'lobby', taken: live(room).length, seats: room.seats.length,
    players: room.seats.map((s) => (s ? { choice: s.choice, ready: s.ready } : null)),
  });
}

function tellAway(room: Room): void {
  broadcast(room, { t: 'away', seats: [...room.away.keys()].sort() });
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

const encoder = new TextEncoder();
const byteLength = (data: string): number => encoder.encode(data).length;

/** A well-formed client message, or undefined. */
function parse(data: string, maxBytes: number): ClientMsg | undefined {
  if (byteLength(data) > maxBytes) return undefined;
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
    case 'choose':
      return typeof msg.choice === 'string' && msg.choice.length <= MAX_NAME && typeof msg.ready === 'boolean' ? msg : undefined;
    case 'chat':
      return typeof msg.text === 'string' ? msg : undefined;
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
