import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bmp24, bmp24Size, KIND_BMP, KIND_WEBP, packTex, texRecords, unpackTex } from '../src/tex.js';

// synthetic pixels only: no game content. The "WebP" in these tests is the BMP itself, so the round trip is exact.
function pixels(w: number, h: number): Uint8Array {
  const out = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { out[i * 4] = i & 255; out[i * 4 + 1] = (i * 7) & 255; out[i * 4 + 2] = (i * 13) & 255; out[i * 4 + 3] = 255; }
  return out;
}

/** A .tex file: a 24-bit BMP record (id 7) and a record of another kind (id 8), laid out as the page reads them. */
function texFile(w: number, h: number): Uint8Array {
  const bmp = bmp24(w, h, pixels(w, h));
  const other = new Uint8Array([1, 2, 3, 4, 5]);
  const record = (kind: number, id: number, body: Uint8Array): Uint8Array[] => {
    const head = new Uint8Array(20);
    const v = new DataView(head.buffer);
    v.setUint32(0, kind, true); v.setUint32(4, body.length, true); v.setUint32(16, id, true);
    return [head, body];
  };
  const parts = [new Uint8Array([2, 0, 0, 1]), ...record(KIND_BMP, 7, bmp), ...record(4, 8, other)];
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Decodes the test "WebP" (a whole BMP) back to RGBA, as a browser decoder would. */
async function decodeBmp(blob: Blob): Promise<{ width: number; height: number; rgba: Uint8ClampedArray }> {
  const b = new Uint8Array(await blob.arrayBuffer());
  const size = bmp24Size(b)!;
  const stride = (size.width * 3 + 3) & ~3;
  const rgba = new Uint8ClampedArray(size.width * size.height * 4);
  for (let y = 0; y < size.height; y++) for (let x = 0; x < size.width; x++) {
    const o = (size.height - 1 - y) * size.width * 4 + x * 4, s = 54 + y * stride + x * 3;
    rgba[o] = b[s + 2]!; rgba[o + 1] = b[s + 1]!; rgba[o + 2] = b[s]!; rgba[o + 3] = 255;
  }
  return { width: size.width, height: size.height, rgba };
}

test('a 24-bit BMP is written with its rows bottom-up in BGR order', () => {
  const w = 5, h = 3, rgba = pixels(w, h);
  const bmp = bmp24(w, h, rgba);
  assert.deepEqual(bmp24Size(bmp), { width: w, height: h });
  assert.equal(bmp.length, 54 + 3 * 16); // 5 pixels = 15 bytes, padded to 16
  const last = (h - 1) * w * 4; // the first stored row is the last image row
  assert.equal(bmp[54], rgba[last + 2]);
  assert.equal(bmp[55], rgba[last + 1]);
  assert.equal(bmp[56], rgba[last]);
});

test('packing and unpacking a texture set keeps its records and pixels', async () => {
  const w = 4, h = 2;
  const tex = texFile(w, h);
  const packed = packTex(tex, (bmp) => {
    const size = bmp24Size(bmp)!;
    return { width: size.width, height: size.height, webp: bmp };
  });
  const stored = texRecords(packed);
  const before = texRecords(tex);
  assert.equal(stored.count, before.count);
  assert.equal(stored.records[0]!.kind, KIND_WEBP);
  assert.equal(stored.records[0]!.id, 7);
  assert.equal(stored.records[1]!.kind, 4); // other records are copied as they are

  const back = await unpackTex(packed, decodeBmp);
  const rebuilt = texRecords(back);
  assert.equal(rebuilt.count, before.count);
  assert.equal(rebuilt.records[0]!.kind, KIND_BMP);
  assert.equal(rebuilt.records[0]!.id, 7);
  assert.equal(rebuilt.records[1]!.kind, 4);
  // the rebuilt 24-bit picture equals the original one
  const origPic = tex.subarray(before.records[0]!.at + 20, before.records[0]!.at + 20 + before.records[0]!.size);
  const backPic = back.subarray(rebuilt.records[0]!.at + 20, rebuilt.records[0]!.at + 20 + rebuilt.records[0]!.size);
  assert.deepEqual(backPic, origPic);
});

test('a picture whose decoded size differs is refused', async () => {
  const packed = packTex(texFile(4, 2), (bmp) => ({ width: 4, height: 2, webp: bmp }));
  await assert.rejects(unpackTex(packed, async () => ({ width: 3, height: 2, rgba: new Uint8ClampedArray(3 * 2 * 4) })), /picture is 3x2/);
});
