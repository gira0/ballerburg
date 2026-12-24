// WebSocket front of the relay core (P8.6a). One Relay, one `ws` server, one poll timer. With `root` it also
// serves the built page over HTTP (P8.6ab), so that the players need only one address. The page holds no game data.
import { createReadStream, statSync } from 'node:fs';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';
import { WebSocketServer, type WebSocket } from 'ws';
import { MAX_SNAPSHOT_BYTES } from '../src/net/protocol.js';
import { Relay, type RelayOptions } from './room.js';

export interface RunningRelay {
  readonly port: number;
  readonly relay: Relay;
  /** Open sockets, for tests that cut one. */
  sockets(): Iterable<WebSocket>;
  close(): Promise<void>;
}

export interface ListenOptions extends Partial<RelayOptions> {
  host?: string;
  port?: number;
  pollMs?: number;
  /** The built port/dist folder. Only sw.js, the files of web/ and src/**\/*.js below it are served. */
  root?: string;
}

const SERVED: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript',
  '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', // P8.7c
};

function serve(root: string | undefined, request: IncomingMessage, response: ServerResponse): void {
  const url = request.url ?? '/';
  const path = url.split('?')[0]!;
  if (path === '/') {
    response.writeHead(302, { location: '/web/lan.html' }).end();
    return;
  }
  const file = root === undefined ? undefined : resolve(root, `.${path}`);
  const type = SERVED[extname(path)];
  const inside = file !== undefined
    && (file === resolve(root!, 'sw.js') || ['web', 'src'].some((dir) => file.startsWith(resolve(root!, dir) + sep)));
  if (!inside || type === undefined || !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': type });
  createReadStream(file).pipe(response);
}

export function startRelay({ host = '127.0.0.1', port = 0, pollMs = 10, root, ...options }: ListenOptions = {}): Promise<RunningRelay> {
  const relay = new Relay(options);
  relay.restore(performance.now());
  const http = createServer((request, response) => serve(root, request, response));
  const server = new WebSocketServer({ server: http, maxPayload: MAX_SNAPSHOT_BYTES });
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
  return new Promise((listening, reject) => {
    // `ws` passes the HTTP server's errors and `listening` on.
    server.once('error', (error) => {
      clearInterval(timer);
      reject(error);
    });
    server.once('listening', () => {
      const address = http.address();
      listening({
        port: typeof address === 'object' && address !== null ? address.port : port,
        relay,
        sockets: () => server.clients,
        close: () =>
          new Promise<void>((done) => {
            clearInterval(timer);
            for (const socket of server.clients) socket.terminate();
            server.close();
            http.close(() => done());
            http.closeAllConnections();
          }),
      });
    });
    http.listen(port, host);
  });
}
