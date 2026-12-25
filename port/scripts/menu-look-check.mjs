// Compares every drawing call of the port's menus with the original's (P8.4h). Needs the user's own files:
//   python3 -I tools_src/menu_paint.py --json extracted_out/menu_paint.json     (in the repository root)
//   cd port && npm run build && node scripts/menu-look-check.mjs [../extracted_out/port/cpr [../extracted_out/menu_paint.json]]
// Prints counts only, never a text of the game.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeImage } from '../dist/src/render/texFile.js';
import { FONTS, GameFont } from '../dist/src/render/gameFont.js';
import { parsePhrases } from '../dist/src/ui/hudArt.js';
import { controlsOf } from '../dist/src/menu/menuPages.js';
import { paintMenu } from '../dist/src/menu/menuPaint.js';
import { flat, flatGame, notYet, viewOf } from '../dist/test/menuScenes.js';

const [cpr = '../extracted_out/port/cpr', scenesFile = '../extracted_out/menu_paint.json'] = process.argv.slice(2);
const entries = new Map(JSON.parse(readFileSync(`${cpr}/manifest.json`, 'utf8')).records
  .filter((r) => r.name && r.file).map((r) => [r.name.toLowerCase(), r.file]));
const record = (name) => new Uint8Array(readFileSync(`${cpr}/${entries.get(name.toLowerCase())}`));
const strings = (name) => parsePhrases(record(`Data\\${name}.dat`), record(`Data\\${name}pointer.dat`));
const tips = strings('ml_tooltips'), phrases = strings('ml_phrasen');
const fonts = Object.fromEntries(Object.entries(FONTS).map(([k, spec]) =>
  [k, new GameFont(decodeImage(0, record(`Images\\Fonts\\${spec.file}.tga`)), spec)]));
const words = { tip: (i) => tips[i] ?? '', phrase: (i) => phrases[i] ?? '', length: (font, text) => fonts[font].length(text) };

let same = 0, off = 0, areas = 0, bad = 0;
const pictures = new Set();
const scenes = JSON.parse(readFileSync(scenesFile, 'utf8'));
for (const scene of scenes) {
  const view = viewOf(scene);
  const controls = controlsOf(view);
  const missing = controls.filter((c) => notYet(view).includes(c.key));
  // A switched-off control differs from the game's in its state only.
  const plain = (line) => {
    for (const c of missing) {
      const place = ` ${c.x} ${c.y} ${c.w} ${c.h}`;
      if (line.startsWith('picture') && line.endsWith(place)) { off += 1; return `off ${c.key}`; }
      if (line.startsWith(`text 1024font_12.tga ${c.x + 54} `)) return line.replace(/ff[0-9a-f]{6} 3/, '');
    }
    return line;
  };
  const ours = paintMenu(view, words);
  for (const c of ours) if (c.kind === 'picture') pictures.add(c.name);
  const a = ours.map(flat).map(plain), b = scene.calls.map(flatGame).map(plain);
  const first = a.findIndex((line, i) => line !== b[i]);
  if (first >= 0 || a.length !== b.length) {
    bad += 1;
    if (process.env.DUMP === scene.name) console.log(a.slice(20).join('\n'), '\n--- game\n', b.slice(20).join('\n'));
    if (process.env.SHOW) console.log(`${scene.name}: ${a.length} calls, original ${b.length}, first difference at ${first}\n   ours ${a[first]}\n   game ${b[first]}`);
  } else same += a.length;
  const ourHits = controls.map((c) => [c.id, c.x, c.y, c.w, c.h].join()).sort();
  // The game keeps the six buttons of the options page as items on every row; the port has those that are drawn.
  const drawn = (h) => scene.calls.some((c) => c.kind === 'picture' && c.box[0] === h[1] && c.box[1] === h[2] && c.box[2] === 23);
  assert.deepEqual(ourHits, scene.hits.filter((h) => !(h[0] >= 1040 && h[0] <= 1045 && scene.page === 0x19 && !drawn(h)))
    .map((h) => h.slice(0, 5).join()).sort(), `${scene.name}: hit areas`);
  areas += controls.length;
}
assert.equal(bad, 0, `${bad} of ${scenes.length} scenes differ (SHOW=1 prints where)`);
console.log(`${scenes.length} menu scenes: ${same} drawing calls and ${areas} hit areas equal the original's; ${off} pictures of buttons are off in the port`);
const lost = [...pictures].filter((name) => !entries.has(name.toLowerCase()));
console.log(`${pictures.size} pictures used, ${lost.length} not in the archive under this name${lost.length ? `: ${lost.join(', ')}` : ''}`);
