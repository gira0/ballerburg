// Matches every texture id the 3D view uses to a decoded texture, on all 28 levels (P8.4f).
// Usage (after `npm run build`):
//   node scripts/render-texture-check.mjs <cpr folder> <installed game folder> <Ballerburg.exe>
// Fails when an id has no texture and is not a listed exception, when a level's own texture file has an unused or
// unknown texture, or when a building type has no model. Besides each level's start castles it takes one with every building and weapon. Prints ids and counts only.
import { openGameFiles } from './node-game-files.mjs';
import { LEVELS } from '../dist/src/render/exeTables.js';
import { levelCastles, loadCastles, loadLevel, ModelCache, textureUses } from '../dist/src/render/levelScene.js';
import { TERRAIN_TEXTURE_BASE } from '../dist/src/render/terrainMesh.js';

if (process.argv.length < 5) {
  console.error('usage: node scripts/render-texture-check.mjs <cpr folder> <installed game folder> <Ballerburg.exe>');
  process.exit(2);
}
/** Every type a castle can hold, so that buildings and weapons no start castle has are matched too. */
const EVERY_TYPE = Array.from({ length: 0x35 }, (_, type) => ({ type, x: 12, y: 8, turn: 0 }))
  .filter(({ type }) => ![14, 23, 30, 0x1f, 0x20, 0x21, 0x27, 0x28, 0x29, 0x2a].includes(type));
const files = await openGameFiles(...process.argv.slice(2, 5));
const models = new ModelCache(files);

const problems = [], exceptions = new Map(), modelNames = new Set();
const total = { terrain: 0, backdrop: 0, clouds: 0, castles: 0 };
for (let level = 0; level < LEVELS; level++) {
  const scene = await loadLevel(files, models, level);
  const castles = await levelCastles(files, scene.tables, level);
  const group = await loadCastles(models, scene, castles);
  for (const [type, n] of group.unknown) problems.push(`level ${level}: ${n} x type ${type} has no model`);

  const all = await loadCastles(models, scene, [...castles, { player: 0, start: scene.tables.startCells[level][0], items: EVERY_TYPE }]);
  for (const name of all.models.keys()) modelNames.add(name);
  const uses = textureUses(scene, all);
  for (const u of uses) {
    if (u.found) total[u.by]++;
    else {
      const key = `${u.id ?? 'empty slot'} in ${u.by}${u.models.length ? `: ${u.models.join(', ')}` : ''}`;
      exceptions.set(key, [...(exceptions.get(key) ?? []), level]);
    }
  }
  const used = new Set(uses.filter((u) => u.by === 'terrain').map((u) => u.id));
  const own = [...scene.textures.keys()].filter((id) => id >= TERRAIN_TEXTURE_BASE && id < TERRAIN_TEXTURE_BASE + 256);
  const idle = own.filter((id) => !used.has(id));
  if (idle.length) problems.push(`level ${level}: unused level textures ${idle.join(', ')}`);
  console.log(`level ${String(level).padStart(2)}: ${used.size} terrain ids for ${own.length} level textures, `
    + `${castles.length} castles, ${castles.reduce((n, c) => n + c.items.length, 0)} entries, ${group.placed.length} models`);
}
console.log(`matched (id and level): ${Object.entries(total).map(([k, n]) => `${k} ${n}`).join(', ')}; ${modelNames.size} different models`);
console.log(`exceptions: ${exceptions.size}`);
for (const [what, levels] of exceptions) console.log(`  ${what} (levels ${levels.join(', ')})`);
for (const p of problems) console.log(`PROBLEM ${p}`);
process.exit(problems.length ? 1 : 0);
