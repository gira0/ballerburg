// WebSocket front of the relay core (P8.6a). One Relay, one `ws` server, one poll timer.
import { WebSocketServer } from 'ws';
import { MAX_CLIENT_BYTES } from '../src/net/protocol.js';
import { Relay, type RelayOptions } from './room.js';

export interface RunningRelay {
  readonly port: number;
  readonly relay: Relay;
  close(): Promise<void>;
}

export interface ListenOptions extends Partial<RelayOptions> {
  host?: string;
  port?: number;
  pollMs?: number;
}

export function startRelay({ host = '127.0.0.1', port = 0, pollMs = 10, ...options }: ListenOptions = {}): Promise<RunningRelay> {
  const relay = new Relay(options);
  const server = new WebSocketServer({ host, port, maxPayload: MAX_CLIENT_BYTES });
  server.on('connection', (socket) => {
    const connection = relay.connect(
      { send: (data) => socket.send(data), close: () => socket.close() },
      performance.now(),
    );
    socket.on('message', (data) => connection.receive(data.toString(), performance.now()));
    socket.on('close', () => connection.closed(performance.now()));
    // An error (too large a frame, a reset) is followed by 'close'; without a listener it would end the process.
    socket.on('error', () => socket.terminate());
  });
  const timer = setInterval(() => relay.poll(performance.now()), pollMs);
  return new Promise((resolve, reject) => {
    server.once('error', (error) => {
      clearInterval(timer);
      reject(error);
    });
    server.once('listening', () => {
      const address = server.address();
      resolve({
        port: typeof address === 'object' && address !== null ? address.port : port,
        relay,
        close: () =>
          new Promise<void>((done) => {
            clearInterval(timer);
            for (const socket of server.clients) socket.terminate();
            server.close(() => done());
          }),
      });
    });
  });
}
