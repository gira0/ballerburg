// Turns the picked bundle files (`.bbas`) of the menu page into the File objects that routeGameFolder() hands to the
// page's inputs, as if the user had picked the game folder (P8.7e). A file stored compressed is decompressed when it is
// handed over; the others are slices of the picked bundle. Bundles are applied by their layer, so a later override
// replaces a file.
import { openBundle, resolveBundles, type Bundle, type ResolvedAsset } from './bundle.js';

/** The files of the bundles as a game folder pick would have them: webkitRelativePath = "bundle/<path>". */
export async function bundleFiles(picked: readonly File[]): Promise<File[]> {
  const bundles: Bundle[] = [];
  for (const file of picked) bundles.push(await openBundle(file));
  // Decompression runs in batches: a few files at a time keeps the memory down and the pick quick.
  const assets = resolveBundles(bundles);
  const files: File[] = [];
  for (let at = 0; at < assets.length; at += BATCH) files.push(...await Promise.all(assets.slice(at, at + BATCH).map(toFile)));
  return files;
}

const BATCH = 16;

async function toFile(asset: ResolvedAsset): Promise<File> {
  const name = asset.path.slice(asset.path.lastIndexOf('/') + 1);
  const file = new File([await asset.load()], name);
  Object.defineProperty(file, 'webkitRelativePath', { value: `bundle/${asset.path}` });
  return file;
}
