// Writes dist/ballerburg-port.zip: the built page, the relay, the one library it needs (ws) and start commands (P8.7c).
// Run it with `npm run package`. The content is a fixed list: our compiled sources, web/, ws and the licences. No game
// data gets in, whatever else lies in dist/; scripts/package-check.mjs proves it. The same sources give the same bytes.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { buildFiles } from './build-page.mjs';

const port = fileURLToPath(new URL('../', import.meta.url));
export const ZIP = `${port}dist/ballerburg-port.zip`;
export const TOP = 'ballerburg-port/';

const README = `Ballerburg port

This package holds no game data. You need the files of your own copy of the game, converted once with
"npm run assets" in the source repository (folder extracted_out/port/cpr), plus Ballerburg.exe.

1. Install Node.js 22 or newer (https://nodejs.org).
2. Run start.sh (Linux, macOS) or start.cmd (Windows).
3. Open http://127.0.0.1:8787/web/menu.html and choose your files.

After one visit the menu and the matches against the computer also open without the server and without network.
Network matches need the server: open http://127.0.0.1:8787/ for the lobby. To let others join, set HOST=0.0.0.0
before starting. There is no password, so do that on a network you trust only. Browsers keep no offline copy for
such plain http addresses of other computers.
`;

/** Path in the zip -> content. */
export function packageFiles() {
  const files = new Map();
  for (const [path, { data }] of buildFiles()) files.set(path, data);
  const ws = `${port}node_modules/ws/`;
  for (const name of readdirSync(ws, { recursive: true }).map((n) => n.replaceAll('\\', '/')).sort()) {
    if (statSync(`${ws}${name}`).isFile()) files.set(`node_modules/ws/${name}`, readFileSync(`${ws}${name}`));
  }
  files.set('LICENSE', readFileSync(`${port}../LICENSE`));
  files.set('README.txt', Buffer.from(README));
  files.set('package.json', Buffer.from('{ "name": "ballerburg-port", "private": true, "type": "module" }\n'));
  files.set('start.sh', Buffer.from('#!/bin/sh\ncd "$(dirname "$0")" && exec node server/main.js\n'));
  files.set('start.cmd', Buffer.from('@echo off\r\ncd /d "%~dp0"\r\nnode server\\main.js\r\npause\r\n'));
  return files;
}

function crc32(data) {
  let crc = ~0;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
  }
  return ~crc >>> 0;
}

/** A plain zip: deflate, UTF-8 names, unix modes, and the fixed date 1980-01-01. */
function zip(files) {
  const bytes = (...fields) => {
    const out = Buffer.alloc(fields.reduce((sum, [size]) => sum + size, 0));
    let at = 0;
    for (const [size, value] of fields) at = out.writeUIntLE(value, at, size);
    return out;
  };
  const parts = [];
  const directory = [];
  let offset = 0;
  for (const [path, data] of [...files].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const name = Buffer.from(TOP + path);
    const packed = deflateRawSync(data, { level: 9 });
    const common = [[2, 20], [2, 0x800], [2, 8], [2, 0], [2, 0x21], [4, crc32(data)], [4, packed.length], [4, data.length],
      [2, name.length], [2, 0]];
    const mode = path.endsWith('.sh') ? 0o100755 : 0o100644;
    const local = bytes([4, 0x04034b50], ...common);
    directory.push(bytes([4, 0x02014b50], [2, 0x0314], ...common, [2, 0], [2, 0], [2, 0], [4, mode * 0x10000], [4, offset]), name);
    parts.push(local, name, packed);
    offset += local.length + name.length + packed.length;
  }
  const central = Buffer.concat(directory);
  const end = bytes([4, 0x06054b50], [2, 0], [2, 0], [2, files.size], [2, files.size], [4, central.length], [4, offset], [2, 0]);
  return Buffer.concat([...parts, central, end]);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = packageFiles();
  const data = zip(files);
  writeFileSync(ZIP, data);
  console.log(`${ZIP}: ${files.size} files, ${(data.length / 1024).toFixed(0)} KiB, no game data`);
}
