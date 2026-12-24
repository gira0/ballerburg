// The page's reconnecting link against a real relay on this machine (P8.6ac).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startRelay } from '../server/relay.js';
import { NetClient } from '../src/net/client.js';
import { LanLink } from '../src/net/lanLink.js';
import { TestSim } from '../src/net/testSim.js';

test('a cut socket comes back by itself and both matches stay equal; a stopped relay ends the link', { timeout: 60_000 }, async () => {
  const server = await startRelay({ turnMs: 5, pollMs: 1 });
  const lost = [0, 0];
  let ended = 0;
  const clients = [0, 1].map((i) => {
    const client: NetClient<TestSim> = new NetClient({ send: (d) => link.send(d) }, (seed, n, state) => new TestSim(seed, n, state));
    const link: LanLink = new LanLink(`ws://127.0.0.1:${server.port}`, {
      open: (again) => (again ? client.rejoin() : client.join('room', 2)),
      message: (data) => {
        client.receive(data);
        while (client.step()) if (client.ticks % 50 === 0) client.order({ k: 'fire', power: 9 });
      },
      lost: () => (lost[i]! += 1),
      ended: () => (ended += 1),
      wanted: () => true,
    }, 1500);
    return client;
  });
  const until = async (done: () => boolean): Promise<void> => {
    while (!done()) await new Promise((next) => setTimeout(next, 5));
  };
  await until(() => clients.every((c) => c.ticks > 500));
  for (const s of server.sockets()) {
    s.terminate();
    break;
  }
  await until(() => lost[0]! + lost[1]! === 1);
  await until(() => clients.every((c) => !c.rejoining && c.away.length === 0));
  const { ticks } = clients[0]!;
  await until(() => clients.every((c) => c.ticks > ticks + 1000));
  for (const c of clients) {
    assert.equal(c.desync, undefined);
    assert.deepEqual(c.dropped, []);
  }
  await server.close();
  await until(() => ended === 2);
});
