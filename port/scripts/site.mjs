// Writes a Cloudflare Worker deployment into extracted_out/site: the page and the files of the bundle one by one in
// public/, beside them the login worker, the network relay and wrangler.jsonc. public/ holds your copy of the game: keep it behind
// the password and never commit it. `npm run site` after `npm run bundle`; see README.
import { createHash } from 'node:crypto';
import { closeSync, copyFileSync, existsSync, mkdirSync, openSync, readFileSync, readSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { buildFiles } from './build-page.mjs';

const LIMIT = 25 * 1024 * 1024; // the most Workers takes in one asset
const port = fileURLToPath(new URL('../', import.meta.url));
const source = process.argv[2] ?? `${port}../extracted_out/port/ballerburg.bbas`;
const out = fileURLToPath(new URL('../../extracted_out/site/', import.meta.url));
if (!existsSync(source)) throw new Error(`no bundle at ${source}: run npm run bundle first`);

rmSync(out, { recursive: true, force: true });
const write = (path, data) => {
  mkdirSync(dirname(`${out}${path}`), { recursive: true });
  writeFileSync(`${out}${path}`, data);
};

// The menu page starts dark, with its plain content hidden until the page itself uncovers it (see web/menu.html).
function covered(data) {
  const html = data.toString('utf8');
  if (!html.includes('<html lang="en">') || !html.includes('</head>')) throw new Error('web/menu.html: nowhere to cover');
  const style = '<style>html[data-cover] body { background: #000 } html[data-cover] body > :is(h1, section, p) { visibility: hidden }</style>';
  return html.replace('<html lang="en">', '<html lang="en" data-hosted data-cover>').replace('</head>', `${style}</head>`);
}

// The battle page gets the styles of pages/hosted.css and the start of pages/autostart.js.
function plainGame(data) {
  const html = data.toString('utf8');
  if (!html.includes('</head>')) throw new Error('web/index.html: no head');
  if (!html.includes('<html lang="en">')) throw new Error('web/index.html: cannot mark the hosted page');
  return html.replace('<html lang="en">', '<html lang="en" data-hosted>').replace('</head>', `<style>${readFileSync(`${port}site/hosted.css`, 'utf8')}</style>\n<script>${readFileSync(`${port}site/autostart.js`, 'utf8')}</script></head>`);
}

// The network page only has to know that the server has the files (web/lan.html).
function hosted(data) {
  const html = data.toString('utf8');
  if (!html.includes('<html lang="en">')) throw new Error('web/lan.html: cannot mark the hosted page');
  const style = '<style>html[data-cover] body { background: #000 } html[data-cover] body > * { visibility: hidden }'
    + ' html[data-cover] body::after { content: "Loading ..."; position: fixed; right: .6rem; bottom: .6rem; color: #fff }</style>';
  return html.replace('<html lang="en">', '<html lang="en" data-hosted data-cover>').replace('</head>', `${style}</head>`);
}

const changed = { 'web/menu.html': covered, 'web/index.html': plainGame, 'web/lan.html': hosted };
for (const [path, { data, browser }] of buildFiles()) {
  if (!browser && path !== 'sw.js') continue;
  write(`public/${path}`, changed[path]?.(data) ?? data);
}
write('public/index.html', '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=web/menu.html">\n');
// The worker and the relay it runs, laid out as in port/ so that their imports hold.
for (const path of ['site/worker.js', 'site/relay.js', 'site/store.js', 'dist/server/room.js', 'dist/src/net/protocol.js']) {
  write(path, readFileSync(`${port}${path}`));
}
copyFileSync(`${port}site/wrangler.jsonc`, `${out}wrangler.jsonc`);

// Every asset of the bundle becomes a file of its own, so that the page fetches only what it reads (P8.7f).
const file = openSync(source, 'r');
const read = (at, length) => {
  const data = Buffer.alloc(length);
  if (readSync(file, data, 0, length, at) !== length) throw new Error('short read');
  return data;
};
const headerLength = read(0, 8).readUInt32LE(4);
const { assets } = JSON.parse(read(8, headerLength).toString('utf8'));
const written = new Map(); // name -> bytes
const listed = assets.map(({ off, len, ...asset }) => {
  let data = read(8 + headerLength + off, len ?? asset.size);
  const extension = asset.path.slice(asset.path.lastIndexOf('.')).toLowerCase();
  // Sound and films are stored as they are, so that the browser can play them straight from the server.
  if (asset.codec === 'deflate' && ['.mp3', '.webm'].includes(extension)) {
    data = inflateSync(data);
    delete asset.codec;
  }
  if (data.length > LIMIT) throw new Error(`${asset.path}: ${data.length} bytes, more than Workers takes in one file`);
  // Named by content, so that a browser may keep it for good and never mixes two deployments.
  const name = `${createHash('sha256').update(data).digest('hex').slice(0, 24)}${extension}`;
  if (!written.has(name)) write(`public/bundle/${name}`, data);
  written.set(name, data.length);
  return { ...asset, file: name };
});
closeSync(file);
if (listed.length !== assets.length) throw new Error('assets lost');
write('public/bundle/manifest.json', `${JSON.stringify({ assets: listed })}\n`);
const total = [...written.values()].reduce((sum, n) => sum + n, 0);
console.log(`${out}: ${listed.length} assets in ${written.size} files, ${total} bytes. Deploy from that folder.`);
