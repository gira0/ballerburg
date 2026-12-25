// The 3D view's readers and geometry (P8.4f). Synthetic data first, then the user's own files when they are there.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { OrbitCamera } from '../src/render/camera.js';
import { FULL_DURABILITY } from '../src/damage.js';
import { shadowStrength, windowsLit } from '../src/render/battleView.js';
import { castleModelNames, castleScene, parseLevelRecord, parsePlateau, type CastleItem, type PlacedModel } from '../src/render/castleModels.js';
import { constructionStage, damagedModel, damageStage, durabilityShare, shadowModel } from '../src/render/damageLooks.js';
import { DAY, lightAt, readRenderTables, type LightKey, type Rgb } from '../src/render/exeTables.js';
import { GameFiles } from '../src/render/gameFiles.js';
import { levelCastles, loadCastles, loadLevel, ModelCache, textureUses, themeOf, WINDOW_TEXTURE } from '../src/render/levelScene.js';
import { ModelFormatError, parseModel } from '../src/render/models.js';
import { advance, AT_REST, STILL, weaponPose } from '../src/render/motion.js';
import { burnTrees, treePictures, type Tree } from '../src/render/scenery.js';
import { SKY_BYTES, skyColours, skyMesh } from '../src/render/sky.js';
import { buildTerrain, GRID, LIGHT_EDGE, terrainColours } from '../src/render/terrainMesh.js';
import { parseTexFile, TexFormatError } from '../src/render/texFile.js';

/** Little-endian bytes: numbers are u32, arrays are floats, strings and byte arrays go in as they are. */
function bytes(...items: (number | number[] | Uint8Array)[]): Uint8Array {
  return Uint8Array.from(items.flatMap((item) => {
    if (item instanceof Uint8Array) return [...item];
    if (Array.isArray(item)) return [...new Uint8Array(Float32Array.from(item).buffer)];
    return [...new Uint8Array(Uint32Array.of(item).buffer)];
  }));
}
const u16 = (...n: number[]): Uint8Array => new Uint8Array(Uint16Array.from(n).buffer);

/** 24-bit BMP, 2 x 2; `rows` from the bottom up, B G R, padded to 4 bytes. */
function bmp(rows: number[][]): Uint8Array {
  const pixels = Uint8Array.from(rows.flatMap((r) => [...r, 0, 0]));
  return bytes(Uint8Array.of(0x42, 0x4d), 54 + pixels.length, 0, 54, 40, 2, 2, u16(1, 24), 0, pixels.length, 0, 0, 0, 0, pixels);
}

test('a texture file gives its pictures by id, top row first', () => {
  const picture = bmp([[1, 2, 3, 4, 5, 6], [7, 8, 9, 10, 11, 12]]);
  const file = bytes(0x01000001, 1, picture.length, 0, 0, 1005, picture);
  const image = parseTexFile(file).get(1005)!;
  assert.deepEqual([image.width, image.height, image.alpha], [2, 2, false]);
  assert.deepEqual([...image.rgba], [9, 8, 7, 255, 12, 11, 10, 255, 3, 2, 1, 255, 6, 5, 4, 255]);
  assert.throws(() => parseTexFile(file.subarray(0, file.length - 1)), TexFormatError);
  assert.throws(() => parseTexFile(bytes(file, 0)), TexFormatError);
});

const record = (id: number, body: Uint8Array): Uint8Array => bytes(id, body.length, body, new Uint8Array((4 - (body.length % 4)) % 4));
/** One triangle at height y with the given texture slot. */
const block = (y: number, slot: number, shiny = false): Uint8Array => bytes(
  record(2, bytes([0, y, 0, 1, y, 0, 0, y, 1])), record(4, bytes([0, -1, 0, 0, -1, 0, 0, -1, 0])),
  shiny ? record(22, bytes([0, -0.5, 0, 0, -0.5, 0, 0, -0.5, 0])) : record(3, bytes([0, 0, 1, 0, 0, 1])),
  record(6, Uint8Array.of(0, 1, 2)), record(7, Uint8Array.of(slot, 1)), record(10, new Uint8Array()));

test('a model keeps every block, not only its first', () => {
  const end = bytes(0xffffffff, 0);
  const model = bytes(3, record(8, bytes(0, 1504, 1503)), block(-1, 1), block(-2, 1), block(-3, 2, true), end);
  const parts = parseModel(model);
  assert.deepEqual(parts.map((p) => [p.texture, p.shiny, p.positions.length / 9]), [[1504, false, 2], [1503, true, 1]]);
  assert.deepEqual([parts[0]!.positions[1], parts[0]!.positions[10]], [-1, -2]);
  assert.throws(() => parseModel(bytes(2, model.subarray(4))), ModelFormatError);
  assert.throws(() => parseModel(model.subarray(0, model.length - 8)), ModelFormatError);
});

/** A 128 x 128 grid of one texture, flat, with one raised corner. */
function flatGrid(): Parameters<typeof buildTerrain>[0] {
  const heights = new Int16Array(GRID * GRID);
  heights[GRID + 1] = 512;
  const textureIds = new Uint8Array(GRID * GRID).fill(3);
  textureIds[0] = 1;
  return { count: GRID * GRID, heights, textureIds, orientations: new Uint8Array(GRID * GRID) };
}
const STRAIGHT = [[0, 0, 1, 0, 0, 1, 1, 1]];

test('the terrain draws 127 x 127 cells, sorted by texture, clockwise from above', () => {
  const mesh = buildTerrain(flatGrid(), STRAIGHT);
  assert.deepEqual(mesh.runs, [{ texture: 1001, first: 0, count: 6 }, { texture: 1003, first: 6, count: 6 * (127 * 127 - 1) }]);
  assert.equal(new Set(mesh.indices).size, 4 * 127 * 127);
  assert.deepEqual([...mesh.positions.subarray(0, 3)], [-1280, -0, -1280]);
  assert.deepEqual([...mesh.positions.subarray(9, 12)], [-1260, -10, -1260]);
  // The game samples from one of the 128 pixels of a tile inside its edge to one before the far edge.
  assert.deepEqual([...mesh.uvs.subarray(0, 8)], STRAIGHT[0]!.map((bit) => (bit ? 127 / 128 : 1 / 128)));
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => 3 * mesh.indices[i + k]!) as [number, number, number];
    const p = mesh.positions;
    // x right and z away: seen from above (y is down), clockwise is a negative turn.
    const turn = (p[b]! - p[a]!) * (p[c + 2]! - p[a + 2]!) - (p[b + 2]! - p[a + 2]!) * (p[c]! - p[a]!);
    if (turn >= 0) assert.fail(`triangle ${i / 3} turns the other way`);
  }
});

test('light tiles count from the bottom left of the picture, and so do their rows', () => {
  const light = new Uint8Array(LIGHT_EDGE * LIGHT_EDGE * 4);
  const hour = 0x21; // second column, third row of tiles from below
  light.set([10, 20, 30], 4 * ((LIGHT_EDGE - 1 - 2 * GRID - 5) * LIGHT_EDGE + GRID + 7));
  const colours = terrainColours(light, new Uint8Array(GRID * GRID).fill(200), hour);
  assert.deepEqual([...colours.subarray(4 * (5 * GRID + 7), 4 * (5 * GRID + 7) + 4)], [10, 20, 30, 200]);
});

test('the sky runs from the zenith colour down to the horizon colour', () => {
  const sky = Uint8Array.from({ length: SKY_BYTES }, (_, i) => Math.floor(i / 3) % 8);
  const { positions } = skyMesh();
  const colours = skyColours(sky, 9);
  assert.equal(colours.length, positions.length);
  assert.equal(colours[0], 7); // lowest point
  assert.equal(colours.at(-1), 0); // top
  assert.equal(positions.at(-2), 650 - 6000);
});

const grey = (v: number): Rgb => [v, v, v];
test('the light stands still at its keys and moves between them', () => {
  const key = (duration: number, v: number): LightKey =>
    ({ duration, ambient: grey(v), sun: grey(v), cloudTop: grey(v), cloudBottom: grey(v), cloudAmbient: grey(v) });
  const keys = [key(DAY / 2, 0), key(DAY / 2, 1)];
  assert.equal(lightAt(keys, 0).sun[0], 0);
  assert.equal(lightAt(keys, 0x40).sun[0], 0.5);
  assert.equal(lightAt(keys, 0x80).sun[0], 1);
  assert.equal(lightAt(keys, 0x100).sun[0], 0);
});

test('plateau words give type, cell and turn', () => {
  const word = (type: number, x: number, y: number, turn: number): number => (type << 16) | (x << 10) | (y << 4) | turn;
  assert.deepEqual(parsePlateau(bytes(word(13, 31, 23, 2), 0xfffffffe, word(0x2e, 1, 2, 0), 0xffffffff, 5)),
    [{ type: 13, x: 31, y: 23, turn: 2 }, { type: 0x2e, x: 1, y: 2, turn: 0 }]);
  assert.throws(() => parsePlateau(bytes(word(13, 1, 1, 0))), RangeError);
  const level = new Uint8Array(0xb0);
  level[0] = 4;
  level.set([7, 255, 0, 255], 0xac);
  assert.deepEqual(parseLevelRecord(level), { level: 4, plateaus: [7, null, 0, null] });
});

const tables = { sizes: new Array<number>(0x36).fill(1), wallHeights: new Array<number>(15).fill(512),
  damageStages: Array.from({ length: 34 }, (_, t) => (t === 29 ? 4 : t < 30 ? 3 : 0)),
  riseHeights: new Array<number>(34).fill(20), reloads: new Array<number>(0x36).fill(288) };

test('a weapon on a wall stands on its top, and turns with the castle', () => {
  const items = [{ type: 0, x: 4, y: 2, turn: 0 }, { type: 0x2e, x: 4, y: 2, turn: 0 }, { type: 0x2e, x: 6, y: 2, turn: 0 }, { type: 14, x: 0, y: 0, turn: 0 }];
  const scene = castleScene({ player: 0, start: { col: 1, row: 0, type: 1 }, items }, -30, tables);
  const guns = scene.models.filter((m) => m.model.endsWith('kanone_gestell.7do'));
  assert.deepEqual(guns.map((g) => g.at[7]), [-40, -30]);
  assert.ok(Math.abs(guns[0]!.at[2]! - 1) < 1e-9, 'a quarter turn about the upright axis');
  assert.deepEqual([...scene.unknown], [[14, 1]]);
});

const GROUND_Y = -30;
/** The models of one entry in a castle of type 0, without folders. */
const look = (item: Partial<CastleItem> & { type: number }, surroundings = {}): PlacedModel[] =>
  castleScene({ player: 0, start: { col: 0, row: 0, type: 0 }, items: [{ x: 4, y: 2, turn: 0, ...item }] }, GROUND_Y, tables, surroundings)
    .models.map((m) => ({ ...m, model: m.model.replace(/^objects\\/, '') }));
const names = (item: Partial<CastleItem> & { type: number }): string[] => look(item).map((m) => m.model);

test('damage shows in even steps of the durability', () => {
  // Three damaged models: a quarter each. The palace has four and steps of 51 of 256.
  assert.deepEqual([256, 192, 191, 128, 127, 64, 63, 0].map((share) => damageStage(share, 3)), [0, 0, 1, 1, 2, 2, 3, 3]);
  assert.deepEqual([204, 203, 153, 152, 102, 51, 50].map((share) => damageStage(share, 4)), [0, 1, 1, 2, 2, 3, 4]);
  assert.equal(damageStage(0, 0), 0);
  assert.equal(durabilityShare(29, 100), 128);
});

test('damaged models and shadows share names the way the game does', () => {
  assert.deepEqual([1, 2, 3].map((n) => damagedModel('mauerklein_2a_z0', n)), ['mauerklein_2a_z1', 'mauerklein_4_z2', 'mauerklein_4_z3']);
  assert.deepEqual([1, 2].map((n) => damagedModel('mauergross_2b_z0', n)), ['mauergross_2b_z1', 'mauergross_2b_z2']);
  assert.deepEqual([1, 2].map((n) => damagedModel('magierturm_z0', n)), ['magierturm_z0', 'magierturm_z2']);
  assert.deepEqual([0, 1, 2].map((n) => shadowModel('mauergross_3_z0', n)), ['mauergross_4_z0', 'mauergross_4_z0', 'mauergross_4_z2']);
  assert.deepEqual([1, 2, 3, 4].map((n) => shadowModel('palast_z0', n)), ['palast_z0', 'palast_z0', 'palast_z3', 'palast_z4']);
});

test('a building under construction rises out of the ground, and only real damage shows', () => {
  const full = FULL_DURABILITY[20]!;
  assert.equal(constructionStage(20, 0, 1, 3), 0);
  assert.equal(constructionStage(20, full / 2, 0.5, 3), 0);
  assert.equal(constructionStage(20, 0, 0.5, 3), 2);
  const half = look({ type: 20, durability: full / 2, unbuilt: 0.5 });
  // 0x449a90 makes the ground picture only for a finished building (P8.4n).
  assert.deepEqual(half.map((m) => m.model), ['buildings\\steinmetz_z0.7do']);
  assert.equal(half[0]!.at[7], GROUND_Y + 10);
});

test('a building loses its flag, sails and lit windows with damage, and leaves a ruin', () => {
  const farm = names({ type: 18 });
  assert.ok(farm.includes('lightobjects\\bauernhaus_beleuchtung.6do') && farm.includes('shadows\\bauernhaus_z0.6do'));
  assert.ok(look({ type: 18 }, { alien: true }).some((m) => m.model.startsWith('lightobjectsalien')));
  const hurt = names({ type: 18, durability: 1 });
  assert.ok(hurt.includes('buildings\\bauernhaus_z3.7do') && !hurt.some((n) => n.startsWith('light')));
  const flag = (durability: number): boolean => names({ type: 29, durability }).some((n) => n.includes('flagge'));
  assert.deepEqual([121, 120].map(flag), [true, false]);
  const sails = (durability: number): boolean => names({ type: 25, durability }).includes('buildings\\windrad_z0.7do');
  assert.deepEqual([12, 11].map(sails), [true, false]);
  assert.deepEqual(names({ type: 18, destroyed: true }), ['buildings\\bauernhaus_ruine.7do', 'groundplanes\\ruine2_groundplane.7do']);
  assert.deepEqual(names({ type: 0x24, destroyed: true }), ['buildings\\waffen_ruine.7do', 'groundplanes\\ruine2_groundplane.7do']);
  const known = new Set(castleModelNames(tables.damageStages).map((n) => n.replace(/^objects\\/, '')));
  for (let type = 0; type < 0x36; type++) {
    for (const state of [{}, { durability: 1 }, { destroyed: true }, { sinceShot: 1 }]) {
      for (const name of names({ type, ...state })) assert.ok(known.has(name), name);
    }
  }
});

test('shadows lie flat on the castle ground, as far away as the model is high', () => {
  const wall = look({ type: 0 }).find((m) => m.layer === 'shadow')!.at;
  const body = look({ type: 0 })[0]!.at;
  const point = (m: readonly number[], p: number[]): number[] => [0, 1, 2].map((r) => m[4 * r]! * p[0]! + m[4 * r + 1]! * p[1]! + m[4 * r + 2]! * p[2]! + m[4 * r + 3]!);
  const top = point(body, [1, -16, 2]), dark = point(wall, [1, -16, 2]);
  assert.deepEqual(dark, [top[0]! + 16, GROUND_Y, top[2]! + 16]);
  assert.deepEqual([0, 0x40, 0x80, 0xc0].map((h) => Math.round(256 * shadowStrength(h))), [0, 100, 0, 0]);
  assert.deepEqual([0x96, 0x97, 0xe9, 0xea].map(windowsLit), [false, true, true, false]);
});

test('a weapon turns with its aim; a catapult throws, waits empty and is wound back', () => {
  const across = look({ type: 0x2e, aim: 90 })[0]!.at;
  assert.ok(Math.abs(across[2]! + 1) < 1e-9);
  const pose = (tick: number): ReturnType<typeof weaponPose> => weaponPose(0x22, tick, 288);
  assert.equal(pose(0).swing, 0);
  assert.ok(Math.abs(pose(2).swing - 0.5) < 1e-9 && pose(2).loaded);
  assert.equal(pose(3).swing, 1);
  assert.deepEqual([3, 100, 289, 290].map((t) => pose(t).loaded), [false, false, false, true]);
  assert.deepEqual([240, 241, 290].map((t) => pose(t).swing), [1, 1, 0]);
  assert.ok(Math.abs(pose(266).swing - 0.5) < 1e-9);
  assert.equal(names({ type: 0x22, sinceShot: 50 }).includes('objects\\stein1.7do'), false);
  assert.deepEqual(weaponPose(0x34, 5, 16), AT_REST);
});

test('guns flash for three ticks, the organ gun once per barrel', () => {
  const flashes = (type: number, sinceShot: number): PlacedModel[] => look({ type, sinceShot }).filter((m) => m.layer === 'flash');
  assert.deepEqual([0, 2, 3].map((t) => flashes(0x2f, t).length), [2, 2, 0]);
  assert.ok(Math.abs(flashes(0x31, 1)[0]!.glow! - 2 / 3) < 1e-9);
  const spots = [0, 9, 18, 27, 36].map((t) => {
    const all = flashes(0x32, t + 1);
    assert.equal(all.length, 1);
    return all[0]!.at[3]!;
  });
  // The barrels turn: each fires from nearly the same place.
  assert.ok(Math.max(...spots) - Math.min(...spots) < 1e-3);
  assert.equal(flashes(0x32, 45).length, 0);
});

test('sails, flags and clouds move with time and wind', () => {
  const s = advance(STILL, 1, { x: 0, z: 1, strength: 5 });
  assert.equal(s.sails, -4.5);
  assert.equal(s.wind, -Math.PI / 2);
  assert.deepEqual(s.clouds, [0.006, 0.004, 0.002]);
  assert.equal(advance(s, 1, { x: 0, z: 0, strength: 0 }).wind, s.wind);
  assert.equal(look({ type: 29 }, { motion: s }).filter((m) => m.model === 'buildings\\flagge_frame08.7do').length, 1);
});

test('a hit burns the trees around it, with the picture numbers of the game', () => {
  const tree = (x: number, picture: number): Tree => ({ x, y: 0, z: 0, halfWidth: 1, halfHeight: 2, picture, corner: 0 });
  const wood = [0, 1, 2].map((kind) => tree(1, kind));
  assert.deepEqual(burnTrees([...wood, tree(20, 1)], 0, 0, 512, 1).map((t) => t.picture), [3, 3, 3, 1]);
  assert.deepEqual(burnTrees(wood, 0, 0, 512, 2).map((t) => t.picture), [6, 7, 6]);
  assert.deepEqual(burnTrees([tree(1, 6)], 0, 0, 512, 1).map((t) => t.picture), [6]);
  assert.deepEqual(treePictures(3).slice(2, 5), ['3_1', '1_2', '2_2'].map((n) => `images\\trees\\level03_${n}.tga`));
});

test('the camera puts its point in the middle, up is up, and it stays above the ground', () => {
  const camera = new OrbitCamera((x) => (x < -100 ? -500 : 0));
  camera.lookAt(50, 80, 300);
  camera.turn(1, 0);
  const project = (x: number, y: number, z: number): [number, number, number] => {
    const m = camera.matrix(1);
    const at = (r: number): number => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!;
    return [at(0) / at(3), at(1) / at(3), at(2) / at(3)];
  };
  const middle = project(50, 0, 80);
  assert.ok(Math.hypot(middle[0], middle[1]) < 1e-5 && middle[2] > -1 && middle[2] < 1);
  assert.ok(project(50, -10, 80)[1] > 0, 'y is down in the world and up on the screen');
  const { right } = camera.axes();
  assert.ok(project(50 + right[0], 0, 80 + right[2])[0] > 0);
  camera.lookAt(-90, 0, 200);
  camera.turn(Math.PI / 2 - 1, -1); // looks along +x, the eye behind the step
  assert.ok(camera.eye()[1] <= -506 + 1e-9);
});

test('files are found by their archive names, and what is missing is named', async () => {
  const file = (path: string, content: Uint8Array | string): { path: string; read: () => Promise<Uint8Array> } =>
    ({ path, read: () => Promise.resolve(typeof content === 'string' ? new TextEncoder().encode(content) : content) });
  const files = new GameFiles();
  assert.equal(files.missing().length, 3);
  const manifest = { records: [{ name: 'Level\\Level00.pln', status: 'entry', file: 'entries/a.bin' },
    { name: 'Data\\Plateaus\\plateau.9', status: 'placeholder', file: 'raw/b.bin' }] };
  await files.add([file('cpr/manifest.json', JSON.stringify(manifest)), file('cpr/entries/a.bin', Uint8Array.of(7)),
    file('cpr/raw/b.bin', Uint8Array.of(8)), file('other/manifest.json', 'no json')]);
  assert.deepEqual([...await files.record('LEVEL\\level00.PLN')], [7]);
  assert.equal(files.has('Data\\Plateaus\\plateau.9'), false);
  await files.add([file('Graphics/LEVEL00.TEX', Uint8Array.of(1)), file('Ballerburg.exe', Uint8Array.of(2))]);
  assert.deepEqual(files.missing(), []);
  await assert.rejects(files.texture('Level01.tex'), /Level01\.tex/);
});

test('every seventh level is an alien one', () => {
  assert.deepEqual([0, 5, 6, 7, 13, 14, 21, 27].map(themeOf),
    ['Grass', 'Grass', 'Alien', 'Wueste', 'Alien', 'Schnee', 'Vulkan', 'Alien']);
  assert.throws(() => themeOf(28), RangeError);
});

const root = fileURLToPath(new URL('../../../', import.meta.url));
const cpr = ['extracted_out/port/cpr', 'extracted_out/cpr/Main'].map((d) => root + d).find((d) => existsSync(`${d}/manifest.json`));
const graphics = `${root}extracted/installer/app/Graphics`, exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = cpr && existsSync(graphics) && existsSync(exe) ? false : 'no local media: run ./setup.sh, then npm run assets in port/';

test('local media: every texture of terrain and castles is there on all 28 levels', { skip }, async () => {
  const from = (folder: string, name: string): { path: string; read: () => Promise<Uint8Array> } =>
    ({ path: name, read: () => Promise.resolve(new Uint8Array(readFileSync(`${folder}/${name}`))) });
  const files = new GameFiles();
  await files.add(['manifest.json', ...['entries', 'raw'].flatMap((d) => readdirSync(`${cpr}/${d}`).map((f) => `${d}/${f}`))]
    .map((n) => from(cpr!, n)));
  await files.add(readdirSync(graphics).map((n) => from(graphics, n)));
  await files.add([from(`${root}extracted/exe`, 'Ballerburg.exe')]);
  const models = new ModelCache(files);
  let terrain = 0, trees = 0;
  for (let level = 0; level < 28; level++) {
    const scene = await loadLevel(files, models, level);
    const group = await loadCastles(models, scene, await levelCastles(files, scene.tables, level));
    assert.ok(group.placed.length > 100 && group.unknown.size === 0, `level ${level}`);
    // Archives converted with older tools have no name for the picture of lit windows.
    assert.deepEqual(textureUses(scene, group).filter((u) => !u.found && u.id !== WINDOW_TEXTURE), [], `level ${level}`);
    trees += scene.trees.length;
    assert.deepEqual(scene.treePictures.map((p) => [p.width, p.height, p.alpha]), new Array(9).fill([128, 256, true]));
    assert.ok(scene.trees.every((t) => t.corner >= 0 && t.corner < GRID * GRID));
    terrain += scene.terrain.runs.length;
  }
  assert.equal(terrain, 1724);
  assert.equal(trees, 77 * 666); // seven of the 84 kinds are missing on their level
});

test('local media: the light of the three fixed times falls on the keys the game sets', { skip: existsSync(exe) ? false : skip }, () => {
  const { lightKeys } = readRenderTables(new Uint8Array(readFileSync(exe)));
  // FUN_0044d500: modes 1, 2, 3 use tile, key and ticks left (0xf0, 7, 0x200), (0x40, 1, 0x800), (0xc0, 5, 0x300).
  for (const [hour, key, left] of [[0xf0, 7, 0x200], [0x40, 1, 0x800], [0xc0, 5, 0x300]] as const) {
    const a = lightKeys[key]!, b = lightKeys[(key + 1) % 8]!;
    const share = left / a.duration;
    const got = lightAt(lightKeys, hour);
    for (let c = 0; c < 3; c++) assert.ok(Math.abs(got.sun[c]! - (b.sun[c]! + (a.sun[c]! - b.sun[c]!) * share)) < 1e-9);
  }
});
