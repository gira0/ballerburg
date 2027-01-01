// Plays a stand-in match through the relay of a hosted site or of `wrangler dev`: four clients, one of which loses its
// connection and comes back; all must report equal hashes. Takes the site's address; the password comes from
// SITE_PASSWORD. `tsc` first. Usage: SITE_PASSWORD=… node scripts/hosted-relay-check.mjs https://… [ticks]
import assert from 'node:assert/strict';
import { WebSocket } from 'ws';
import { NetClient } from '../dist/src/net/client.js';
import { TestSim } from '../dist/src/net/testSim.js';

const [site, ticksArg = '640'] = process.argv.slice(2);
const password = process.env.SITE_PASSWORD;
if (!site || !password) throw new Error('usage: SITE_PASSWORD=… node scripts/hosted-relay-check.mjs <address> [ticks]');
const TICKS = Number(ticksArg);
const url = `${site.replace(/^http/, 'ws').replace(/\/$/, '')}/relay`;
const headers = { Authorization: `Basic ${Buffer.from(`check:${password}`).toString('base64')}` };
const room = `check-${Date.now()}`;

async function player(index) {
  const p = { hashes: new Map(), socket: undefined, back: 0 };
  const client = new NetClient({ send: (data) => p.socket.readyState === WebSocket.OPEN && p.socket.send(data) },
    (seed, seats) => new TestSim(seed, seats));
  p.client = client;
  let finish;
  p.done = new Promise((resolve) => (finish = resolve));
  const connect = () => new Promise((resolve, reject) => {
    const socket = new WebSocket(url, { headers });
    p.socket = socket;
    socket.on('open', resolve);
    socket.on('error', reject);
    socket.on('message', (data) => {
      if (socket !== p.socket) return;
      client.receive(data.toString());
      while (client.ticks < TICKS && client.step()) {
        if (client.ticks % 32 === 0) p.hashes.set(client.ticks, client.sim.hash());
        if (client.ticks % 40 === client.seat * 8) client.order({ k: 'fire', power: client.ticks % 251 });
        if (index === 3 && client.ticks === TICKS >> 1 && p.back === 0) {
          p.back = 1;
          socket.terminate();
          return void connect().then(() => client.rejoin());
        }
      }
      if (client.ticks >= TICKS) finish();
    });
  });
  await connect();
  client.join(room, 4);
  return p;
}

const started = Date.now();
const players = [];
for (let i = 0; i < 4; i++) players.push(await player(i));
const timeout = setTimeout(() => {
  console.error('timed out', players.map((p) => [p.client.ticks, p.client.refused, p.client.desync]));
  process.exit(1);
}, 60_000 + TICKS * 130);
await Promise.all(players.map((p) => p.done));
clearTimeout(timeout);
for (const p of players) {
  assert.equal(p.client.desync, undefined);
  assert.equal(p.client.refused, undefined);
  assert.deepEqual([...p.hashes], [...players[0].hashes]);
  assert.deepEqual(p.client.dropped, []);
}
assert.equal(players[0].hashes.size, Math.floor(TICKS / 32));
assert.equal(players[3].back, 1, 'no connection was cut');
for (const p of players) {
  p.client.leave();
  p.socket.close();
}
console.log(`ok: 4 clients, ${TICKS} ticks, ${players[0].hashes.size} equal hashes, one rejoin, ${Math.round((Date.now() - started) / 1000)} s`);
