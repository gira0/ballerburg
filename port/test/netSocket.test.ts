// The same over real WebSockets on this machine, with a delay and jitter shim in each client (P8.6a).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startRelay } from '../server/relay.js';
import { NetClient } from '../src/net/client.js';
import { TestSim } from '../src/net/testSim.js';

/** Order-keeping delay of 1 to 5 ms. */
function delayed(deliver: (data: string) => void): (data: string) => void {
  const queue: string[] = [];
  let busy = false;
  const next = (): void => {
    busy = queue.length > 0;
    if (!busy) return;
    setTimeout(() => {
      deliver(queue.shift()!);
      next();
    }, 1 + Math.random() * 4);
  };
  return (data) => {
    queue.push(data);
    if (!busy) next();
  };
}

test('4 clients over WebSocket, one dropping out, agree for 10,000 ticks', { timeout: 120_000 }, async () => {
  const server = await startRelay({ turnMs: 1, pollMs: 1, holdMs: 50 });
  const TICKS = 10_000;
  try {
    const players = await Promise.all(
      [0, 1, 2, 3].map(async () => {
        const socket = new WebSocket(`ws://127.0.0.1:${server.port}`);
        await new Promise((resolve, reject) => {
          socket.onopen = resolve;
          socket.onerror = reject;
        });
        const send = delayed((data) => void (socket.readyState === WebSocket.OPEN && socket.send(data)));
        const client = new NetClient({ send }, (seed, seats) => new TestSim(seed, seats));
        const hashes: number[] = [];
        let finish = (): void => {};
        const done = new Promise<void>((resolve) => (finish = resolve));
        let quitAt = Infinity;
        const receive = delayed((data) => {
          if (socket.readyState !== WebSocket.OPEN) return;
          client.receive(data);
          while (client.ticks < TICKS && client.step()) {
            if (client.ticks % 32 === 0) hashes.push(client.sim!.hash());
            if (client.ticks % 40 === client.seat * 8) client.order({ k: 'fire', power: client.ticks % 251 });
            if (client.ticks >= quitAt) {
              socket.close();
              return finish();
            }
          }
          if (client.ticks >= TICKS) finish();
        });
        socket.onmessage = (event) => receive(String(event.data));
        client.join('socket', 4);
        return { client, socket, hashes, done, quit: (tick: number) => (quitAt = tick) };
      }),
    );
    players[3]!.quit(4000);
    await Promise.all(players.map((p) => p.done));
    const rest = players.slice(0, 3);
    const quitter = players[3]!;
    assert.equal(rest[0]!.hashes.length, Math.floor(TICKS / 32));
    for (const p of rest) {
      assert.deepEqual(p.hashes, rest[0]!.hashes);
      assert.deepEqual(p.client.dropped, rest[0]!.client.dropped);
      assert.equal(p.client.desync, undefined);
    }
    assert.deepEqual(rest[0]!.client.dropped.map((d) => d.seat), [quitter.client.seat]);
    assert.deepEqual(quitter.hashes, rest[0]!.hashes.slice(0, quitter.hashes.length));
    for (const p of rest) p.socket.close();
  } finally {
    await server.close();
  }
});
