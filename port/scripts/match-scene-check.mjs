// Compares the 3D match picture with the match state on every level, without a browser (P8.4fa).
// Usage (after `npm run build`):
//   node scripts/match-scene-check.mjs <cpr folder> <Graphics folder> <Ballerburg.exe>
// Per level: the match and the picture stand on the same terrain and ground heights, every building of the match's castles
// is in the level's own castle list (which gives its quarter turns), every texture is there, and every muzzle lies over its
// drawn weapon. Prints counts only.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { openGameFiles } from './node-game-files.mjs';
import { castlesForLevel, parseLayoutDoc } from '../dist/src/castleLayout.js';
import { newGame } from '../dist/src/play.js';
import { castleGround, loadCastleModels, loadLevel, ModelCache, textureUses } from '../dist/src/render/levelScene.js';
import { LEVELS } from '../dist/src/render/exeTables.js';
import { campaignCastles, CastlePainter, MATCH_TYPES, modelHeights } from '../dist/src/render/matchScene.js';
import { STILL } from '../dist/src/render/motion.js';
import { WORLD_PER_UNIT } from '../dist/src/render/terrainMesh.js';
import { readShotTables } from '../dist/src/shotPhysics.js';
import { weaponCentre } from '../dist/src/sim/state.js';

const [cpr, graphics, exe] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/match-scene-check.mjs <cpr folder> <Graphics folder> <Ballerburg.exe>');
  process.exit(2);
}
const files = await openGameFiles(cpr, graphics, exe);
const models = new ModelCache(files);
const layouts = parseLayoutDoc(JSON.parse(readFileSync(path.join(cpr, 'castle_layouts.json'), 'utf8')));
const shots = readShotTables(await files.program());
/** Render units a castle's ground may differ between match (at its palace) and picture (at its start corner). */
const GROUND_GAP = 1;

const problems = [];
const total = { buildings: 0, weapons: 0, models: 0, turned: 0 };
for (let level = 0; level < LEVELS; level++) {
  const scene = await loadLevel(files, models, level);
  const plateaus = await campaignCastles(files, scene);
  const matchModels = await loadCastleModels(models, scene.tables);
  const { sim } = newGame(scene.collision, shots, 1, castlesForLevel(layouts, level)).match;
  const painter = new CastlePainter(sim, matchModels, scene.tables, (c) => castleGround(scene, c), plateaus);
  const still = painter.update();
  const group = { ...still, placed: [...still.placed, ...painter.swaying(STILL)] };
  if (painter.update() !== null) problems.push(`level ${level}: a second picture of the same state`);
  const heights = modelHeights(matchModels, scene.tables);
  for (const type of MATCH_TYPES) if (!(heights.get(type) > 0)) problems.push(`type ${type}: height ${heights.get(type)}`);
  for (const [side, castle] of sim.castles.entries()) {
    const gap = Math.abs(castle.ground / WORLD_PER_UNIT - castleGround(scene, { player: side, start: castle.start, items: [] }));
    if (gap > GROUND_GAP) problems.push(`level ${level}, side ${side}: ground differs by ${gap.toFixed(1)}`);
    total.buildings += castle.cells.filter((c) => c).length;
    for (const w of castle.weapons) {
      if (!w) continue;
      total.weapons++;
      const [x, z] = weaponCentre(castle, w).map((v) => v / WORLD_PER_UNIT);
      if (!group.placed.some((p) => p.layer === 'solid' && Math.hypot(p.at[3] - x, p.at[11] - z) < 0.01)) {
        problems.push(`level ${level}, side ${side}: no model at the place of weapon type ${w.type}`);
      }
    }
  }
  // Walls (0 to 11) turn with their neighbours, and platforms (0x1f up) come with their weapons.
  const own = sim.castles.flatMap((c) => c.cells).filter((c) => c && c.type > 11 && c.type < 0x1f).length;
  if (painter.turned !== own) problems.push(`level ${level}: turns for ${painter.turned} of ${own} buildings`);
  total.turned += painter.turned;
  total.models += group.placed.length;
  for (const u of textureUses(scene, group)) if (!u.found) problems.push(`level ${level}: no texture ${u.id} (${u.models.join(', ')})`);
}
console.log(`${LEVELS} levels: ${Object.entries(total).map(([k, n]) => `${n} ${k}`).join(', ')}`);
for (const p of [...new Set(problems)]) console.log(`PROBLEM ${p}`);
process.exit(problems.length ? 1 : 0);
