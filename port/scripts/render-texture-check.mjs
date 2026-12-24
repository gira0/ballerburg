// Matches every model and texture the 3D view uses to a decoded one, on all 28 levels (P8.4f, P8.4fb).
// Usage (after `npm run build`):
//   node scripts/render-texture-check.mjs <cpr folder> <installed game folder> <Ballerburg.exe>
// Fails when an id has no texture and is not a listed exception, when a level's own texture file has an unused or
// unknown texture, or when a building type has no model. Besides each level's start castles it takes one with every
// building and weapon in every state: each damage step, unfinished, destroyed, just fired. Then it lists the models of the
// game's folders that no state uses. Prints ids, names and counts only.
import { openGameFiles } from './node-game-files.mjs';
import { FULL_DURABILITY } from '../dist/src/damage.js';
import { castleModelNames, FIRST_WEAPON } from '../dist/src/render/castleModels.js';
import { LEVELS } from '../dist/src/render/exeTables.js';
import { castleGroup, levelCastles, loadCastleModels, loadLevel, ModelCache, textureUses } from '../dist/src/render/levelScene.js';
import { STILL } from '../dist/src/render/motion.js';
import { TREE_PICTURES } from '../dist/src/render/scenery.js';
import { TERRAIN_TEXTURE_BASE } from '../dist/src/render/terrainMesh.js';

if (process.argv.length < 5) {
  console.error('usage: node scripts/render-texture-check.mjs <cpr folder> <installed game folder> <Ballerburg.exe>');
  process.exit(2);
}
/** Every type a castle can hold, so that buildings and weapons no start castle has are matched too. */
const SHARES = [1, 0.7, 0.45, 0.3, 0.05];
const STATES = [...SHARES.map((share) => ({ share })), { share: 1, unbuilt: 0.5 }, { share: 1, destroyed: true }, { share: 1, sinceShot: 1 }];
const EVERY_TYPE = Array.from({ length: 0x36 }, (_, type) => ({ type, x: 12, y: 8, turn: 0 }))
  .filter(({ type }) => ![14, 23, 30, 0x1f, 0x20, 0x21, 0x27, 0x28, 0x29, 0x2a].includes(type))
  .flatMap((item) => STATES.map(({ share, ...state }) =>
    ({ ...item, ...state, ...(item.type < FIRST_WEAPON ? { durability: Math.ceil(FULL_DURABILITY[item.type] * share) } : {}) })));
const files = await openGameFiles(...process.argv.slice(2, 5));
const models = new ModelCache(files);

const problems = [], exceptions = new Map(), modelNames = new Set();
const total = { terrain: 0, backdrop: 0, clouds: 0, castles: 0 };
let trees = 0, known = [];
for (let level = 0; level < LEVELS; level++) {
  const scene = await loadLevel(files, models, level);
  const castles = await levelCastles(files, scene.tables, level);
  const parts = await loadCastleModels(models, scene.tables);
  known = [...parts.keys()];
  const group = castleGroup(scene, parts, castles);
  for (const [type, n] of group.unknown) problems.push(`level ${level}: ${n} x type ${type} has no model`);

  if (group.placed.every((p) => p.layer !== 'shadow') || group.placed.every((p) => p.layer !== 'windows')) {
    problems.push(`level ${level}: no shadows or no lit windows`);
  }
  // A level has 666 trees of each kind that its density table (three layers of 0x1000 bytes) knows.
  const density = await files.record(`level\\level${String(level).padStart(2, '0')}.tre`);
  const kinds = [0, 1, 2].filter((k) => density.subarray(0x1000 * k, 0x1000 * (k + 1)).some((v) => v > 0)).length;
  if (scene.trees.length !== 666 * kinds || scene.treePictures.length !== TREE_PICTURES) problems.push(`level ${level}: trees missing`);
  trees += scene.trees.length;

  const every = EVERY_TYPE.map((item) => ({ player: 0, start: scene.tables.startCells[level][0], items: [item] }));
  const all = castleGroup(scene, parts, [...castles, ...every]);
  for (const p of all.placed) modelNames.add(p.model);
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
    + `${castles.length} castles, ${castles.reduce((n, c) => n + c.items.length, 0)} entries, ${group.placed.length} models, `
    + `${scene.trees.length} trees`);
}
console.log(`matched (id and level): ${Object.entries(total).map(([k, n]) => `${k} ${n}`).join(', ')}; ${modelNames.size} different models`);
console.log(`trees ${trees}, tree pictures ${LEVELS * TREE_PICTURES}`);
// Flags wave: the pictures of other moments.
for (let flag = 1; flag < 11; flag++) {
  const scene = await loadLevel(files, models, 0);
  const parts = await loadCastleModels(models, scene.tables);
  const group = castleGroup(scene, parts, [{ player: 0, start: scene.tables.startCells[0][0], items: EVERY_TYPE }], { ...STILL, flag });
  for (const p of group.placed) modelNames.add(p.model);
}
const listed = new Set(castleModelNames((await loadLevel(files, models, 0)).tables.damageStages));
for (const name of modelNames) if (!listed.has(name)) problems.push(`${name} is not in the list of models to load`);
for (const name of listed) if (!modelNames.has(name)) problems.push(`${name} is loaded but never shown`);
const idle = files.names().filter((n) => /^objects\\(buildings|shadows|lightobjects|lightobjectsalien|groundplanes|objects)\\/.test(n)
  && !/_lp\.7do$/.test(n) && !listed.has(n));
console.log(`${known.length} castle models loaded, all shown in some state; on the media but not used (${idle.length}):`);
console.log(`  ${idle.map((n) => n.slice('objects\\'.length)).sort().join(', ')}`);
console.log(`exceptions: ${exceptions.size}`);
for (const [what, levels] of exceptions) console.log(`  ${what} (levels ${levels.join(', ')})`);
for (const p of problems) console.log(`PROBLEM ${p}`);
process.exit(problems.length ? 1 : 0);
