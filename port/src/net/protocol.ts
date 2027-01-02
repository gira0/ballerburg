// Wire protocol of the port's multiplayer (P8.6a; docs/spec/network.md). JSON text frames over WebSocket.
// The model follows the original LAN game (notes/P6.5-lan-messages.md): clients send orders, one sequencer
// collects them and sends a turn packet every 8 ticks, and every peer runs them at the same tick. The port
// sends one every 2 ticks, so that orders take effect sooner (P8.6am). In the
// port the sequencer is a relay server, not one of the players. The bytes are the port's own, not the EXE's.
// Used by the server (port/server/) and by clients; no Node or DOM APIs here.

export const PROTOCOL_VERSION = 9;
/** Ticks covered by one turn packet. The original's is 8 (DAT_0052F078, P6.5 section 4): half a second per order. */
export const NET_TURN_TICKS = 2;
/** Clients report a state hash every this many ticks (the original sends castle status every 0x20 ticks). */
export const HASH_TICKS = 0x20;
export const MIN_SEATS = 2;
export const MAX_SEATS = 4;
/** A peer silent for this long is pinged (the original's 0x0C ping, 2000 ms). */
export const PING_MS = 2000;
/** A peer silent for this long is dropped (DAT_0052F080 = 20000 ms). */
export const TIMEOUT_MS = 20000;
/** Most order bytes in one turn packet (the original's turn buffer cap, 0xFF00). */
export const MAX_TURN_BYTES = 0xff00;
/** Most bytes in one client message. Orders are small (the original records are 12 to 28 bytes). */
export const MAX_CLIENT_BYTES = 1024;
/** Most bytes in the one message that carries a match state. The relay takes it only from the player it asked. */
export const MAX_SNAPSHOT_BYTES = 0x100000;
/** How long the seat of a player whose connection broke stays free for them to come back. */
export const HOLD_MS = 60000;
/** The relay pings a player it does not hear for PING_MS, so a player who hears nothing for this long has lost it. */
export const QUIET_MS = 8000;
/** A match that nobody is connected to is kept this long, so that everybody can reload or the relay can restart. */
export const EMPTY_HOLD_MS = 600000;
/** The relay asks for a match state every this many turns (33 s), so that it can bring anybody back by itself. */
export const SNAPSHOT_TURNS = 512 / NET_TURN_TICKS;
/** Longest chat line, in UTF-16 units (the original's text messages end at 254 bytes, P6.5). */
export const MAX_CHAT = 200;
/** A player may send this many chat lines in CHAT_WINDOW_MS. */
export const CHAT_BURST = 5;
export const CHAT_WINDOW_MS = 5000;

/**
 * A chat line as it may be shown: one line, no control or text-direction characters, no lone surrogates, at most
 * MAX_CHAT units. Empty when nothing is left. Sender and relay both use it; pages show the result as text only.
 */
export function cleanChat(text: unknown): string {
  if (typeof text !== 'string') return '';
  const plain = text.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\p{Surrogate}/gu, '').trim();
  return plain.slice(0, MAX_CHAT).replace(/\p{Surrogate}/gu, '').trim();
}

export interface RoomInfo {
  room: string;
  level?: string;
  setup?: string;
  seats: number;
  taken: number;
  running: boolean;
}

/** Longest room name, level id and data fingerprint. */
export const MAX_NAME = 32;
/** A room whose name starts with this is joined by its invite link only: it is not in the room list (P8.6al). */
export const PRIVATE_ROOM = '~';

/** `choice` is a player's realm and team (net/choice.ts), opaque to the relay. The match starts when everybody is ready. */
export interface LobbyChoice { choice: string; ready: boolean }

export type ClientMsg =
  /** `level`, `data` (a fingerprint of the player's files) and `setup` (net/setup.ts) must equal the room's. */
  | { t: 'join'; v: number; room: string; seats: number; level?: string; data?: string; setup?: string } & Partial<LobbyChoice>
  /** While the room waits: what this player wants in the match, and whether it may start. */
  | { t: 'choose' } & LobbyChoice
  /**
   * Take a seat of a running match back. `token` is the one from `start`. `done` is the last turn this player has
   * simulated; without it (the page was reloaded) the match state comes from another player.
   */
  | { t: 'rejoin'; v: number; room: string; token: string; level?: string; data?: string; done?: number }
  /** The match state after turn `n`, for a player who comes back. Only as an answer to `save`. */
  | { t: 'snapshot'; n: number; state: string }
  /** Ask for the rooms of the relay. */
  | { t: 'list' }
  | { t: 'order'; o: unknown }
  /** A line for everybody in the room, also while it waits for players. It is not part of the match. */
  | { t: 'chat'; text: string }
  /** Turn `n` has been simulated. `hash` is required when the turn ends on a HASH_TICKS boundary. */
  | { t: 'ack'; n: number; hash?: number }
  | { t: 'pong' }
  /** This player's match is over: when the connection ends, the seat need not be held. */
  | { t: 'over' }
  | { t: 'leave' };

/** Why a waiting guest is sent away when the room's creator goes. */
export const HOST_LEFT = 'the host left the game';

export type ServerMsg =
  | { t: 'joined'; seat: number; seats: number }
  /** Sent to a waiting room when somebody comes, goes or chooses. `players` has one entry per seat, null for a free one. */
  | { t: 'lobby'; taken: number; seats: number; players: (Partial<LobbyChoice> | null)[] }
  | { t: 'rooms'; rooms: RoomInfo[] }
  | { t: 'refused'; why: string }
  /** `token` is this player's secret for `rejoin`. `choices` has one entry per seat, null when the player chose nothing. */
  | { t: 'start'; seat: number; seats: number; seed: number; token: string; choices: (string | null)[] }
  /**
   * The answer to `rejoin`. Without `turns`, this player's own match is good up to turn `n` and turn n + 1 follows as
   * usual. With `turns`, the player makes the match anew, from `state` (after turn `n`) or without it from the start
   * (`n` is -1), and runs those turns at once.
   */
  | { t: 'resume'; seat: number; seats: number; seed: number; choices: (string | null)[]; n: number; state?: string; turns?: TurnMsg[] }
  | { t: 'chat'; seat: number; text: string }
  /** Send a `snapshot` at the end of the next turn with a hash. */
  | { t: 'save' }
  /** All seats whose player is gone but may still come back. */
  | { t: 'away'; seats: number[] }
  | TurnMsg
  | { t: 'rejected'; why: string }
  | { t: 'desync'; tick: number; seats: number[]; hashes: number[] }
  | { t: 'ping' };

/** Turn `n` starts at tick n * NET_TURN_TICKS. Apply `drops`, then `orders` in this order, then run those ticks. */
export interface TurnMsg { t: 'turn'; n: number; drops: number[]; orders: [seat: number, order: unknown][] }

/** True when the turn `n` ends on a tick where clients report a hash. */
export function hashDue(n: number): boolean {
  return ((n + 1) * NET_TURN_TICKS) % HASH_TICKS === 0;
}
