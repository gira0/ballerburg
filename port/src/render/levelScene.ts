// Loads everything the 3D view draws for one level (P8.4f), after the level loader FUN_00436330.
import { castleGridToWorld } from '../castles.js';
import { loadCollisionTables, type CollisionTables } from '../collision.js';
import { parseHmm, type HmmGrid } from '../levelFiles.js';
import { castleModelNames, castleScene, flatOf, parseLevelRecord, parsePlateau, type CastleInput, type PlacedModel } from './castleModels.js';
import { LEVELS, readRenderTables, type RenderTables } from './exeTables.js';
import { type GameFiles } from './gameFiles.js';
import { parseModel, type MeshPart } from './models.js';
import { STILL, type MotionState } from './motion.js';
import { plantTrees, treePictures, type Tree } from './scenery.js';
import { SKY_BYTES } from './sky.js';
import { buildTerrain, CELL_UNITS, groundAt, WORLD_PER_UNIT, type TerrainMesh } from './terrainMesh.js';
import { decodeImage, parseTexFile, type TextureImage } from './texFile.js';

/** Level looks; the building and ground sets are named after them. */
export function themeOf(level: number): string {
  if (!Number.isInteger(level) || level < 0 || level >= LEVELS) throw new RangeError(`level ${level}`);
  if (level < 6) return 'Grass';
  if (level % 7 === 6) return 'Alien';
  return ['Wueste', 'Schnee', 'Vulkan'][Math.floor(level / 7) - 1]!;
}

const CLOUD_MODELS = [1, 2, 3].map((n) => `objects\\wolken\\wolkenlayer01_0${n}.6do`);

export interface LevelScene {
  readonly level: number;
  readonly tables: RenderTables;
  readonly grid: HmmGrid;
  readonly collision: CollisionTables;
  readonly terrain: TerrainMesh;
  readonly textures: ReadonlyMap<number, TextureImage>;
  /** Level\LevelNN.jpg, still compressed: the light on the ground over the day. */
  readonly light: Uint8Array;
  /** Transparency per grid corner. */
  readonly alpha: Uint8Array;
  /** Level\LevelNN.him: sky colours over the day. */
  readonly sky: Uint8Array;
  readonly backdrop: readonly MeshPart[];
  /** Three layers that drift apart. */
  readonly clouds: readonly (readonly MeshPart[])[];
  /** Whole trees; hand burnt ones to BattleView.setTrees. */
  readonly trees: readonly Tree[];
  /** Pictures by Tree.picture. */
  readonly treePictures: readonly TextureImage[];
}

export type CastleModels = ReadonlyMap<string, readonly MeshPart[]>;

export interface CastleGroup {
  readonly placed: readonly PlacedModel[];
  /** The models of `placed`, and maybe more. */
  readonly models: CastleModels;
  /** Building types without a known model, with how often they occur. */
  readonly unknown: ReadonlyMap<number, number>;
}

/** Reads models once per page. */
export class ModelCache {
  private readonly models = new Map<string, Promise<MeshPart[]>>();
  constructor(private readonly files: GameFiles) {}

  get(name: string): Promise<MeshPart[]> {
    let model = this.models.get(name);
    if (!model) {
      model = this.files.record(name).then(parseModel);
      this.models.set(name, model);
      model.catch(() => this.models.delete(name)); // another pick may bring the file
    }
    return model;
  }
}

const two = (n: number): string => String(n).padStart(2, '0');

/** The picture on lit windows; an id of its own, loaded from an image file instead of a texture set (0x437be7). */
export const WINDOW_TEXTURE = 0x63f;
const WINDOW_PICTURE = 'images\\special\\beleuchtung.bmp';

/** `seed` decides where the trees stand; the game takes it from the clock (terrain.ts, levelSeed). */
export async function loadLevel(files: GameFiles, models: ModelCache, level: number, seed = 0): Promise<LevelScene> {
  const theme = themeOf(level);
  const tables = readRenderTables(await files.program());
  const stage = tables.stages[level]!;
  const name = `level\\level${two(level)}`;
  const [pln, hmm, alpha, sky, light, density, backdrop, ...clouds] = await Promise.all([
    files.record(`${name}.pln`), files.record(`${name}.hmm`), files.record(`${name}.alp`), files.record(`${name}.him`),
    files.record(`${name}.jpg`), files.record(`${name}.tre`), models.get(`objects\\buehnen\\${stage}.6do`), ...CLOUD_MODELS.map((m) => models.get(m)),
  ]);
  if (sky.length < SKY_BYTES) throw new RangeError(`${name}.him has ${sky.length} bytes`);
  const sets = [`${stage}.tex`, 'Wolken.tex', `Level${two(level)}.tex`, `GebaeudeSet_${theme}.tex`, `BodenSet_${theme}.tex`,
    'Waffen.tex'];
  const textures = new Map<number, TextureImage>();
  for (const set of await Promise.all(sets.map((s) => files.texture(s)))) {
    for (const [id, image] of parseTexFile(set)) textures.set(id, image);
  }
  // Archives converted before all names of Main.cpr were known (P2.2l) lack it: textureUses reports that.
  if (files.has(WINDOW_PICTURE)) {
    textures.set(WINDOW_TEXTURE, decodeImage(WINDOW_TEXTURE, await files.record(WINDOW_PICTURE)));
  }
  const pictures = await Promise.all(treePictures(level).map((n) => files.record(n)));
  const grid = parseHmm(pln), collision = loadCollisionTables(pln, hmm);
  return { level, tables, grid, collision, terrain: buildTerrain(grid, tables.corners), textures, light, alpha, sky,
    backdrop, clouds, trees: plantTrees(density, collision, seed), treePictures: pictures.map((b, i) => decodeImage(i, b)) };
}

/** Ground height of a castle: that of its start corner (FUN_00480a40). */
export function castleGround(scene: LevelScene, castle: CastleInput): number {
  return groundAt(scene.collision, castle.start.col * CELL_UNITS, -castle.start.row * CELL_UNITS);
}

/** Loads every model a castle can need in a match: damaged ones, ruins, shadows, lit windows. */
export async function loadCastleModels(models: ModelCache, tables: RenderTables): Promise<CastleModels> {
  const names = castleModelNames(tables.damageStages);
  const parts = await Promise.all(names.map((n) => models.get(n)));
  return new Map(names.map((n, i) => [n, parts[i]!]));
}

/** What to draw for castles in their present state. Cheap enough to call for every picture. */
export function castleGroup(scene: LevelScene, models: CastleModels, castles: readonly CastleInput[],
  motion: MotionState = STILL): CastleGroup {
  const placed: PlacedModel[] = [];
  const unknown = new Map<number, number>();
  const alien = themeOf(scene.level) === 'Alien';
  for (const castle of castles) {
    const part = castleScene(castle, castleGround(scene, castle), scene.tables, { motion, alien });
    placed.push(...flatOf(castle.player, part.models));
    for (const [type, n] of part.unknown) unknown.set(type, (unknown.get(type) ?? 0) + n);
  }
  return { placed, models, unknown };
}

/** Both of the above in one step. */
export async function loadCastles(models: ModelCache, scene: LevelScene, castles: readonly CastleInput[]): Promise<CastleGroup> {
  return castleGroup(scene, await loadCastleModels(models, scene.tables), castles);
}

/**
 * The castles a level starts with: those of its first campaign record (chapters 1 to 4). Levels without one get
 * plateau 0 for all four players.
 */
export async function levelCastles(files: GameFiles, tables: RenderTables, level: number): Promise<CastleInput[]> {
  const records = files.names()
    .map((name) => /^data\\kampagne\\lv([1-4])_(\d+)_(\d+)\.odn$/.exec(name))
    .filter((m) => m !== null)
    .map((m) => ({ name: m[0], order: [Number(m[1]), Number(m[2]), Number(m[3])] as const }))
    .sort((a, b) => a.order[0] - b.order[0] || a.order[1] - b.order[1] || a.order[2] - b.order[2]);
  let plateaus: (number | null)[] = [0, 0, 0, 0];
  for (const { name } of records) {
    const record = parseLevelRecord(await files.record(name));
    if (record.level === level) {
      plateaus = record.plateaus;
      break;
    }
  }
  const castles: CastleInput[] = [];
  for (const [player, id] of plateaus.entries()) {
    if (id === null) continue;
    const items = parsePlateau(await files.record(`data\\plateaus\\plateau.${id}`));
    castles.push({ player, start: tables.startCells[level]![player]!, items });
  }
  return castles;
}

export interface TextureUse {
  /** Texture id; null for a model part whose texture slot is empty in the file. */
  readonly id: number | null;
  readonly by: 'terrain' | 'backdrop' | 'clouds' | 'castles';
  /** Models using it, for the castles. */
  readonly models: readonly string[];
  readonly found: boolean;
}

/** Every texture a level's picture asks for, and whether one of the loaded files holds it. */
export function textureUses(scene: LevelScene, castles: CastleGroup): TextureUse[] {
  const uses: TextureUse[] = [];
  const found = (id: number | null): boolean => id !== null && scene.textures.has(id);
  for (const run of scene.terrain.runs) uses.push({ id: run.texture, by: 'terrain', models: [], found: found(run.texture) });
  for (const [by, parts] of [['backdrop', scene.backdrop], ['clouds', scene.clouds.flat()]] as const) {
    for (const id of new Set(parts.map((p) => p.texture))) uses.push({ id, by, models: [], found: found(id) });
  }
  const byId = new Map<number | null, Set<string>>();
  for (const [name, layer] of new Map(castles.placed.map((p) => [p.model, p.layer]))) {
    if (layer === 'shadow') continue; // black, without a picture
    for (const p of castles.models.get(name) ?? []) byId.set(p.texture, (byId.get(p.texture) ?? new Set()).add(name));
  }
  for (const [id, names] of byId) uses.push({ id, by: 'castles', models: [...names].sort(), found: found(id) });
  return uses;
}

/** Middle of a castle's entries in render units, for the camera. */
export function castleCentre(castle: CastleInput): { x: number; z: number } {
  const middle = (of: (item: CastleInput['items'][number]) => number): number =>
    castle.items.reduce((sum, item) => sum + of(item), 0) / Math.max(1, castle.items.length);
  const [x, z] = castleGridToWorld(castle.start, middle((i) => i.x), middle((i) => i.y));
  return { x: x / WORLD_PER_UNIT, z: z / WORLD_PER_UNIT };
}
