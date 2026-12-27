import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BundleError, encodeHeader, layoutBundle, openBundle, resolveBundles, type Bundle, type SourceFile } from '../src/bundle.js';

// synthetic bytes only: no game content
const enc = new TextEncoder();
const sha = (text: string): string => `${text.length}-${[...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)}`;

/** Builds a bundle file in memory from named texts, the way the CLI does. */
async function build(files: { id: string; path: string; text: string }[], layer = 0): Promise<Bundle> {
  const sources: SourceFile[] = files.map((f) => ({ id: f.id, path: f.path, size: enc.encode(f.text).length, sha256: sha(f.text) }));
  const { header, blobs } = layoutBundle(sources, layer);
  const parts: BlobPart[] = [encodeHeader(header) as BlobPart];
  for (const blob of blobs) parts.push(enc.encode(files[blob.from]!.text));
  const blob = new Blob(parts);
  return openBundle({ size: blob.size, slice: (a, b) => blob.slice(a, b) });
}

test('a bundle reads back every asset and stores equal contents once', async () => {
  const bundle = await build([
    { id: 'cpr:a', path: 'port/cpr/entries/a.bin', text: 'same bytes' },
    { id: 'cpr:b', path: 'port/cpr/entries/b.bin', text: 'same bytes' },
    { id: 'sound:x.mp3', path: 'Sound/x.mp3', text: 'other' },
  ]);
  assert.equal(bundle.header.assets.length, 3);
  assert.equal(bundle.header.assets[0]!.off, bundle.header.assets[1]!.off, 'equal contents share their place');
  const assets = resolveBundles([bundle]);
  assert.deepEqual(assets.map((a) => a.path), ['Sound/x.mp3', 'port/cpr/entries/a.bin', 'port/cpr/entries/b.bin']);
  const texts = await Promise.all(assets.map(async (a) => new TextDecoder().decode(await a.read())));
  assert.deepEqual(texts, ['other', 'same bytes', 'same bytes']);
});

test('a higher layer replaces an asset by id or by path', async () => {
  const base = await build([
    { id: 'cpr:tex', path: 'Graphics/tex.tex', text: 'low' },
    { id: 'cpr:keep', path: 'Sound/keep.mp3', text: 'keep' },
  ]);
  const override = await build([{ id: 'gfx:tex', path: 'Graphics/tex.tex', text: 'high res' }], 1);
  const byPath = resolveBundles([base, override]);
  assert.deepEqual(byPath.map((a) => a.path), ['Graphics/tex.tex', 'Sound/keep.mp3']);
  assert.equal(new TextDecoder().decode(await byPath[0]!.read()), 'high res');
  assert.equal(byPath[0]!.layer, 1);
  const byId = await build([{ id: 'cpr:keep', path: 'Sound/keep2.mp3', text: 'moved' }], 1);
  const moved = resolveBundles([base, byId]).map((a) => a.path);
  assert.deepEqual(moved, ['Graphics/tex.tex', 'Sound/keep2.mp3']);
  // the layer decides, not the order of the list
  assert.equal(new TextDecoder().decode(await resolveBundles([override, base])[0]!.read()), 'high res');
});

test('bad files are refused', async () => {
  const good = encodeHeader({ format: 'ballerburg-bundle', version: 1, layer: 0, assets: [] });
  const wrongMagic = new Uint8Array(good); wrongMagic[0] = 0x58;
  for (const bytes of [new Uint8Array(4), wrongMagic]) {
    await assert.rejects(openBundle({ size: bytes.length, slice: (a, b) => new Blob([bytes.slice(a, b)]) }), BundleError);
  }
  const version = encodeHeader({ format: 'ballerburg-bundle', version: 2, layer: 0, assets: [] });
  await assert.rejects(openBundle({ size: version.length, slice: (a, b) => new Blob([version.slice(a, b)]) }), /version 2/);
  // an asset that claims bytes after the end of the file
  const liar = encodeHeader({ format: 'ballerburg-bundle', version: 1, layer: 0, assets: [{ id: 'a', path: 'a.bin', off: 0, size: 5, sha256: '' }] });
  await assert.rejects(openBundle({ size: liar.length, slice: (a, b) => new Blob([liar.slice(a, b)]) }), /outside the file/);
  // paths that leave the game folder
  assert.throws(() => layoutBundle([{ id: 'x', path: '../x', size: 0, sha256: '' }], 0), BundleError);
  assert.throws(() => layoutBundle([{ id: 'x', path: '/x', size: 0, sha256: '' }], 0), BundleError);
  assert.throws(() => layoutBundle([{ id: 'x', path: 'a', size: 0, sha256: '' }, { id: 'x', path: 'b', size: 0, sha256: '' }], 0), BundleError);
});

test('a deflated asset reads back as its original bytes', async () => {
  const { deflateSync } = await import('node:zlib');
  const text = 'abcabcabc'.repeat(200);
  const packed = deflateSync(Buffer.from(text), { level: 9 });
  const sources: SourceFile[] = [{ id: 'cpr:z', path: 'port/cpr/z.bin', size: text.length, sha256: sha(text), codec: { name: 'deflate', len: packed.length } }];
  const { header, blobs } = layoutBundle(sources, 0);
  assert.equal(header.assets[0]!.codec, 'deflate');
  assert.equal(blobs[0]!.size, packed.length);
  const parts: BlobPart[] = [encodeHeader(header) as BlobPart, packed as unknown as BlobPart];
  const blob = new Blob(parts);
  const bundle = await openBundle({ size: blob.size, slice: (a, b) => blob.slice(a, b) });
  const [asset] = resolveBundles([bundle]);
  assert.equal(new TextDecoder().decode(await asset!.read()), text);
  assert.equal(asset!.size, text.length);
});
