// Pictures and models of the effects from the user's own files (P8.4fg, P8.4fl). Whatever is missing is left out of the
// picture; nothing here stops a level from loading.
import { BOLT_MODEL } from './bolts.js';
import type { GameFiles } from './gameFiles.js';
import type { ModelCache } from './levelScene.js';
import type { MeshPart } from './models.js';
import { loadRecordedEffects, type RecordedEffect } from './recordedEffects.js';
import { BALL_MODELS } from './shotEffects.js';
import { FIRST_STAR, MOON } from './stars.js';
import { decodeImage, type TextureImage } from './texFile.js';

const P = 'images\\partikeltextures\\', S = 'images\\special\\';
const two = (n: number): string => String(n).padStart(2, '0');
/** The crater on the ground. */
export const CRATER_PICTURE = 0x110;

/** File per picture number: table 0x51d5c8, then the port's own numbers for sky and craters. */
const PICTURES: ReadonlyMap<number, string> = new Map([
  [0, `${S}rauch3.tga`], [1, `${S}rauch4.tga`], [3, `${S}pestwolke.tga`], [4, `${S}regenwolke.tga`], [5, `${S}blitz_tex.tga`], [7, `${S}schildtreffer2.tga`], [8, `${S}schildtreffer1.tga`], [16, `${S}rauch4.tga`],
  [20, `${P}erdbrocken.tga`], [23, `${P}streakexplo.tga`], [24, `${P}woelkchen.tga`], [44, `${P}wassergischt.tga`], [45, `${P}wasserstamm.tga`],
  ...Array.from({ length: 11 }, (_, i): [number, string] => [33 + i, `${P}exp.00${two(i)}.bmp`]),
  ...Array.from({ length: 4 }, (_, i): [number, string] => [46 + i, `${P}stein.00${two(i)}.tga`]),
  ...Array.from({ length: 10 }, (_, i): [number, string] => [50 + i, `${S}fire_0${two(i)}.bmp`]),
  [MOON, `${S}mond.tga`], ...Array.from({ length: 4 }, (_, i): [number, string] => [FIRST_STAR + i, `${S}stern${i + 1}.bmp`]),
  [CRATER_PICTURE, `${P}bodenkrater.tga`],
]);
/** Models name their picture by this number plus the picture's. */
const MODEL_TEXTURES = 100;

/** Flash of an explosion, what a shield shows for a catapult's shot and a gun's, and the lightning bolt. */
export type FlashModel = 'explosion' | 'shield0' | 'shield1' | 'bolt';
const FLASHES: Readonly<Record<FlashModel, string>> = {
  bolt: BOLT_MODEL, explosion: 'objects\\misc\\streakexplo.6do', shield0: 'objects\\misc\\schildtreffer1.6do', shield1: 'objects\\misc\\schildtreffer2.6do',
};

export interface EffectFiles {
  readonly pictures: ReadonlyMap<number, TextureImage>;
  readonly recorded: readonly RecordedEffect[];
  /** Triangles of the flash models; their textures are picture numbers. */
  readonly flashes: ReadonlyMap<FlashModel, readonly MeshPart[]>;
  /** Models of the balls, by name. */
  readonly balls: ReadonlyMap<string, readonly MeshPart[]>;
  /** Names that the chosen files do not hold. */
  readonly missing: readonly string[];
}

/** Bright pictures without an alpha channel add their light; the others lie over the picture. */
export const addsLight = (image: Pick<TextureImage, 'alpha'>): boolean => !image.alpha;

export async function loadEffects(files: GameFiles, models: ModelCache): Promise<EffectFiles> {
  const missing: string[] = [];
  const held = (name: string): boolean => {
    if (files.has(name)) return true;
    missing.push(name);
    return false;
  };
  const model = async (name: string): Promise<readonly MeshPart[]> => models.get(name);
  const [pictures, recorded, flashes, balls] = await Promise.all([
    Promise.all([...PICTURES].filter(([, name]) => held(name)).map(async ([id, name]) => [id, decodeImage(id, await files.record(name))] as const)),
    loadRecordedEffects(files.names(), (name) => files.record(name)),
    Promise.all((Object.entries(FLASHES) as [FlashModel, string][]).filter(([, name]) => held(name)).map(async ([id, name]) =>
      [id, (await model(name)).map((p) => ({ ...p, texture: p.texture === null ? null : p.texture - MODEL_TEXTURES }))] as const)),
    Promise.all(BALL_MODELS.filter(held).map(async (name) => [name, await model(name)] as const)),
  ]);
  if (recorded.length === 0) missing.push('particles');
  return { pictures: new Map(pictures), recorded, flashes: new Map(flashes), balls: new Map(balls), missing };
}
