// The 3D picture of the match page (P8.4fa; notes/P8.4fa-3d-match.md): one level, and the match on it when one runs.
// Draws whatever the match state holds; the player's orders go through matchControls.ts.
import type { Vec3 } from '../shotPhysics.js';
import { HUMAN, palaceOf, type Game } from '../play.js';
import { cellToWorld } from '../aim.js';
import { cellCentre } from '../sim/state.js';
import { BattleView } from '../render/battleView.js';
import type { GameFiles } from '../render/gameFiles.js';
import { castleGround, castleGroup, levelCastles, loadCastleModels, loadLevel, ModelCache, type LevelScene } from '../render/levelScene.js';
import {
  CastlePainter, MarkLayer, Marks, ShotMarks, campaignCastles, damageMarks, modelHeights, pick, pointerRay, type PickedPlace,
} from '../render/matchScene.js';
import type { CastleInput } from '../render/castleModels.js';
import { WORLD_PER_UNIT } from '../render/terrainMesh.js';
import { MatchControls } from './matchControls.js';

const NOON = 0x40;
/** Camera distance that shows one castle, and the whole map. */
const CASTLE_DISTANCE = 220, MAP_DISTANCE = 1500;
const CASTLE_PITCH = 0.6;
/** Marks under a building reach this far around it, in castle cells. */
const RIM = 0.35;

interface Level {
  readonly scene: LevelScene;
  readonly plateaus: readonly CastleInput[];
  readonly models: Awaited<ReturnType<typeof loadCastleModels>>;
  readonly heights: ReadonlyMap<number, number>;
}

interface Running { readonly game: Game; readonly side: number; readonly painter: CastlePainter; readonly shots: ShotMarks }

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
  private readonly models: ModelCache;
  private level: Level | undefined;
  private running: Running | undefined;
  private newest = 0;

  /** Throws when the browser has no WebGL 2. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly files: GameFiles) {
    this.view = new BattleView(canvas);
    this.marks = new MarkLayer(canvas);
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
    const [models, castles, plateaus, light] = await Promise.all([
      loadCastleModels(this.models, scene.tables),
      levelCastles(this.files, scene.tables, number),
      campaignCastles(this.files, scene), decodeLight(scene.light),
    ]);
    if (mine !== this.newest) return false;
    this.view.setLevel(scene, light);
    this.view.setCastles(castleGroup(scene, models, castles));
    this.view.setHour(NOON);
    this.view.camera.lookAt(0, 0, MAP_DISTANCE);
    this.level = { scene, plateaus, models, heights: modelHeights(models, scene.tables) };
    return true;
  }

  /** Shows a match on the loaded level. `mine` is the castle of the person at this page. */
  start(game: Game, mine = HUMAN): void {
    if (!this.level) return;
    const { scene, plateaus, models } = this.level;
    const { sim } = game.match;
    const painter = new CastlePainter(sim, models, scene.tables, (c) => castleGround(scene, c), plateaus);
    const shots = new ShotMarks(sim);
    const hear = game.onEvent; // the speech listens too
    game.onEvent = (e) => {
      hear?.(e);
      shots.event(e, performance.now() / 1000);
    };
    this.running = { game, side: mine, painter, shots };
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
      running?.shots.tick();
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
    const { running } = this;
    const group = running?.painter.update();
    if (group) this.view.setCastles(group);
    this.view.draw();
    if (!running) return;
    const { sim } = running.game.match;
    const marks = new Marks(this.view.camera, sim);
    for (const mark of damageMarks(sim, running.side)) marks.square(mark, RIM);
    for (const mark of this.controls?.marks() ?? []) marks.square(mark, this.controls?.placing ? 0 : RIM);
    if (this.path) marks.path(this.path);
    running.shots.draw(marks, performance.now() / 1000, part);
    this.marks.draw(this.view.camera, marks);
  }

  /** Numbers for the headless check. */
  counts(): { balls: number; impacts: number; shown: readonly string[] } {
    return { shown: this.running?.painter.shown ?? [], balls: this.running?.shots.balls ?? 0, impacts: this.running?.shots.impactCount ?? 0 };
  }
}
