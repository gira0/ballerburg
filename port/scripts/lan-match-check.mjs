// The network match on every level with the game's own castles (P8.6aa): for each player count the level has castles
// for, the clients play over real WebSockets for 10,000 ticks and their state hashes must be equal. Players now and
// then fire at another palace and otherwise at random, and buy farms. Prints counts only.
// Needs `npm run assets` and `npm run build`. Usage: node scripts/lan-match-check.mjs [level ...]
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startRelay } from '../dist/server/relay.js';
import { parseLayoutDoc } from '../dist/src/castleLayout.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { NetClient } from '../dist/src/net/client.js';
import { LanPlayer } from '../dist/src/net/lanPlayer.js';
import { LanSim, lanCastles, lanDigest } from '../dist/src/net/lanSim.js';
import { aimAt, weaponsOf } from '../dist/src/play.js';
import { readShotTables } from '../dist/src/shotPhysics.js';

const TICKS = 10000;
const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const read = (path) => new Uint8Array(readFileSync(path));
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const doc = parseLayoutDoc(json(`${cpr}castle_layouts.json`));
const files = new Map(json(`${cpr}manifest.json`).records.filter((r) => r.status === 'entry').map((r) => [r.name, cpr + r.file]));
const shots = readShotTables(read(`${root}extracted/exe/Ballerburg.exe`));
const wanted = process.argv.slice(2).map(Number);

async function play(server, data, seats, room) {
  let seed = 7;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const counts = { launch: 0, hit: 0, out: 0 };
  const players = await Promise.all(Array.from({ length: seats }, async (_, index) => {
    const socket = new WebSocket(`ws://127.0.0.1:${server.port}`);
    await new Promise((ok, fail) => { socket.onopen = ok; socket.onerror = fail; });
    const client = new NetClient({ send: (d) => socket.readyState === 1 && socket.send(d) }, (s, n) => new LanSim(data, s, n));
    const pilot = new LanPlayer(client);
    const hashes = [];
    let finish;
    const done = new Promise((ok) => { finish = ok; });
    socket.onmessage = (event) => {
      client.receive(String(event.data));
      while (client.ticks < TICKS && client.step()) {
        pilot.update();
        if (client.ticks % 32 === 0) hashes.push(client.sim.hash());
        const lan = client.sim, seat = client.seat;
        for (const e of lan.events.splice(0)) {
          if (index !== 0) continue;
          if (e.kind === 'launch') counts.launch += 1;
          if (e.kind === 'landed' && e.hit) counts.hit += 1;
          if (e.kind === 'lost') counts.out += 1;
        }
        if (client.ticks % 64 !== seat * 16) continue;
        const weapons = weaponsOf(lan.game, seat).filter((w) => w.refusal === undefined);
        const weapon = weapons[Math.floor(random() * weapons.length)];
        if (!weapon) { if (random() < 0.3) pilot.buy(0x26); continue; }
        const other = lan.sim.castles.find((c, i) => i !== seat && !c.lost);
        const palace = other?.cells.find((c) => c?.type === 0x1d);
        if (palace && random() < 0.15) {
          const target = [palace.x, palace.z].map((v) => Math.floor((v + palace.size / 2) / 1024) + 64);
          pilot.fire(weapon.slot, aimAt(lan.game, weapon.slot, target, seat));
        } else {
          pilot.fire(weapon.slot, { heading: Math.floor(random() * 4096), elevation: 418, power: 1 + Math.floor(random() * 60) });
          if (random() < 0.2) pilot.buy(0x12);
        }
      }
      if (client.ticks >= TICKS || client.desync) finish();
    };
    client.join(room, seats, data.level, lanDigest(data));
    return { client, socket, hashes, done };
  }));
  await Promise.all(players.map((p) => p.done));
  for (const p of players) p.socket.close();
  const same = players.every((p) => !p.client.desync && p.hashes.join() === players[0].hashes.join());
  return { same, hashes: players[0].hashes, over: players[0].client.sim.sim.over, counts };
}

const server = await startRelay({ turnMs: 1, pollMs: 1 });
let bad = 0, matches = 0;
try {
  for (const { level } of doc.levels) {
    if (wanted.length > 0 && !wanted.includes(level)) continue;
    const id = `Level${String(level).padStart(2, '0')}`;
    const terrain = loadCollisionTables(read(files.get(`Level\\${id}.pln`)), read(files.get(`Level\\${id}.hmm`)));
    const line = [];
    for (const seats of [2, 3, 4]) {
      const castles = lanCastles(doc, level, seats);
      if (!castles) continue;
      const r = await play(server, { level: id, terrain, shots, castles }, seats, `${id}-${seats}`);
      matches += 1;
      if (!r.same || r.hashes.length !== Math.floor(TICKS / 32)) bad += 1;
      line.push(`${seats} players ${r.same ? 'equal' : 'DIFFER'} (${r.counts.launch} shots, ${r.counts.hit} hits, `
        + `${r.counts.out} out${r.over ? ', over' : ''})`);
    }
    console.log(`${id}: ${line.join('; ')}`);
  }
} finally {
  await server.close();
}
console.log(`${matches - bad} of ${matches} matches: ${TICKS} ticks with equal hashes on every client`);
process.exit(bad === 0 ? 0 : 1);
