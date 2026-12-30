// The game files as a web server offers them (scripts/pages.mjs): `bundle/manifest.json` lists the assets of the
// bundle, and each one is a file of its own. The page gets File objects that fetch their content only when it is read,
// so a visit downloads what it shows and no more (P8.7f). A server without the manifest offers nothing.
import { decodeAsset, type BundleAsset } from './bundle.js';

export interface HostedAsset extends Omit<BundleAsset, 'off' | 'len'> {
  /** The stored bytes, relative to the manifest. Named by their content. */
  file: string;
}

export interface HostedManifest {
  assets: HostedAsset[];
}

type Fetch = (url: string) => Promise<Response>;

/** Told how many files are on their way whenever that changes. */
let watcher: (pending: number) => void = () => {};
let pending = 0;
/** How many files are on their way. */
export const loadingFiles = (): number => pending;
export function watchLoading(watch: (pending: number) => void): void { watcher = watch; }

/**
 * A File without content of its own. Only arrayBuffer() and text() fetch it: whatever needs a real Blob (a media
 * element, createImageBitmap) goes through mediaUrl() or through arrayBuffer().
 */
export class LazyFile extends File {
  /** Where a media element can stream the content from; undefined when the stored bytes must be decoded first. */
  readonly url: string | undefined;
  private readonly fetched: () => Promise<Blob>;

  constructor(base: string, asset: HostedAsset, get: Fetch) {
    super([], asset.path.slice(asset.path.lastIndexOf('/') + 1));
    Object.defineProperty(this, 'webkitRelativePath', { value: `bundle/${asset.path}` });
    Object.defineProperty(this, 'size', { value: asset.size });
    this.url = asset.codec === undefined ? base + asset.file : undefined;
    this.fetched = async () => {
      watcher(++pending);
      try {
        const response = await get(base + asset.file);
        if (!response.ok) throw new Error(`${asset.path}: HTTP ${response.status}`);
        return await decodeAsset({ ...asset, off: 0 }, await response.blob());
      } finally {
        watcher(--pending);
      }
    };
  }

  override async arrayBuffer(): Promise<ArrayBuffer> { return (await this.fetched()).arrayBuffer(); }
  override async text(): Promise<string> { return (await this.fetched()).text(); }
}

/** A URL for a media element: the server's own for a file that is not loaded yet, so that it streams. */
export function mediaUrl(file: File): string {
  if (!(file instanceof LazyFile)) return URL.createObjectURL(file);
  if (file.url === undefined) throw new Error(`${file.name} cannot be streamed`);
  return file.url;
}

/** The files the server under `base` (ending in "/") offers, or undefined when it has no manifest. */
export async function hostedFiles(base: string, get: Fetch = (url) => fetch(url)): Promise<LazyFile[] | undefined> {
  const response = await get(`${base}manifest.json`).catch(() => undefined);
  if (!response?.ok) return undefined;
  const manifest = await response.json().catch(() => undefined) as HostedManifest | undefined;
  if (!Array.isArray(manifest?.assets)) return undefined;
  return manifest.assets.map((asset) => new LazyFile(base, asset, get));
}
