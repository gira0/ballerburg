// The user's own game folders as GameFiles, for the checks that run in Node (P8.4f). Needs `npm run build` first.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { GameFiles } from '../dist/src/render/gameFiles.js';

export async function openGameFiles(...places) {
  const files = new GameFiles();
  for (const place of places) {
    const picked = (full, name) => ({ path: name.split(path.sep).join('/'), read: async () => new Uint8Array(readFileSync(full)) });
    if (/\.exe$/i.test(place)) await files.add([picked(place, path.basename(place))]);
    else {
      const names = readdirSync(place, { recursive: true, withFileTypes: true }).filter((e) => e.isFile())
        .map((e) => path.join(e.parentPath, e.name));
      await files.add(names.map((n) => picked(n, path.relative(place, n))));
    }
  }
  const missing = files.missing();
  if (missing.length) throw new Error(`not found: ${missing.join('; ')}`);
  return files;
}
