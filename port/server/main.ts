// Run the relay: `npm run build && node dist/server/main.js`, then open the printed http address in each browser.
// HOST, PORT, TURN_MS (time between turn packets, 520) and ROOMS_DIR come from the environment. Running matches are
// kept in ROOMS_DIR (by default rooms/ next to the page, never served) over a restart; ROOMS_DIR= turns that off.
// It listens on this machine only unless HOST says otherwise. There is no authentication: anyone who can
// reach it and knows a room name can take a free seat.
import { fileURLToPath } from 'node:url';
import { fileStore } from './fileStore.js';
import { startRelay } from './relay.js';

const port = Number(process.env['PORT'] ?? 8787);
const host = process.env['HOST'] ?? '127.0.0.1';
const turnMs = Number(process.env['TURN_MS'] ?? 520);
const root = fileURLToPath(new URL('../', import.meta.url));
const rooms = process.env['ROOMS_DIR'] ?? `${root}rooms`;
const store = rooms === '' ? undefined : fileStore(rooms);
const running = await startRelay({ host, port, turnMs, root, store });
console.log(`relay listening on http://${host}:${running.port}`);
