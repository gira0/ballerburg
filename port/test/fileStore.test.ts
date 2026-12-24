// The relay's files for running matches, and a real relay restarted over WebSockets (P8.6ag).
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileStore } from '../server/fileStore.js';
import { startRelay } from '../server/relay.js';
import type { RoomRecord } from '../server/room.js';
import { NetClient } from '../src/net/client.js';
import { TestSim } from '../src/net/testSim.js';

test('a room name never becomes a path, only the owner reads the file, and a cut line ends the reading', () => {
  const dir = mkdtempSync(join(tmpdir(), 'rooms-'));
  try {
    const store = fileStore(dir);
    const name = '../../escape';
    const head: RoomRecord = { k: 'room', name, seed: 1, tokens: ['a', 'b'] };
    store.write(name, [head]);
    store.append(name, { k: 'lost', seat: 1 });
    const [file, ...others] = readdirSync(dir);
    assert.deepEqual(others, []);
    assert.match(file!, /^[0-9a-f]{64}\.jsonl$/);
    if (process.platform !== 'win32') assert.equal(statSync(join(dir, file!)).mode & 0o077, 0);
    appendFileSync(join(dir, file!), '{"k":"turn","tu');
    assert.deepEqual(store.load(), [[head, { k: 'lost', seat: 1 }]]);
    store.remove(name);
    assert.deepEqual(store.load(), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('two players stay equal across a restart of the relay', { timeout: 60_000 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'rooms-'));
  const options = { turnMs: 2, pollMs: 1, snapshotTurns: 8 };
  let server = await startRelay({ ...options, store: fileStore(dir) });
  const { port } = server;
  const players = [0, 1].map(() => {
    let socket: WebSocket;
    const client = new NetClient({ send: (d) => void (socket.readyState === WebSocket.OPEN && socket.send(d)) },
      (seed, seats, state) => new TestSim(seed, seats, state));
    const connect = (first: () => void): Promise<void> => new Promise((opened, failed) => {
      socket = new WebSocket(`ws://127.0.0.1:${port}`);
      socket.onopen = () => {
        first();
        opened();
      };
      socket.onerror = failed;
      socket.onmessage = (e) => {
        client.receive(String(e.data));
        while (client.step());
      };
    });
    return { client, connect };
  });
  const until = async (done: () => boolean): Promise<void> => {
    while (!done()) await new Promise((next) => setTimeout(next, 5));
  };
  try {
    for (const p of players) await p.connect(() => p.client.join('disk', 2));
    await until(() => players.every((p) => p.client.ticks >= 400));
    await server.close();
    server = await startRelay({ ...options, port, store: fileStore(dir) });
    assert.equal(server.relay.roomCount, 1);
    for (const p of players) await p.connect(() => p.client.rejoin());
    await until(() => players.every((p) => p.client.ticks >= 1500));
    // Turns still under way arrive; then both stand at the same one.
    for (const p of players) p.client.over();
    for (const p of players) {
      assert.equal(p.client.desync, undefined);
      assert.equal(p.client.refused, undefined);
    }
  } finally {
    await server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
