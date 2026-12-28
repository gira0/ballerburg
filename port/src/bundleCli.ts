// `npm run bundle -- --iso <ISO file>` does everything from the disc image (P8.7e). `npm run bundle [-- --out <file>] [--layer <n>] [--override <folder>]`: writes ONE file with every converted
// and copied game file the page reads (cpr records, videos, Ballerburg.exe, Graphics, Sound, Videos .sks), so the
// page asks for one file instead of several folders. Needs `npm run assets` (cpr and videos) and the media (exe,
// Graphics, Sound, Videos). Nothing is committed or published: the output is in extracted_out/ (gitignored).
// --override <folder>: packs the files of that folder (paths as the page reads them, e.g. Graphics/x.tex) as a higher
// layer, which replaces the base files of the same path when the page loads both.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { closeSync, existsSync, openSync, readFileSync, renameSync, statSync, readdirSync, writeSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeHeader, layoutBundle, type SourceFile } from './bundle.js';
import { buildTga, parseTga } from './tga.js';
import { packTex, texRecords } from './tex.js';

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/src/ -> repository root
const converted = join(root, 'extracted_out', 'port');
const media = join(root, 'extracted');

interface Source { id?: string; path: string; file: string }

function walk(dir: string, keep: (name: string) => boolean): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const full = join(entry.parentPath ?? entry.path, entry.name);
    if (keep(entry.name)) out.push(full);
  }
  return out.sort();
}

const posix = (path: string): string => path.split(sep).join('/');

/** Every file of the base bundle: where it comes from and the path the page reads it under. */
function baseSources(): Source[] {
  const out: Source[] = [];
  // The converted Main.cpr folder: a record's file gets the record's name as its id (the one a replacement names).
  const cpr = join(converted, 'cpr');
  const manifestFile = join(cpr, 'manifest.json');
  if (!existsSync(manifestFile)) throw new Error(`no ${manifestFile} (run npm run assets first)`);
  const records = JSON.parse(readFileSync(manifestFile, 'utf8')).records as { name: string; status: string; file: string }[];
  const idOfFile = new Map<string, string>();
  for (const r of records) if (r.status === 'entry' || r.status === 'raw-table') idOfFile.set(r.file, `cpr:${r.name.toLowerCase()}`);
  for (const file of walk(cpr, () => true)) {
    const rel = posix(relative(cpr, file));
    out.push({ id: idOfFile.get(rel), path: `port/cpr/${rel}`, file });
  }
  for (const file of walk(join(converted, 'videos'), (n) => n.endsWith('.webm'))) {
    out.push({ path: `port/videos/${posix(relative(join(converted, 'videos'), file))}`, file });
  }
  // The installed game's files: the program, its Graphics (*.tex), Sound (*.mp3) and the Videos' speech (*.sks).
  const exe = join(media, 'exe', 'Ballerburg.exe');
  if (!existsSync(exe)) throw new Error(`no ${exe} (run ./setup.sh)`);
  out.push({ path: 'Ballerburg.exe', file: exe });
  const app = join(media, 'installer', 'app');
  const graphics = join(app, 'Graphics');
  for (const file of walk(graphics, (n) => /\.tex$/i.test(n))) out.push({ path: `Graphics/${posix(relative(graphics, file))}`, file });
  const sound = join(media, 'Sound');
  for (const file of walk(sound, (n) => /\.mp3$/i.test(n))) out.push({ path: `Sound/${posix(relative(sound, file))}`, file });
  const heads = join(app, 'Videos');
  for (const file of walk(heads, (n) => /\.sks$/i.test(n))) out.push({ path: `Videos/${posix(relative(heads, file))}`, file });
  return out;
}

/** An override folder: every file of it, under the path it has inside the folder. */
function overrideSources(folder: string): Source[] {
  return walk(folder, () => true).map((file) => ({ path: posix(relative(folder, file)), file }));
}

/** Texture quality of the lossy WebP pictures (q90 was chosen by the project owner; PR 676). */
const TEX_QUALITY = '90';

/** A 24-bit BMP picture as lossy WebP (scripts/image-webp.py bmp), with its size. */
function encodeBmp(bmp: Uint8Array): { width: number; height: number; webp: Uint8Array } {
  const r = spawnSync('python3', ['-I', 'scripts/image-webp.py', 'bmp', TEX_QUALITY], { input: bmp, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`image-webp.py bmp: ${r.stderr.toString().trim()}`);
  return { width: r.stdout.readUInt32LE(0), height: r.stdout.readUInt32LE(4), webp: new Uint8Array(r.stdout.subarray(8)) };
}

/** Runs ffmpeg on a buffer; throws when it fails. */
function ffmpeg(args: string[], input: Uint8Array): Buffer {
  const r = spawnSync('ffmpeg', ['-v', 'error', ...args], { input, maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`ffmpeg ${args.join(' ')}: ${r.stderr.toString().trim()}`);
  return r.stdout;
}

/**
 * A TGA file as lossless WebP of its pixels (PIL exact mode), when the WebP decodes back to exactly the same file (checked
 * here with libwebp through ffmpeg). Null for anything else.
 */
function tgaAsWebp(bytes: Uint8Array): { webp: Buffer; tga: { head: string; foot: string; width: number; height: number; bpp: number } } | null {
  const tga = parseTga(bytes);
  if (tga === null) return null;
  // PIL in exact mode (scripts/image-webp.py): ffmpeg's libwebp changes the colour under alpha 0, which the exact check rejects.
  const enc = spawnSync('python3', ['-I', 'scripts/image-webp.py', 'rgba', String(tga.width), String(tga.height), 'exact'],
    { input: new Uint8Array(tga.rgba.buffer, tga.rgba.byteOffset, tga.rgba.byteLength), maxBuffer: 1 << 28 });
  if (enc.status !== 0) throw new Error(`rgba-to-webp.py: ${enc.stderr.toString().trim()}`);
  const webp = enc.stdout;
  const back = ffmpeg(['-i', 'pipe:0', '-f', 'rawvideo', '-pix_fmt', 'rgba', 'pipe:1'], webp);
  const rebuilt = buildTga({ head: tga.head, foot: tga.foot, width: tga.width, height: tga.height, bpp: tga.bpp, rgba: back });
  if (rebuilt.length !== bytes.length || Buffer.compare(Buffer.from(rebuilt), Buffer.from(bytes)) !== 0) return null;
  const hex = (b: Uint8Array) => Buffer.from(b).toString('hex');
  return { webp, tga: { head: hex(tga.head), foot: hex(tga.foot), width: tga.width, height: tga.height, bpp: tga.bpp } };
}

function hash(file: string): { sha256: string; size: number } {
  const bytes = readFileSync(file);
  return { sha256: createHash('sha256').update(bytes).digest('hex'), size: bytes.length };
}

/**
 * From the ISO to the bundle in one step (`--iso <file>`): extracts the ISO into extracted/ when the game is not there,
 * converts the archive when extracted_out/port/cpr is missing (`npm run assets`, about 5 minutes), then packs.
 */
function fromIso(iso: string): void {
  if (!existsSync(join(media, 'exe', 'Ballerburg.exe'))) {
    execFileSync('7z', ['x', '-y', `-o${media}`, '--', iso], { stdio: 'ignore' });
    console.log(`extracted ${iso} into ${media}`);
  }
  // The graphics and speech files sit in the installer's payload (Setup.exe), as setup.sh unpacks them.
  if (!existsSync(join(media, 'installer', 'app', 'd3d_Dll.dll'))) {
    execFileSync('bash', [join(root, 'scripts', 'extract-installer.sh')], { cwd: root, stdio: 'inherit' });
  }
  if (!existsSync(join(converted, 'cpr', 'manifest.json')) || !existsSync(join(converted, 'videos'))) {
    execFileSync(process.execPath, [fileURLToPath(new URL('./assetsCli.js', import.meta.url))], { stdio: 'inherit' });
  }
}

function main(): void {
  const args = process.argv.slice(2);
  const value = (flag: string): string | undefined => {
    const at = args.indexOf(flag);
    if (at < 0) return undefined;
    const v = args[at + 1];
    if (!v || v.startsWith('--')) throw new Error(`${flag} needs a value`);
    return v;
  };
  const iso = value('--iso');
  if (iso !== undefined) fromIso(iso);
  const override = value('--override');
  const layer = Number(value('--layer') ?? (override ? 1 : 0));
  if (!Number.isInteger(layer) || layer < 0) throw new Error('--layer must be a whole number, 0 or more');
  const out = value('--out') ?? join(converted, override ? 'ballerburg-override.bbas' : 'ballerburg.bbas');
  const started = Date.now();
  const sources = override ? overrideSources(override) : baseSources();
  const files: SourceFile[] = [];
  const fileOf = new Map<string, string>();
  const webpOf = new Map<string, Buffer>(); // path -> the WebP of a TGA file, kept for the writing below
  const texOf = new Map<string, Buffer>(); // path -> a texture set with its pictures as lossy WebP, kept for the writing below
  for (const s of sources) {
    const raw = readFileSync(s.file);
    const { sha256, size } = hash(s.file);
    // A TGA picture becomes lossless WebP when that rebuilds it exactly (src/tga.ts); other files are stored deflated
    // (zlib, read back by DecompressionStream) when that saves at least a tenth; else as they are.
    const webp = tgaAsWebp(raw);
    let codec: SourceFile['codec'];
    if (webp !== null) {
      webpOf.set(s.path, webp.webp);
      codec = { name: 'tga-webp', len: webp.webp.length, tga: webp.tga };
    } else {
      const packed = deflateSync(raw, { level: 9 }).length;
      codec = packed <= size * 0.9 ? { name: 'deflate', len: packed } : undefined;
      // A texture set: its 24-bit pictures as lossy WebP (TEX_QUALITY), when that is smaller than deflate.
      if (/^Graphics\/.*\.tex$/i.test(s.path)) {
        const tex = Buffer.from(packTex(raw, encodeBmp));
        const original = texRecords(raw).records.length;
        if (texRecords(tex).records.length !== original) throw new Error(`${s.path}: records changed while packing`);
        if (tex.length < packed) {
          texOf.set(s.path, tex);
          codec = { name: 'tex-webp', len: tex.length };
        }
      }
    }
    files.push({ id: s.id ?? s.path, path: s.path, size, sha256, codec });
    fileOf.set(s.path, s.file);
  }
  const { header, blobs, payloadSize } = layoutBundle(files, layer);
  const tmp = `${out}.tmp`;
  const head = encodeHeader(header);
  const fd = openSync(tmp, 'w');
  try {
    writeSync(fd, head);
    for (const blob of blobs) {
      const from = files[blob.from]!;
      const raw = readFileSync(fileOf.get(from.path)!);
      const data = from.codec?.name === 'tga-webp' ? webpOf.get(from.path)!
        : from.codec?.name === 'tex-webp' ? texOf.get(from.path)!
        : from.codec ? deflateSync(raw, { level: 9 }) : raw;
      if (data.length !== blob.size || raw.length !== from.size) throw new Error(`${from.path} changed while packing`);
      writeSync(fd, data);
    }
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, out);
  const written = statSync(out).size;
  const raw = files.reduce((sum, f) => sum + f.size, 0);
  const byKind = new Map<string, number>();
  for (const f of files) {
    const kind = f.path.split('/')[0] ?? '';
    byKind.set(kind, (byKind.get(kind) ?? 0) + 1);
  }
  if (written !== head.length + payloadSize) throw new Error('size does not match the layout');
  console.log(`${out}: ${files.length} files (${[...byKind].map(([k, n]) => `${k} ${n}`).join(', ')})`);
  console.log(`  content ${raw} bytes, stored once ${payloadSize} bytes, file ${written} bytes, layer ${layer}, ${Date.now() - started} ms`);
}

main();
