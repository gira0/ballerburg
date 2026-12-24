// Run the relay: `npm run build && node dist/server/main.js`. HOST and PORT come from the environment.
// It listens on this machine only unless HOST says otherwise. There is no authentication: anyone who can
// reach it and knows a room name can take a free seat.
import { startRelay } from './relay.js';

const port = Number(process.env['PORT'] ?? 8787);
const host = process.env['HOST'] ?? '127.0.0.1';
const running = await startRelay({ host, port });
console.log(`relay listening on ws://${host}:${running.port}`);
