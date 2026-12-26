// First asset-pipeline step (P8.2): run our own extractors on the user's Main.cpr and write
// extracted_out/port/ (gitignored): images as PNG plus assets.json, and castles.json from the EXE (P8.5ea).
// Nothing here is committed.
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildAssetIndex } from './assetIndex.js';
import { convertVideos } from './videoConvert.js';

const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/src/ -> repository root
const archive = `${root}extracted/Data/Main.cpr`;
const out = `${root}extracted_out/port`;
if (!existsSync(archive)) {
  console.error(`no game media at ${archive} (run ./setup.sh)`);
  process.exit(1);
}
const python = (tool: string, ...args: string[]): void => {
  execFileSync('python3', ['-I', `${root}tools_src/${tool}`, ...args], { stdio: 'inherit' });
};
python('cpr_extract.py', archive, '--out', `${out}/cpr`);
python('image_formats.py', `${out}/cpr`, '--out', `${out}/images`);
// Castle anchors of every level from the EXE start table (P8.5ea): numbers only, written next to the manifest.
const exe = `${root}extracted/exe/Ballerburg.exe`;
if (existsSync(exe)) {
  python('castle_anchors.py', exe, '--out', `${out}/cpr/castles.json`);
  python('castle_layout.py', `${out}/cpr`, '--match', `${out}/cpr/castle_layouts.json`); // the buildings of every castle (P8.5ef)
} else console.warn(`no ${exe}: castles.json and castle_layouts.json not written (the page then uses placeholder castles)`);
const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'));
const index = buildAssetIndex(read(`${out}/cpr/manifest.json`).entries, read(`${out}/images/manifest.json`).items);
writeFileSync(`${out}/assets.json`, JSON.stringify(index, null, 1));
console.log(`${out}/assets.json: ${index.assets.length} named images, ${index.unnamed.length} without a name`);
convertVideos(`${root}extracted/Videos`, `${out}/videos`); // P8.4g

// `--game <folder>`: also copy the converted data into the installed game's folder, as <folder>/port/cpr and <folder>/port/videos.
// Then one pick of that folder on the menu page brings everything (src/gameFolder.ts). Nothing else of the game is copied.
const flag = process.argv.indexOf('--game');
if (flag >= 0) {
  const game = process.argv[flag + 1];
  if (!game) throw new Error('--game needs the folder of the installed game');
  cpSync(`${out}/cpr`, `${game}/port/cpr`, { recursive: true });
  cpSync(`${out}/videos`, `${game}/port/videos`, { recursive: true });
  console.log(`copied the converted data into ${game}/port`);
}
