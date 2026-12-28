// The game's texture sets, Graphics/*.tex, as the asset bundle stores them (P8.7e). Layout, as src/render/texFile.ts reads it:
//   u32 count (low 24 bits; the high byte is 1), then per texture: u32 kind (1 BMP, 2 TGA, 3 lossy WebP), u32 size,
//   u32 flags, u32 colour, u32 id, then `size` bytes of the picture.
// A kind 3 record holds u32 width, u32 height and the WebP of the picture. The bundle turns it back into a 24-bit BMP
// (kind 1) when the page loads it, so the page reads the same file layout as before.
import type { ImageDecoder } from './bundle.js';

export const KIND_BMP = 1;
export const KIND_TGA = 2;
export const KIND_WEBP = 3;

export class TexError extends Error {}

export interface TexRecord { readonly kind: number; readonly size: number; readonly flags: number; readonly colour: number; readonly id: number; readonly at: number }

/** The records of a .tex file, checked to fill the file exactly (same rule as the page's reader). */
export function texRecords(bytes: Uint8Array): { count: number; records: TexRecord[] } {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 4) throw new TexError('no header');
  const count = v.getUint32(0, true) & 0xffffff;
  const records: TexRecord[] = [];
  let p = 4;
  for (let i = 0; i < count; i++) {
    if (p + 20 > bytes.length) throw new TexError(`record ${i}: header past the end`);
    const kind = v.getUint32(p, true), size = v.getUint32(p + 4, true);
    records.push({ kind, size, flags: v.getUint32(p + 8, true), colour: v.getUint32(p + 12, true), id: v.getUint32(p + 16, true), at: p });
    p += 20 + size;
    if (p > bytes.length) throw new TexError(`record ${i}: ${size} bytes past the end`);
  }
  if (p !== bytes.length) throw new TexError(`${bytes.length - p} bytes after the last record`);
  return { count, records };
}

/** A 24-bit BMP of RGBA pixels (top row first), rows bottom-up as BMP stores them. Alpha is dropped. */
export function bmp24(width: number, height: number, rgba: Uint8Array | Uint8ClampedArray): Uint8Array {
  const stride = (width * 3 + 3) & ~3;
  const pixels = stride * height;
  const out = new Uint8Array(54 + pixels);
  const v = new DataView(out.buffer);
  out[0] = 0x42; out[1] = 0x4d;
  v.setUint32(2, out.length, true);
  v.setUint32(10, 54, true);
  v.setUint32(14, 40, true);
  v.setInt32(18, width, true);
  v.setInt32(22, height, true);
  v.setUint16(26, 1, true);
  v.setUint16(28, 24, true);
  v.setUint32(34, pixels, true);
  for (let y = 0; y < height; y++) {
    const src = (height - 1 - y) * width * 4; // BMP row y is image row height-1-y
    const dst = 54 + y * stride;
    for (let x = 0; x < width; x++) {
      out[dst + x * 3] = rgba[src + x * 4 + 2]!;
      out[dst + x * 3 + 1] = rgba[src + x * 4 + 1]!;
      out[dst + x * 3 + 2] = rgba[src + x * 4]!;
    }
  }
  return out;
}

/** The 24-bit BMP size and pixel sizes of a BMP, or null when it is not one the lossy path handles. */
export function bmp24Size(bytes: Uint8Array): { width: number; height: number } | null {
  if (bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d) return null;
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (v.getUint32(14, true) !== 40 || v.getUint16(28, true) !== 24 || v.getUint32(30, true) !== 0) return null;
  const width = v.getInt32(18, true), height = v.getInt32(22, true);
  if (width <= 0 || height <= 0) return null;
  return { width, height };
}

/** Stored form of a .tex file: every 24-bit BMP record becomes a kind 3 record with its lossy WebP. */
export function packTex(bytes: Uint8Array, encode: (bmp: Uint8Array) => { width: number; height: number; webp: Uint8Array }): Uint8Array {
  const { records } = texRecords(bytes);
  const parts: Uint8Array[] = [bytes.subarray(0, 4)];
  for (const r of records) {
    const head = bytes.subarray(r.at, r.at + 20);
    const picture = bytes.subarray(r.at + 20, r.at + 20 + r.size);
    if (r.kind !== KIND_BMP || bmp24Size(picture) === null) {
      parts.push(bytes.subarray(r.at, r.at + 20 + r.size));
      continue;
    }
    const { width, height, webp } = encode(picture);
    const payload = new Uint8Array(8 + webp.length);
    const pv = new DataView(payload.buffer);
    pv.setUint32(0, width, true);
    pv.setUint32(4, height, true);
    payload.set(webp, 8);
    const h = new Uint8Array(head);
    new DataView(h.buffer).setUint32(0, KIND_WEBP, true);
    new DataView(h.buffer).setUint32(4, payload.length, true);
    parts.push(h, payload);
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

/** Rebuilds the file the page reads from its stored form: kind 3 records become 24-bit BMP records again. */
export async function unpackTex(stored: Uint8Array, decode: ImageDecoder): Promise<Uint8Array> {
  const { records } = texRecords(stored);
  const parts: Uint8Array[] = [stored.subarray(0, 4)];
  for (const r of records) {
    if (r.kind !== KIND_WEBP) { parts.push(stored.subarray(r.at, r.at + 20 + r.size)); continue; }
    const v = new DataView(stored.buffer, stored.byteOffset + r.at + 20, r.size);
    const width = v.getUint32(0, true), height = v.getUint32(4, true);
    const image = await decode(new Blob([stored.subarray(r.at + 28, r.at + 20 + r.size) as BlobPart]));
    if (image.width !== width || image.height !== height) throw new TexError(`texture ${r.id}: picture is ${image.width}x${image.height}`);
    const picture = bmp24(width, height, image.rgba);
    const head = new Uint8Array(stored.subarray(r.at, r.at + 20));
    const hv = new DataView(head.buffer);
    hv.setUint32(0, KIND_BMP, true);
    hv.setUint32(4, picture.length, true);
    parts.push(head, picture);
  }
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
