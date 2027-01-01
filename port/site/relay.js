// The network relay (server/room.ts, docs/spec/network.md) as a Durable Object: the same core as the Node server
// server/relay.ts. One object holds every room, so the room list and the protocol are the same. While a connection is
// open the object stays in memory; after a deployment or an eviction the running matches come back from its storage.
// The relay core is the compiled one: `tsc` first.
import { Relay } from '../dist/server/room.js';
import { EMPTY_HOLD_MS, MAX_SNAPSHOT_BYTES } from '../dist/src/net/protocol.js';
import { sqlStore } from './store.js';

const POLL_MS = 20;

export class RelayObject {
  constructor(ctx, env) {
    const turnMs = Number(env.TURN_MS) || undefined; // only the checks set it
    const store = sqlStore(ctx.storage.sql, EMPTY_HOLD_MS);
    this.relay = new Relay({ store, ...(turnMs && { turnMs }) });
    this.relay.restore(Date.now());
    this.open = 0;
    this.timer = undefined;
  }

  /** The worker has checked the login and that this asks for a WebSocket. */
  fetch() {
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    this.open += 1;
    const connection = this.relay.connect({ send: (data) => socket.send(data), close: () => socket.close() }, Date.now());
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      this.open -= 1;
      connection.closed(Date.now());
    };
    socket.addEventListener('message', ({ data }) => {
      if (typeof data !== 'string' || data.length > MAX_SNAPSHOT_BYTES) return socket.close(1009);
      connection.receive(data, Date.now());
    });
    socket.addEventListener('close', () => {
      socket.close(); // completes the closing handshake
      end();
    });
    socket.addEventListener('error', end);
    this.timer ??= setInterval(() => this.poll(), POLL_MS);
    return new Response(null, { status: 101, webSocket: client });
  }

  poll() {
    this.relay.poll(Date.now());
    if (this.open === 0 && this.relay.roomCount === 0) {
      clearInterval(this.timer);
      this.timer = undefined;
    }
  }
}
