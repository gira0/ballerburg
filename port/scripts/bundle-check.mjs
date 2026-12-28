// Checks the one-file asset bundle (P8.7e) against the media it was made from, and measures opening it. Usage, after
// `npm run bundle` (and `npm run build` is not needed): node scripts/bundle-check.mjs [bundle file]
// Checks: the header opens, every asset reads back with its SHA-256, the paths are unique and the count equals the
// files of the folders (converted cpr and videos, Ballerburg.exe, Graphics, Sound, Videos). Prints counts and times only.
import { createHash } from 'node:crypto';
import { closeSync, existsSync, fstatSync, openSync, readFileSync, readdirSync, readSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { openBundle, resolveBundles, setImageDecoder } from '../dist/src/bundle.js';
import { texRecords } from '../dist/src/tex.js';

// Node decoder for the WebP assets (lossless TGA, lossy textures): scripts/image-webp.py decode, which prints u32 w, u32 h, RGBA.
setImageDecoder(async (blob) => {
  const r = spawnSync('python3', ['-I', `${port}scripts/image-webp.py`, 'decode'], { input: Buffer.from(await blob.arrayBuffer()), maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`image-webp.py decode: ${r.stderr.toString().trim()}`);
  const width = r.stdout.readUInt32LE(0), height = r.stdout.readUInt32LE(4);
  return { width, height, rgba: new Uint8ClampedArray(r.stdout.subarray(8)) };
});

const port = fileURLToPath(new URL('../', import.meta.url));
const root = `${port}../`;
const converted = `${root}extracted_out/port`;
const media = `${root}extracted`;
const file = process.argv[2] ?? `${converted}/ballerburg.bbas`;

function walk(dir, keep = () => true) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && keep(e.name))
    .map((e) => join(e.parentPath ?? e.path, e.name));
}
/** The files the page reads from folders today: the same set the bundle has to hold. */
function folderFiles() {
  return [
    ...walk(`${converted}/cpr`),
    ...walk(`${converted}/videos`, (n) => n.endsWith('.webm')),
    `${media}/exe/Ballerburg.exe`,
    ...walk(`${media}/installer/app/Graphics`, (n) => /\.tex$/i.test(n)),
    ...walk(`${media}/Sound`, (n) => /\.mp3$/i.test(n)),
    ...walk(`${media}/installer/app/Videos`, (n) => /\.sks$/i.test(n)),
  ];
}

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const fail = (message) => { console.error(`FAIL ${message}`); process.exitCode = 1; };

// Folder side, as the page sees it when the user picks the folders: list and read every file.
const folderTimes = [];
let folderCount = 0;
for (let run = 0; run < 3; run += 1) {
  const t0 = performance.now();
  const files = folderFiles();
  let bytes = 0;
  for (const f of files) bytes += statSync(f).size;
  for (const f of files) readFileSync(f);
  folderTimes.push(performance.now() - t0);
  folderCount = files.length;
  if (run === 0) console.log(`folders: ${files.length} files, ${bytes} bytes`);
}

// Bundle side: open the header, resolve, then read every asset and compare its hash.
if (!existsSync(file)) { fail(`no bundle at ${file} (run npm run bundle)`); process.exit(1); }
const fd = openSync(file, 'r');
const size = fstatSync(fd).size;
const source = {
  size,
  slice(start, end) {
    const buf = Buffer.alloc(end - start);
    readSync(fd, buf, 0, end - start, start);
    return new Blob([buf]);
  },
};
const openTimes = [];
const readTimes = [];
let bundle;
let assets;
for (let run = 0; run < 3; run += 1) {
  const t0 = performance.now();
  bundle = await openBundle(source);
  assets = resolveBundles([bundle]);
  openTimes.push(performance.now() - t0);
}
let bytes = 0;
const lossy = new Set(bundle.header.assets.filter((a) => a.codec === 'tex-webp').map((a) => a.id));
let lossyCount = 0;
const t1 = performance.now();
for (const asset of assets) {
  const data = await asset.read();
  bytes += data.length;
  if (!lossy.has(asset.id) && data.length !== asset.size) fail(`${asset.path}: ${data.length} bytes, expected ${asset.size}`);
  if (lossy.has(asset.id)) {
    // lossy textures are not byte-equal to the media: the same texture records (ids, kinds) must come back
    const original = texRecords(new Uint8Array(readFileSync(`${media}/installer/app/${asset.path}`)));
    const rebuilt = texRecords(data);
    const same = original.records.length === rebuilt.records.length && original.records.every((r, i) => r.id === rebuilt.records[i].id && r.kind === rebuilt.records[i].kind);
    if (!same) fail(`${asset.path}: texture records differ from the media`);
    lossyCount += 1;
  } else if (sha(data) !== asset.sha256) fail(`${asset.path}: SHA-256 differs from the header`);
}
readTimes.push(performance.now() - t1);
closeSync(fd);

const paths = new Set(assets.map((a) => a.path));
if (paths.size !== assets.length) fail('two assets share a path');
if (assets.length !== folderCount) fail(`${assets.length} assets, but ${folderCount} files in the folders`);
console.log(`bundle: ${assets.length} assets, ${bytes} bytes read back, file ${size} bytes, ${lossyCount} lossy texture sets checked by record`);
console.log(`median of 3: folders list+read ${median(folderTimes).toFixed(0)} ms; bundle open ${median(openTimes).toFixed(1)} ms; read all ${median(readTimes).toFixed(0)} ms`);
if (!process.exitCode) console.log('OK bundle matches the folders');
