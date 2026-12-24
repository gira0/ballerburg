// Wire protocol of the port's multiplayer (P8.6a; docs/spec/network.md). JSON text frames over WebSocket.
// The model follows the original LAN game (notes/P6.5-lan-messages.md): clients send orders, one sequencer
// collects them and sends a turn packet every 8 ticks, and every peer runs them at the same tick. In the
// port the sequencer is a relay server, not one of the players. The bytes are the port's own, not the EXE's.
// Used by the server (port/server/) and by clients; no Node or DOM APIs here.

export const PROTOCOL_VERSION = 1;
/** Ticks covered by one turn packet (DAT_0052F078 = 8, P6.5 section 4). */
export const NET_TURN_TICKS = 8;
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

export type ClientMsg =
  | { t: 'join'; v: number; room: string; seats: number }
  | { t: 'order'; o: unknown }
  /** Turn `n` has been simulated. `hash` is required when the turn ends on a HASH_TICKS boundary. */
  | { t: 'ack'; n: number; hash?: number }
  | { t: 'pong' }
  | { t: 'leave' };

export type ServerMsg =
  | { t: 'joined'; seat: number; seats: number }
  | { t: 'refused'; why: string }
  | { t: 'start'; seat: number; seats: number; seed: number }
  /** Turn `n` starts at tick n * 8. Apply `drops`, then `orders` in this order, then run 8 ticks. */
  | { t: 'turn'; n: number; drops: number[]; orders: [seat: number, order: unknown][] }
  | { t: 'rejected'; why: string }
  | { t: 'desync'; tick: number; seats: number[]; hashes: number[] }
  | { t: 'ping' };

/** True when the turn `n` ends on a tick where clients report a hash. */
export function hashDue(n: number): boolean {
  return ((n + 1) * NET_TURN_TICKS) % HASH_TICKS === 0;
}
