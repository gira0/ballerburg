// Reader for the game's texture sets, Graphics\*.tex (P8.4f; notes/P8.4f-battle-view-3d.md, docs/spec/render.md).
//
// Layout: u32 count (low 24 bits; the high byte is 1 in every file), then per texture
//   u32 kind (1 BMP, 2 TGA), u32 size, u32 flags, u32 colour, u32 id, then `size` bytes of a complete image file.
// The id is the number the game binds the texture by. No game bytes are embedded: callers pass the user's own file.

export interface TextureImage {
  readonly id: number;
  readonly width: number;
  readonly height: number;
  /** Drawn with its alpha channel (flag bits 0 and 1). Without it the alpha in `rgba` is 255. */
  readonly alpha: boolean;
  /** Top row first, 4 bytes per pixel. */
  readonly rgba: Uint8Array;
}

export class TexFormatError extends Error {}

const KIND_BMP = 1;
const KIND_TGA = 2;
const ALPHA_FLAGS = 3;
const NO_FLAGS = 0xcccccccc; // uninitialised in the game's own files

/** The pixel source of an image, for the copy loop below. */
interface Pixels {
  readonly width: number;
  readonly height: number;
  readonly bottomUp: boolean;
  readonly stride: number;
  readonly offset: number;
  /** 1 (palette), 3 (BGR) or 4 (BGRA) */
  readonly bytes: number;
  readonly palette: number;
}

function bmpPixels(b: Uint8Array): Pixels {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length < 54 || v.getUint16(0, true) !== 0x4d42) throw new TexFormatError('BMP: no BM header');
  const headerSize = v.getUint32(14, true);
  const width = v.getInt32(18, true), rows = v.getInt32(22, true);
  const bits = v.getUint16(28, true);
  if (v.getUint32(30, true) !== 0 || (bits !== 8 && bits !== 24)) throw new TexFormatError(`BMP: ${bits} bits not supported`);
  return {
    width, height: Math.abs(rows), bottomUp: rows > 0, stride: ((width * bits + 31) >> 5) * 4,
    offset: v.getUint32(10, true), bytes: bits / 8, palette: 14 + headerSize,
  };
}

function tgaPixels(b: Uint8Array): Pixels {
  if (b.length < 18) throw new TexFormatError('TGA: short header');
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const bits = b[16]!;
  if (b[1] !== 0 || b[2] !== 2 || (bits !== 24 && bits !== 32)) throw new TexFormatError(`TGA: type ${b[2]}, ${bits} bits not supported`);
  const width = v.getUint16(12, true);
  return {
    width, height: v.getUint16(14, true), bottomUp: (b[17]! & 0x20) === 0, stride: width * (bits / 8),
    offset: 18 + b[0]!, bytes: bits / 8, palette: 0,
  };
}

function toRgba(b: Uint8Array, p: Pixels, alpha: boolean): Uint8Array {
  if (p.width <= 0 || p.height <= 0 || p.offset + p.stride * p.height > b.length) throw new TexFormatError('image data too short');
  const out = new Uint8Array(p.width * p.height * 4);
  for (let y = 0; y < p.height; y++) {
    const row = p.offset + p.stride * (p.bottomUp ? p.height - 1 - y : y);
    for (let x = 0; x < p.width; x++) {
      const at = row + x * p.bytes;
      const colour = p.bytes === 1 ? p.palette + 4 * b[at]! : at;
      const to = 4 * (y * p.width + x);
      out[to] = b[colour + 2]!;
      out[to + 1] = b[colour + 1]!;
      out[to + 2] = b[colour]!;
      out[to + 3] = alpha && p.bytes === 4 ? b[at + 3]! : 255;
    }
  }
  return out;
}

/** Decodes a BMP or TGA file of Main.cpr. A 32-bit picture keeps its alpha channel. */
export function decodeImage(id: number, image: Uint8Array): TextureImage {
  const pixels = image[0] === 0x42 && image[1] === 0x4d ? bmpPixels(image) : tgaPixels(image);
  const alpha = pixels.bytes === 4;
  return { id, width: pixels.width, height: pixels.height, alpha, rgba: toRgba(image, pixels, alpha) };
}

/** Decodes every texture of a .tex file. Throws unless the records fill the file exactly and the ids are unique. */
export function parseTexFile(bytes: Uint8Array): Map<number, TextureImage> {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 4) throw new TexFormatError('no header');
  const count = v.getUint32(0, true) & 0xffffff;
  const out = new Map<number, TextureImage>();
  let p = 4;
  for (let i = 0; i < count; i++) {
    if (p + 20 > bytes.length) throw new TexFormatError(`texture ${i}: record header past the end`);
    const kind = v.getUint32(p, true), size = v.getUint32(p + 4, true);
    const flags = v.getUint32(p + 8, true), id = v.getUint32(p + 16, true);
    p += 20;
    if (p + size > bytes.length) throw new TexFormatError(`texture ${id}: ${size} bytes past the end`);
    if (kind !== KIND_BMP && kind !== KIND_TGA) throw new TexFormatError(`texture ${id}: kind ${kind}`);
    if (out.has(id)) throw new TexFormatError(`texture ${id} twice`);
    const image = bytes.subarray(p, p + size);
    p += size;
    const pixels = kind === KIND_BMP ? bmpPixels(image) : tgaPixels(image);
    const alpha = pixels.bytes === 4 && flags !== NO_FLAGS && (flags & ALPHA_FLAGS) !== 0;
    out.set(id, { id, width: pixels.width, height: pixels.height, alpha, rgba: toRgba(image, pixels, alpha) });
  }
  if (p !== bytes.length) throw new TexFormatError(`${bytes.length - p} bytes after the last texture`);
  return out;
}
