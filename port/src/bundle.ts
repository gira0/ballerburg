import { buildTga } from './tga.js';
import { unpackTex } from './tex.js';
// The one-file asset bundle (P8.7e): every converted and copied game file the page reads, in one file the user picks once.
// Format BBAS, version 1 (see port/docs/asset-bundle.md):
//   bytes 0-3   "BBAS"
//   bytes 4-7   header length N (uint32, little endian)
//   bytes 8..   header: N bytes of UTF-8 JSON (format, version, layer, assets)
//   then        the payload: each unique file content once; an asset points at its bytes by `off` and `size`
//               (offsets count from the start of the payload).
// An asset has a stable `id` (a game record name such as `cpr:data\ml_phrasen.dat`, or the path of a file) and the
// `path` the page reads it under. A later bundle (higher `layer`) replaces an earlier asset with the same id, so a
// better file (say a higher-resolution texture) can be shipped as a small override bundle without rebuilding the rest.
// Reading is lazy: only the header is read when a bundle is opened; each file is a slice of the picked File.
// No node imports here: the same code runs in the browser and in the tests.

export const BUNDLE_MAGIC = 'BBAS';
export const BUNDLE_VERSION = 1;
const HEADER_LIMIT = 16 * 1024 * 1024;

export interface BundleAsset {
  /** Stable name of the asset, the same in every version of the bundle. */
  id: string;
  /** Where the page reads it, relative to the game folder ("/" separated, no "..", not absolute). */
  path: string;
  /** Offset of the content from the start of the payload. */
  off: number;
  size: number;
  /** Hex SHA-256 of the content; the writer uses it to store equal files once. */
  sha256: string;
  /** Bytes stored in the payload, when they differ from `size` (compressed). */
  len?: number;
  /**
   * How the stored bytes become the content. "deflate" is zlib, read with DecompressionStream("deflate"). "tga-webp" is
   * lossless WebP of the pixels of an uncompressed TGA (src/tga.ts); `tga` holds its header and footer in hex.
   */
  codec?: 'deflate' | 'tga-webp' | 'tex-webp';
  tga?: { head: string; foot: string; width: number; height: number; bpp: number };
}

/** Decodes an image to RGBA, top row first, with no colour conversion and no premultiplication. */
export type ImageDecoder = (blob: Blob) => Promise<{ width: number; height: number; rgba: Uint8ClampedArray }>;

/** The browser's decoder (createImageBitmap). Node tools set their own with setImageDecoder(). */
let imageDecoder: ImageDecoder = async (blob) => {
  const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(bitmap, 0, 0);
  const { width, height } = bitmap;
  const rgba = ctx.getImageData(0, 0, width, height).data;
  bitmap.close();
  return { width, height, rgba };
};

export function setImageDecoder(decoder: ImageDecoder): void {
  imageDecoder = decoder;
}

const fromHex = (hex: string): Uint8Array => {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
  return out;
};

export interface BundleHeader {
  format: 'ballerburg-bundle';
  version: number;
  /** 0 for the base bundle, higher numbers for overrides applied after it. */
  layer: number;
  assets: BundleAsset[];
}

/** What a bundle is read from: a File or a Blob (both have size and slice). */
export interface BlobSource {
  readonly size: number;
  slice(start: number, end: number): Blob;
}

export interface Bundle {
  header: BundleHeader;
  source: BlobSource;
  /** Where the payload starts in the source. */
  payload: number;
}

/** An asset that a set of bundles resolves to: the newest content of its id, under its path. */
export interface ResolvedAsset {
  id: string;
  path: string;
  layer: number;
  size: number;
  sha256: string;
  /** The content, decompressed when the payload holds it compressed. */
  load(): Promise<Blob>;
  read(): Promise<Uint8Array>;
}

export class BundleError extends Error {}

const isSafePath = (path: string): boolean =>
  path.length > 0 && !path.startsWith('/') && !/^[A-Za-z]:/.test(path) && !path.split('/').includes('..') && !path.includes('\\');

/** Reads and checks the header of a bundle. Throws BundleError for anything that is not a valid version-1 bundle. */
export async function openBundle(source: BlobSource): Promise<Bundle> {
  if (source.size < 8) throw new BundleError('not a bundle: too short');
  const start = new Uint8Array(await source.slice(0, 8).arrayBuffer());
  if (String.fromCharCode(...start.subarray(0, 4)) !== BUNDLE_MAGIC) throw new BundleError('not a bundle: wrong magic');
  const length = new DataView(start.buffer).getUint32(4, true);
  if (length === 0 || length > HEADER_LIMIT || 8 + length > source.size) throw new BundleError('not a bundle: bad header length');
  const payload = 8 + length;
  let header: BundleHeader;
  try {
    header = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(await source.slice(8, payload).arrayBuffer()));
  } catch {
    throw new BundleError('not a bundle: header is not JSON');
  }
  if (header.format !== 'ballerburg-bundle' || header.version !== BUNDLE_VERSION) {
    throw new BundleError(`unsupported bundle: ${String(header.format)} version ${String(header.version)}`);
  }
  if (!Number.isInteger(header.layer) || header.layer < 0 || !Array.isArray(header.assets)) throw new BundleError('bad bundle header');
  const ids = new Set<string>();
  for (const a of header.assets) {
    if (typeof a.id !== 'string' || a.id === '' || ids.has(a.id)) throw new BundleError(`bad or repeated id ${String(a.id)}`);
    ids.add(a.id);
    if (typeof a.path !== 'string' || !isSafePath(a.path)) throw new BundleError(`unsafe path in ${a.id}`);
    const stored = a.len ?? a.size;
    if (!Number.isSafeInteger(a.off) || !Number.isSafeInteger(a.size) || !Number.isSafeInteger(stored) || a.off < 0 || a.size < 0
      || stored < 0 || a.off + stored > source.size - payload) throw new BundleError(`asset ${a.id} lies outside the file`);
    if (a.codec !== undefined && a.codec !== 'deflate' && a.codec !== 'tga-webp' && a.codec !== 'tex-webp') throw new BundleError(`unknown codec ${String(a.codec)} in ${a.id}`);
    if (a.codec === 'tga-webp' && (a.tga === undefined || typeof a.tga.head !== 'string' || typeof a.tga.foot !== 'string')) throw new BundleError(`no TGA parts in ${a.id}`);
  }
  return { header, source, payload };
}

/**
 * The assets that a set of bundles resolve to. Bundles are applied by `layer` (then in the given order). A later asset
 * replaces an earlier one with the same id or the same path, so an override may name a file by either.
 */
export function resolveBundles(bundles: readonly Bundle[]): ResolvedAsset[] {
  const ordered = bundles.map((bundle, order) => ({ bundle, order })).sort((a, b) => a.bundle.header.layer - b.bundle.header.layer || a.order - b.order);
  const byId = new Map<string, ResolvedAsset>();
  const idOfPath = new Map<string, string>();
  for (const { bundle } of ordered) {
    const { source, payload, header } = bundle;
    for (const a of header.assets) {
      // A file that replaces another one under the same path, or the same id, takes its place.
      const old = idOfPath.get(a.path);
      if (old !== undefined) { byId.delete(old); idOfPath.delete(a.path); }
      const same = byId.get(a.id);
      if (same !== undefined) { byId.delete(a.id); idOfPath.delete(same.path); }
      const from = payload + a.off;
      const stored = a.len ?? a.size;
      const load = async (): Promise<Blob> => {
        const bytes = source.slice(from, from + stored);
        if (a.codec === undefined) return bytes;
        if (a.codec === 'tga-webp') {
          // lossless WebP of the pixels: decode, then rebuild the file from its header, pixels and footer
          const tga = a.tga!;
          const image = await imageDecoder(bytes);
          if (image.width !== tga.width || image.height !== tga.height) throw new BundleError(`${a.id}: picture is ${image.width}x${image.height}`);
          const file = buildTga({ head: fromHex(tga.head), foot: fromHex(tga.foot), width: tga.width, height: tga.height, bpp: tga.bpp, rgba: image.rgba });
          if (file.length !== a.size) throw new BundleError(`${a.id}: ${file.length} bytes rebuilt, expected ${a.size}`);
          return new Blob([file as BlobPart]);
        }
        if (a.codec === 'tex-webp') {
          // a texture set with its 24-bit pictures as lossy WebP (src/tex.ts): rebuilt into the file the page reads.
          // Lossy, so it is not byte-equal to the original: the size is what the header says the rebuilt file has.
          const file = await unpackTex(new Uint8Array(await bytes.arrayBuffer()), imageDecoder);
          return new Blob([file as BlobPart]);
        }
        // zlib stream: the content is the decompressed bytes, checked against the size the header declares
        const out = await new Response(bytes.stream().pipeThrough(new DecompressionStream('deflate'))).blob();
        if (out.size !== a.size) throw new BundleError(`${a.id}: ${out.size} bytes after decompression, expected ${a.size}`);
        return out;
      };
      byId.set(a.id, {
        id: a.id,
        path: a.path,
        layer: header.layer,
        size: a.size,
        sha256: a.sha256,
        load,
        read: async () => new Uint8Array(await (await load()).arrayBuffer()),
      });
      idOfPath.set(a.path, a.id);
    }
  }
  return [...byId.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
}

/** A file to put into a bundle: its id, path, size and content hash. `codec` says how it is stored, if not as is. */
export interface SourceFile {
  id: string;
  path: string;
  size: number;
  sha256: string;
  codec?: { name: 'deflate' | 'tga-webp' | 'tex-webp'; len: number; tga?: BundleAsset['tga'] };
}

/** Where one unique content sits in the payload: the first source file with that hash is the one to read from. */
export interface PayloadBlob {
  sha256: string;
  off: number;
  /** Bytes in the payload (the compressed length when the file is stored compressed). */
  size: number;
  from: number;
}

/**
 * The header and the payload layout for a set of files. Equal contents share one place in the payload (`blobs`).
 * Throws when two files have the same id or path.
 */
export function layoutBundle(files: readonly SourceFile[], layer: number): { header: BundleHeader; blobs: PayloadBlob[]; payloadSize: number } {
  const ids = new Set<string>();
  const paths = new Set<string>();
  const place = new Map<string, PayloadBlob>();
  const blobs: PayloadBlob[] = [];
  let payloadSize = 0;
  const assets: BundleAsset[] = files.map((f, index) => {
    if (ids.has(f.id)) throw new BundleError(`two files with the id ${f.id}`);
    if (paths.has(f.path)) throw new BundleError(`two files with the path ${f.path}`);
    if (!isSafePath(f.path)) throw new BundleError(`unsafe path ${f.path}`);
    ids.add(f.id);
    paths.add(f.path);
    let blob = place.get(f.sha256);
    const len = f.codec?.len ?? f.size;
    if (blob === undefined) {
      blob = { sha256: f.sha256, off: payloadSize, size: len, from: index };
      place.set(f.sha256, blob);
      blobs.push(blob);
      payloadSize += len;
    }
    const asset: BundleAsset = { id: f.id, path: f.path, off: blob.off, size: f.size, sha256: f.sha256 };
    if (f.codec !== undefined) {
      asset.len = f.codec.len;
      asset.codec = f.codec.name;
      if (f.codec.tga !== undefined) asset.tga = f.codec.tga;
    }
    return asset;
  });
  const header: BundleHeader = { format: 'ballerburg-bundle', version: BUNDLE_VERSION, layer, assets };
  return { header, blobs, payloadSize };
}

/** The first bytes of a bundle: magic, header length and the header JSON. */
export function encodeHeader(header: BundleHeader): Uint8Array {
  const json = new TextEncoder().encode(JSON.stringify(header));
  if (json.length > HEADER_LIMIT) throw new BundleError('header too large');
  const out = new Uint8Array(8 + json.length);
  out.set(new TextEncoder().encode(BUNDLE_MAGIC), 0);
  new DataView(out.buffer).setUint32(4, json.length, true);
  out.set(json, 8);
  return out;
}
