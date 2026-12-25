// Compares the port's ground, light, sky and trees of all 28 levels with the original's (P8.4o). The answers come from
//   python3 -I tools_src/terrain_vectors.py --levels extracted_out/cpr/Main/entries extracted_out/terrain_check
// and hold game data, as do the inputs: keep both out of git.
// Usage, after npm run build: node scripts/terrain-original-check.mjs CPR_ENTRIES CHECK_DIR EXE [INSTALLED_GRAPHICS]
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadCollisionTables } from '../dist/src/collision.js';
import { parseHmm } from '../dist/src/levelFiles.js';
import { readRenderTables } from '../dist/src/render/exeTables.js';
import { HourColours } from '../dist/src/render/hourColours.js';
import { plantTrees } from '../dist/src/render/scenery.js';
import { skyColours } from '../dist/src/render/sky.js';
import { buildTerrain, terrainColours } from '../dist/src/render/terrainMesh.js';
import { parseTexFile } from '../dist/src/render/texFile.js';
import { hourOfClock } from '../dist/src/sim/daytime.js';
import { canonicalGround, canonicalTrees } from '../dist/test/terrainCanon.js';

const [entries, checkDir, exePath, graphics] = process.argv.slice(2);
if (!exePath) throw new Error('usage: terrain-original-check.mjs CPR_ENTRIES CHECK_DIR EXE [INSTALLED_GRAPHICS]');
const names = new Map(readdirSync(entries).map((n) => [n.slice(n.indexOf('_') + 1).toLowerCase(), n]));
const two = (n) => String(n).padStart(2, '0');
const record = (level, suffix) => new Uint8Array(readFileSync(join(entries, names.get(`level${two(level)}.${suffix}.bin`))));
const { corners: turns } = readRenderTables(new Uint8Array(readFileSync(exePath)));
const failures = [];
const count = { cells: 0, hours: 0, seeds: 0, trees: 0, leftOfWorld: 0, tiles: 0 };

for (let level = 0; level < 28; level++) {
  const fail = (what) => failures.push(`level ${level}: ${what}`);
  const original = (file) => readFileSync(join(checkDir, `level${two(level)}.${file}`));
  const pln = record(level, 'pln'), alpha = record(level, 'alp'), sky = record(level, 'him');
  const mesh = buildTerrain(parseHmm(pln), turns);
  if (!canonicalGround(mesh).equals(original('ground'))) fail('ground differs');
  count.cells += 127 * 127;

  const picture = new Uint8Array(original('rgba'));
  const ground = new HourColours(), dome = new HourColours();
  const answers = JSON.parse(original('json').toString());
  for (const { setting, clock, sky: want } of answers.light) {
    const hour = hourOfClock(clock, setting);
    const colours = ground.at(hour, (tile) => terrainColours(picture, alpha, tile));
    if (!Buffer.from(colours).equals(original(`light-${setting}-${clock}`))) fail(`light differs, setting ${setting}, clock ${clock}`);
    const rings = dome.at(hour, (tile) => skyColours(sky, tile)), bytes = Buffer.from(want, 'hex');
    for (let ring = 1; ring <= 8; ring++) {
      for (let k = 0; k < 3; k++) {
        if (rings[ring * 33 * 3 + k] !== bytes[4 * (8 - ring) + k]) fail(`sky differs, setting ${setting}, clock ${clock}, ring ${ring}`);
      }
    }
    count.hours++;
  }

  const tables = loadCollisionTables(pln, record(level, 'hmm')), density = record(level, 'tre');
  for (const { seed, trees } of answers.trees) {
    const planted = plantTrees(density, tables, seed);
    const want = canonicalTrees(trees.map(([x, y, z, halfWidth, halfHeight, pictureId, corner]) =>
      ({ x, y, z, halfWidth, halfHeight, picture: pictureId, corner })));
    if (planted.length !== trees.length || !canonicalTrees(planted).equals(want)) fail(`trees differ, seed ${seed}`);
    count.seeds++;
    count.trees += trees.length;
    count.leftOfWorld += planted.filter((t) => t.x * 51.2 < -0x8000).length;
  }

  // The texture coordinates assume ground tiles of 128 pixels.
  if (graphics) {
    for (const [id, image] of parseTexFile(new Uint8Array(readFileSync(join(graphics, `Level${two(level)}.tex`))))) {
      if (image.width !== 128 || image.height !== 128) fail(`texture ${id} is ${image.width} x ${image.height}`);
      count.tiles++;
    }
  }
}
console.log(`${count.cells} cells, ${count.hours} hours of light and sky, ${count.seeds} seeds with ${count.trees} trees `
  + `(${count.leftOfWorld} left of the world)${graphics ? `, ${count.tiles} ground textures of 128 x 128` : ''}`);
for (const f of failures) console.log(f);
console.log(failures.length ? `${failures.length} differences` : 'no differences');
process.exitCode = failures.length ? 1 : 0;
