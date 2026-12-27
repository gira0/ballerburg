// Uncompressed truecolour TGA (type 2, 24 or 32 bits, no colour map) as the game's records hold them (P8.7g): the
// header, the optional TGA 2.0 footer and the pixels. parseTga() and buildTga() are exact inverses for these files: the
// pixels go to RGBA top row first and back, and the header and footer bytes are kept as they are, so a file rebuilt
// from its pixels is byte for byte the original.

export interface TgaFile {
  /** The header (18 bytes) and any image-id field after it, as they are in the file. */
  head: Uint8Array;
  /** The 26-byte TGA 2.0 footer, or an empty array when there is none. */
  foot: Uint8Array;
  width: number;
  height: number;
  /** 24 or 32. */
  bpp: number;
  /** Top row first, RGBA, 4 bytes per pixel (alpha is 255 for 24-bit files). */
  rgba: Uint8ClampedArray;
}

const FOOTER = new TextEncoder().encode('TRUEVISION-XFILE.\x00');

/** The file as a TgaFile, or null when it is not one of the files above (other types, colour maps, odd sizes). */
export function parseTga(bytes: Uint8Array): TgaFile | null {
  if (bytes.length < 18) return null;
  const idLength = bytes[0]!;
  const colourMap = bytes[1]!;
  const type = bytes[2]!;
  if (colourMap !== 0 || type !== 2) return null;
  const width = bytes[12]! | (bytes[13]! << 8);
  const height = bytes[14]! | (bytes[15]! << 8);
  const bpp = bytes[16]!;
  const desc = bytes[17]!;
  if (bpp !== 24 && bpp !== 32) return null;
  if (width === 0 || height === 0) return null;
  const headLength = 18 + idLength;
  const pixelBytes = width * height * (bpp / 8);
  const rest = bytes.length - headLength - pixelBytes;
  if (rest !== 0 && rest !== 26) return null;
  const foot = rest === 26 ? bytes.subarray(bytes.length - 26) : new Uint8Array(0);
  if (rest === 26 && !FOOTER.every((c, i) => foot[foot.length - FOOTER.length + i] === c)) return null;
  const topFirst = (desc & 0x20) !== 0;
  const step = bpp / 8;
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const srcRow = topFirst ? row : height - 1 - row; // rows in the file: bottom first unless bit 5 says top first
    const src = headLength + srcRow * width * step;
    for (let x = 0; x < width; x++) {
      const s = src + x * step;
      const d = (row * width + x) * 4;
      rgba[d] = bytes[s + 2]!;
      rgba[d + 1] = bytes[s + 1]!;
      rgba[d + 2] = bytes[s]!;
      rgba[d + 3] = bpp === 32 ? bytes[s + 3]! : 255;
    }
  }
  return { head: bytes.slice(0, headLength), foot: foot.slice(), width, height, bpp, rgba };
}

/** The file bytes from the parts that parseTga() returned. */
export function buildTga(parts: Omit<TgaFile, 'rgba'> & { rgba: Uint8Array | Uint8ClampedArray }): Uint8Array {
  const { head, foot, width, height, bpp, rgba } = parts;
  const topFirst = (head[17]! & 0x20) !== 0;
  const step = bpp / 8;
  const headLength = head.length;
  const out = new Uint8Array(headLength + width * height * step + foot.length);
  out.set(head, 0);
  for (let row = 0; row < height; row++) {
    const dstRow = topFirst ? row : height - 1 - row;
    const dst = headLength + dstRow * width * step;
    for (let x = 0; x < width; x++) {
      const s = (row * width + x) * 4;
      const d = dst + x * step;
      out[d] = rgba[s + 2]!;
      out[d + 1] = rgba[s + 1]!;
      out[d + 2] = rgba[s]!;
      if (bpp === 32) out[d + 3] = rgba[s + 3]!;
    }
  }
  out.set(foot, headLength + width * height * step);
  return out;
}
