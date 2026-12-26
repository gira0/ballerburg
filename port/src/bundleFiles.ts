// Turns the picked bundle files (`.bbas`) of the menu page into the File objects that routeGameFolder() hands to the
// page's inputs, as if the user had picked the game folder (P8.7e). Nothing is read until a file is used: each
// File is a slice of the picked bundle. Bundles are applied by their layer, so a later override replaces a file.
import { openBundle, resolveBundles, type Bundle, type ResolvedAsset } from './bundle.js';

/** The files of the bundles as a game folder pick would have them: webkitRelativePath = "bundle/<path>". */
export async function bundleFiles(picked: readonly File[]): Promise<File[]> {
  const bundles: Bundle[] = [];
  for (const file of picked) bundles.push(await openBundle(file));
  return resolveBundles(bundles).map(toFile);
}

function toFile(asset: ResolvedAsset): File {
  const name = asset.path.slice(asset.path.lastIndexOf('/') + 1);
  const file = new File([asset.blob()], name);
  Object.defineProperty(file, 'webkitRelativePath', { value: `bundle/${asset.path}` });
  return file;
}
