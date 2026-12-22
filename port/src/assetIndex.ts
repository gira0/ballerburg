// Joins the manifest of tools_src/cpr_extract.py with the one of tools_src/image_formats.py into the
// port's asset index: which PNG belongs to which name in the game archive.

export interface CprEntry { file: string; names: string[] }
export interface ImageItem { src: string; kind: string; status: string; w?: number; h?: number; out?: string }
export interface Asset { name: string; png: string; w: number; h: number; kind: string }

export interface AssetIndex {
  assets: Asset[];
  /** decoded images whose archive entry has no name */
  unnamed: string[];
}

export function buildAssetIndex(entries: CprEntry[], images: ImageItem[]): AssetIndex {
  const names = new Map(entries.map((e) => [e.file, e.names]));
  const assets: Asset[] = [];
  const unnamed: string[] = [];
  for (const i of images) {
    if (i.status !== 'ok') continue;
    if (i.out === undefined || i.w === undefined || i.h === undefined) throw new Error(`incomplete item ${i.src}`);
    const own = names.get(i.src) ?? [];
    if (own.length === 0) unnamed.push(i.out);
    for (const name of own) assets.push({ name: name.replaceAll('\\', '/'), png: i.out, w: i.w, h: i.h, kind: i.kind });
  }
  assets.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { assets, unnamed };
}
