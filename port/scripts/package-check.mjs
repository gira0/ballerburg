// Proves that dist/ballerburg-port.zip holds no game data, and that it starts (P8.7c). Run after `npm run package`:
//   node scripts/package-check.mjs [<game folder> ...]      e.g. ../extracted ../extracted_out
// It reads the zip on its own, not through package.mjs's writer, and checks every entry: it equals a file of the fixed
// list built from our sources and ws, it is UTF-8 text, and it equals no file below the given game folders and shares
// no 64-byte run of binary content with them. Then it unpacks the zip and asks the started server for the page.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { inflateRawSync } from 'node:zlib';
import { packageFiles, TOP, ZIP } from './package.mjs';

/** Every entry of the zip, from its central directory. */
function entries(zip) {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.ok(end >= 0 && end + 22 === zip.length, 'no data after the zip directory');
  let at = zip.readUInt32LE(end + 16);
  const found = new Map();
  for (let i = 0; i < zip.readUInt16LE(end + 10); i += 1) {
    const name = zip.toString('utf8', at + 46, at + 46 + zip.readUInt16LE(at + 28));
    const local = zip.readUInt32LE(at + 42);
    const from = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28);
    const data = inflateRawSync(zip.subarray(from, from + zip.readUInt32LE(at + 20)));
    assert.equal(data.length, zip.readUInt32LE(at + 24), name);
    assert.ok(name.startsWith(TOP) && !found.has(name), name);
    found.set(name.slice(TOP.length), data);
    at += 46 + zip.readUInt16LE(at + 28) + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return found;
}

const sha = (data) => createHash('sha256').update(data).digest('hex');
const found = entries(readFileSync(ZIP));
const expected = packageFiles();
assert.deepEqual([...found.keys()].sort(), [...expected.keys()].sort(), 'the zip holds exactly the fixed list');
const utf8 = new TextDecoder('utf-8', { fatal: true });
for (const [path, data] of found) {
  assert.ok(data.equals(expected.get(path)), `${path} differs from its source`);
  assert.ok(!data.includes(0), `${path} is binary`);
  utf8.decode(data);
}

// Against the game files themselves. A 64-byte window that is not mostly text or one repeated byte must not occur in
// any entry; text windows are left out because licences and HTML tags of the installer would match by chance.
const roots = process.argv.slice(2);
const hashes = new Set([...found.values()].filter((d) => d.length > 0).map(sha));
const text = Buffer.concat([...found.values()]);
let gameFiles = 0;
const windows = new Map(); // first 8 bytes of each 64-byte piece of the zip content -> positions
for (let i = 0; i + 64 <= text.length; i += 1) {
  const key = text.toString('latin1', i, i + 8);
  let list = windows.get(key);
  if (!list) windows.set(key, list = []);
  if (list.length < 8) list.push(i);
}
for (const root of roots) {
  for (const name of readdirSync(root, { recursive: true })) {
    const path = join(root, name);
    if (!statSync(path).isFile()) continue;
    const data = readFileSync(path);
    gameFiles += 1;
    assert.ok(!hashes.has(sha(data)), `${path} is in the zip`);
    for (let at = 0; at + 64 <= data.length; at += 64) {
      const piece = data.subarray(at, at + 64);
      let binary = 0;
      for (const byte of piece) if (byte >= 0x80 || (byte < 0x20 && byte !== 9 && byte !== 10 && byte !== 13)) binary += 1;
      if (binary < 16 || new Set(piece).size < 16) continue;
      for (const i of windows.get(piece.toString('latin1', 0, 8)) ?? []) {
        assert.ok(!text.subarray(i, i + 64).equals(piece), `bytes of ${path} at ${at} are in the zip`);
      }
    }
  }
}
assert.ok(roots.length === 0 || gameFiles > 0, 'the game folders hold no files');

// The unpacked package starts on its own and serves the page, with no other node_modules in reach.
const dir = mkdtempSync(join(tmpdir(), 'bb-package-'));
let server;
try {
  for (const [path, data] of found) {
    mkdirSync(join(dir, dirname(path)), { recursive: true });
    writeFileSync(join(dir, path), data);
  }
  execFileSync('sh', ['-n', join(dir, 'start.sh')]);
  server = spawn('sh', [join(dir, 'start.sh')], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1' } });
  const address = await new Promise((resolve, reject) => {
    server.stdout.on('data', (chunk) => {
      const match = /http:\/\/127\.0\.0\.1:\d+/.exec(String(chunk));
      if (match) resolve(match[0]);
    });
    server.on('exit', (code) => reject(new Error(`server ended with ${code}`)));
  });
  for (const path of ['web/menu.html', 'web/app.webmanifest', 'web/icon.svg', 'sw.js', 'src/match.js']) {
    const response = await fetch(`${address}/${path}`);
    assert.equal(response.status, 200, path);
    assert.ok(Buffer.from(await response.arrayBuffer()).equals(found.get(path)), path);
  }
  for (const path of ['server/main.js', 'package.json', 'README.txt', 'node_modules/ws/index.js']) {
    assert.equal((await fetch(`${address}/${path}`)).status, 404, path);
  }
} finally {
  server?.kill();
  rmSync(dir, { recursive: true, force: true });
}
console.log(`package ok: ${found.size} entries, all equal to their sources and text; `
  + `${roots.length > 0 ? `nothing shared with ${gameFiles} game files` : 'game folders not given'}; starts and serves the page`);
