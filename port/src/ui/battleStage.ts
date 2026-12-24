// The 3D picture of the match page (P8.4fa; notes/P8.4fa-3d-match.md): one level, and the match on it when one runs.
// Draws whatever the match state holds; the player's orders go through matchControls.ts.
import { settings } from '../settings.js';
import type { Vec3 } from '../shotPhysics.js';
import { HUMAN, palaceOf, type Game } from '../play.js';
import { cellToWorld } from '../aim.js';
import { SHAPE_TRANSPORTER, airTargets } from '../sim/airTargets.js';
import { cellCentre } from '../sim/state.js';
import { BattleView } from '../render/battleView.js';
import type { GameFiles } from '../render/gameFiles.js';
import { castleGround, castleGroup, levelCastles, loadCastleModels, loadLevel, ModelCache, themeOf, type LevelScene } from '../render/levelScene.js';
import {
  CastlePainter, MarkLayer, Marks, campaignCastles, damageMarks, modelHeights, pick, pointerRay, toUnits, type PickedPlace,
} from '../render/matchScene.js';
import type { CastleInput } from '../render/castleModels.js';
import { loadEffects, type EffectFiles } from '../render/effectFiles.js';
import { effectsFor, type EffectLayer } from '../render/effectLayer.js';
import { craterRuns, flashRuns, spriteRuns } from '../render/effectMesh.js';
import { readShotShocks, type ShotShocks } from '../cameraShake.js';
import { MatchNature } from '../render/matchNature.js';
import { MatchShake } from '../render/matchShake.js';
import { STILL, advance } from '../render/motion.js';
import { MatchEffects } from '../render/matchEffects.js';
import { WORLD_PER_UNIT } from '../render/terrainMesh.js';
import { MatchControls } from './matchControls.js';

const OWN_FLYER = [1, 0.82, 0.12, 1] as const, FLYER = [1, 0.62, 0.24, 1] as const;
const NOON = 0x40;
/** Camera distance that shows one castle, and the whole map. */
const CASTLE_DISTANCE = 220, MAP_DISTANCE = 1500;
const CASTLE_PITCH = 0.6;
/** Marks under a building reach this far around it, in castle cells. */
const RIM = 0.35;

interface Level {
  readonly scene: LevelScene;
  readonly effects: EffectFiles;
  readonly plateaus: readonly CastleInput[];
  readonly models: Awaited<ReturnType<typeof loadCastleModels>>;
  readonly heights: ReadonlyMap<number, number>;
  /** Everything that `setMoving` can show. */
  readonly moving: Awaited<ReturnType<typeof loadCastleModels>>;
  readonly shocks: ShotShocks;
}

interface Running {
  readonly game: Game;
  readonly side: number;
  readonly painter: CastlePainter;
  readonly effects: MatchEffects;
  readonly nature: MatchNature;
  readonly shake: MatchShake;
}

/** Pixels of a level's light picture, untouched by colour management. */
async function decodeLight(jpeg: Uint8Array): Promise<Uint8ClampedArray> {
  const bitmap = await createImageBitmap(new Blob([jpeg as Uint8Array<ArrayBuffer>]), { colorSpaceConversion: 'none' });
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height).data;
}

export class BattleStage {
  controls: MatchControls | undefined;
  /** Way of the shot the player aims, in world units. */
  path: readonly Vec3[] | undefined;
  private readonly view: BattleView;
  private readonly marks: MarkLayer;
  private readonly layer: EffectLayer;
  private effects: Promise<EffectFiles> | undefined;
  private readonly models: ModelCache;
  private level: Level | undefined;
  private running: Running | undefined;
  private newest = 0;
  /** Time of the last picture, and the clouds of a level without a match. */
  private drawn = performance.now();
  private sky = STILL;
  /** People who ask their system for less motion get no camera shake. */
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');

  /** Throws when the browser has no WebGL 2. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly files: GameFiles) {
    this.view = new BattleView(canvas);
    settings.follow((s) => this.view.setDetail(s.detail));
    this.marks = new MarkLayer(canvas);
    this.layer = effectsFor(this.view, canvas);
    this.models = new ModelCache(files);
  }

  get ready(): boolean { return this.level !== undefined; }
  get camera() { return this.level && this.view.camera; }

  /** Shows a level with its own castles. Resolves to false when a newer load has taken over. */
  async load(number: number): Promise<boolean> {
    const mine = ++this.newest;
    this.leave();
    this.level = undefined;
    const scene = await loadLevel(this.files, this.models, number);
    const [effects, models, castles, plateaus, light, program] = await Promise.all([
      this.loadEffects(),
      loadCastleModels(this.models, scene.tables),
      levelCastles(this.files, scene.tables, number),
      campaignCastles(this.files, scene), decodeLight(scene.light), this.files.program(),
    ]);
    if (mine !== this.newest) return false;
    this.view.setLevel(scene, light);
    this.view.setCastles(castleGroup(scene, models, castles));
    this.view.setHour(NOON);
    this.view.camera.lookAt(0, 0, MAP_DISTANCE);
    this.layer.setPictures(effects.pictures);
    this.level = { scene, effects, plateaus, models, heights: modelHeights(models, scene.tables),
      moving: new Map([...models, ...effects.balls]), shocks: readShotShocks(program) };
    return true;
  }

  /** Read once; a page that gets more files later reads them again with the next level. */
  private async loadEffects(): Promise<EffectFiles> {
    const known = await this.effects;
    if (!known || known.missing.length > 0) this.effects = loadEffects(this.files, this.models);
    return this.effects!;
  }

  /** Shows a match on the loaded level. `mine` is the castle of the person at this page. */
  start(game: Game, mine = HUMAN): void {
    if (!this.level) return;
    const { scene, plateaus, models, shocks, effects: { recorded } } = this.level;
    const { sim } = game.match;
    const painter = new CastlePainter(sim, models, scene.tables, (c) => castleGround(scene, c), plateaus);
    painter.alien = themeOf(scene.level) === 'Alien';
    const nature = new MatchNature(sim, scene.trees), shake = new MatchShake(sim, shocks);
    const effects = new MatchEffects(sim, { level: scene.level, recorded, damageStages: scene.tables.damageStages,
      weaponModels: (side, w) => painter.weaponModels(side, w), sinceShot: (side, w) => painter.sinceShot(side, w),
      scorch: (type, x, z, radius) => nature.scorch(type, x, z, radius) });
    const hear = game.onEvent; // the speech listens too
    game.onEvent = (e) => {
      hear?.(e);
      effects.event(e);
      shake.event(e);
    };
    this.running = { game, side: mine, painter, effects, nature, shake };
    this.controls = new MatchControls(game, mine);
    this.path = undefined;
    this.lookAtCastle(mine);
  }

  leave(): void {
    this.running = undefined;
    this.controls = undefined;
    this.path = undefined;
  }

  /** Runs `step` for each tick, and follows the match in between. */
  run(ticks: number, step: () => void): void {
    const { running } = this;
    for (let i = 0; i < ticks; i++) {
      step();
      running?.effects.tick();
      running?.nature.tick();
      running?.shake.tick();
    }
  }

  /** Turns the camera to a castle, seen from the side away from the other one. */
  lookAtCastle(side: number): void {
    const running = this.running;
    if (!running) return;
    const { game, side: mine } = running;
    const spot = (s: number): readonly [number, number] => {
      const palace = palaceOf(game, s);
      return palace ? cellCentre(palace) : cellToWorld(...(s === HUMAN ? game.anchors.human : game.anchors.cpu));
    };
    const other = side !== mine ? mine : game.match.sim.castles.findIndex((c, i) => i !== mine && !c.lost);
    const [x, z] = spot(side), [ox, oz] = spot(other < 0 ? (mine === 0 ? 1 : 0) : other);
    const { camera } = this.view;
    camera.lookAt(x / WORLD_PER_UNIT, z / WORLD_PER_UNIT, CASTLE_DISTANCE);
    // From behind your own castle towards the other one, and the same way at the other one.
    camera.yaw = side === mine ? Math.atan2(ox - x, oz - z) : Math.atan2(x - ox, z - oz);
    camera.pitch = CASTLE_PITCH;
  }

  /** What lies under a point of the canvas, in CSS pixels. */
  pickAt(x: number, y: number): PickedPlace | undefined {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!this.running || !this.level) return undefined;
    const ray = pointerRay(this.view.camera, w / h, (2 * x) / w - 1, 1 - (2 * y) / h);
    return pick(this.running.game.match.sim, this.level.heights, ray);
  }

  /** Draws one frame. `part` is how much of the next tick has passed, 0..1. */
  draw(part = 1): void {
    const { camera } = this.view;
    if (this.running && !this.calm.matches) camera.shift = this.running.shake.shift(camera.eye());
    this.drawFrame(part);
    // Only the picture shakes: a press goes by the camera at rest.
    camera.shift = [0, 0, 0];
  }

  /** Moving parts, clouds, hour and trees as they are now. */
  private follow(running: Running | undefined): void {
    const now = performance.now(), seconds = (now - this.drawn) / 1000;
    this.drawn = now;
    if (!running) {
      this.sky = advance(this.sky, seconds, { x: 0, z: 0, strength: 0 });
      this.view.setMotion(this.sky);
      return;
    }
    const { nature } = running;
    nature.step(seconds);
    this.view.setMotion(nature.motion);
    this.view.setTrees(nature.trees);
    this.view.setHour(nature.hour);
  }

  private drawFrame(part: number): void {
    const { running } = this;
    this.follow(running);
    const group = running?.painter.update(part);
    if (group) this.view.setCastles(group);
    this.view.setMoving(running ? [...running.effects.ballModels(part), ...running.painter.swaying(running.nature.motion)] : [],
      this.level?.moving ?? new Map());
    this.view.draw();
    if (!running || !this.level) return;
    this.drawEffects(running, this.level.effects);
    const { sim } = running.game.match;
    const marks = new Marks(this.view.camera, sim);
    for (const mark of damageMarks(sim, running.side)) marks.square(mark, RIM);
    for (const mark of this.controls?.marks() ?? []) marks.square(mark, this.controls?.placing ? 0 : RIM);
    if (this.path) marks.path(this.path);
    for (const { at, owner, shape } of airTargets(sim)) {
      if (shape !== SHAPE_TRANSPORTER) continue; // a zeppelin has its model
      marks.disc(toUnits(at), 4, 0.01, owner === HUMAN ? OWN_FLYER : FLYER);
    }
    this.marks.draw(this.view.camera, marks);
  }

  private drawEffects({ game, painter, effects }: Running, files: EffectFiles): void {
    const { camera, groundLight } = this.view;
    const view = camera.matrix(this.canvas.width / this.canvas.height);
    this.layer.draw(view, craterRuns(effects.craters.list, game.match.sim.clock, groundLight), 'ground');
    this.layer.draw(view, spriteRuns(effects.sprites(painter.placed), camera), 'air');
    this.layer.draw(view, flashRuns(effects.flashModels(), files.flashes), 'air');
  }

  /** Numbers for the headless check. */
  counts(): { balls: number; impacts: number; smoke: number; craters: number; ruins: number; burnt: number; hour: number; shaking: number; missing: readonly string[]; shown: readonly string[] } {
    const { painter, effects, nature, shake } = this.running ?? {};
    return { shown: painter?.shown ?? [], balls: effects?.balls ?? 0, impacts: effects?.impacts ?? 0, smoke: effects?.smoke ?? 0,
      ruins: painter?.ruins ?? 0, burnt: nature?.trees.filter((t) => t.picture > 2).length ?? 0, hour: nature?.hour ?? NOON,
      shaking: shake ? Math.max(...shake.map.snapshot().now) : 0,
      craters: effects?.craters.list.length ?? 0, missing: this.level?.effects.missing ?? [] };
  }
}
