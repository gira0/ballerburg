import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateSync } from 'node:zlib';
import { hostedFiles, mediaUrl } from '../src/hostedBundle.js';

const asset = (path: string, file: string, size: number, codec?: 'deflate') => ({ id: path, path, file, size, sha256: '', codec });
const manifest = { assets: [asset('Sound/a.mp3', 'a.mp3', 3), asset('port/cpr/b.bin', 'b.bin', 5, 'deflate')] };

function server(files: Record<string, BodyInit>, asked: string[]) {
  return async (url: string): Promise<Response> => {
    asked.push(url);
    const body = files[url];
    return body === undefined ? new Response('', { status: 404 }) : new Response(body);
  };
}

test('a file is fetched when it is read, not before', async () => {
  const asked: string[] = [];
  const files = await hostedFiles('bundle/', server({
    'bundle/manifest.json': JSON.stringify(manifest), 'bundle/b.bin': deflateSync('hello'),
  }, asked));
  assert.deepEqual(asked, ['bundle/manifest.json']);
  const [sound, record] = files!;
  assert.equal(sound!.webkitRelativePath, 'bundle/Sound/a.mp3');
  assert.equal(sound!.name, 'a.mp3');
  assert.equal(record!.size, 5);
  assert.equal(await record!.text(), 'hello');
  assert.equal(mediaUrl(sound!), 'bundle/a.mp3');
  assert.throws(() => mediaUrl(record!), /cannot be streamed/);
  assert.deepEqual(asked, ['bundle/manifest.json', 'bundle/b.bin']);
  await assert.rejects(sound!.arrayBuffer(), /HTTP 404/);
});

test('a server without a manifest offers nothing', async () => {
  assert.equal(await hostedFiles('bundle/', server({}, [])), undefined);
  assert.equal(await hostedFiles('bundle/', server({ 'bundle/manifest.json': '<html>' }, [])), undefined);
});
