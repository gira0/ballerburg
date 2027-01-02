// The Worker in front of the hosted site (site/worker.js): nothing is served without the password, and byte ranges.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const site = new URL('../../site/', import.meta.url); // dist/test/ -> port/site/
const { default: worker } = await import(new URL('worker.js', site).href);

const right = randomUUID(); // made up per run, so that no secret scanner flags it
const env = { SITE_PASSWORD: right, ASSETS: { fetch: async () => new Response('0123456789') } };
const get = (path: string, password?: string, headers: Record<string, string> = {}): Promise<Response> => {
  if (password !== undefined) headers['Authorization'] = `Basic ${btoa(`x:${password}`)}`;
  return worker.fetch(new Request(`https://site.test${path}`, { headers }), env);
};

test('the worker runs before every file', () => {
  assert.match(readFileSync(new URL('wrangler.jsonc', site), 'utf8'), /"run_worker_first": true/);
});

test('no file without the password', async () => {
  for (const path of ['/', '/web/menu.html', '/bundle/manifest.json']) {
    assert.equal((await get(path)).status, 401);
    assert.equal((await get(path, 'wrong')).status, 401);
    assert.equal((await get(path, right)).status, 200);
  }
  const unset = await worker.fetch(new Request('https://site.test/'), { ASSETS: env.ASSETS });
  assert.equal(unset.status, 503);
});

test('byte ranges of the bundle', async () => {
  const part = async (range: string) => {
    const r = await get('/bundle/a.webm', right, { Range: range });
    return [r.status, r.headers.get('Content-Range'), await r.text()];
  };
  assert.deepEqual(await part('bytes=2-4'), [206, 'bytes 2-4/10', '234']);
  assert.deepEqual(await part('bytes=7-'), [206, 'bytes 7-9/10', '789']);
  assert.deepEqual(await part('bytes=-3'), [206, 'bytes 7-9/10', '789']);
  assert.deepEqual(await part('bytes=8-99'), [206, 'bytes 8-9/10', '89']);
  assert.deepEqual(await part('bytes=10-'), [416, 'bytes */10', '']);
  assert.deepEqual(await part('bytes=0-1,3-4'), [200, null, '0123456789']);
});

test('the relay takes only the logged in WebSocket of its own page', async () => {
  const relayed = { ...env, RELAY: { getByName: () => ({ fetch: async () => new Response('relay') }) } };
  const ask = async (headers: Record<string, string>): Promise<number> =>
    (await worker.fetch(new Request('https://site.test/relay', { headers }), relayed)).status;
  const login = { Authorization: `Basic ${btoa(`x:${right}`)}` };
  assert.equal(await ask({ Upgrade: 'websocket' }), 401);
  assert.equal(await ask(login), 426);
  assert.equal(await ask({ ...login, Upgrade: 'websocket', Origin: 'https://other.test' }), 403);
  assert.equal(await ask({ ...login, Upgrade: 'websocket', Origin: 'https://site.test' }), 200);
});
