// Shots, impacts, smoke, fire and craters of a running match (P8.4fg, P8.4fl). Reads the match once per tick and once per
// event, never changes it, and draws its random numbers from a generator of its own. No DOM.
import { Lcg } from '../computerOpponent.js';
import { surfaceAt } from '../collision.js';
import { areaDamageForType } from '../damage.js';
import { footprint } from '../removal.js';
import type { Vec3 } from '../shotPhysics.js';
import { shotClass } from '../spells.js';
import { castleBox } from '../sim/cpuState.js';
import type { Fire } from '../sim/fires.js';
import { cellCentre, isBall, type BallRecord, type Sim, type SimCastle, type SimEvent, type SimWeapon } from '../sim/state.js';
import { windAt } from '../sim/wind.js';
import { boltAlive, boltAlpha, boltPlacement, boltShape, type BoltShape } from './bolts.js';
import { buildingSmoke, smokes, weaponSmoke } from './castleSmoke.js';
import type { Placement, PlacedModel } from './castleModels.js';
import { Craters } from './craters.js';
import { damageStage, durabilityShare } from './damageLooks.js';
import type { FlashModel } from './effectFiles.js';
import { FLAME, FLAME_PICTURES, Flames, Particles, type Sprite } from './particles.js';
import { isOver, playedSprites, type Playing, type RecordedEffect } from './recordedEffects.js';
import { SpellClouds } from './spellClouds.js';
import { ballModel, fireFlames, fireSmoke, hasLava, impactOf, trailParticles, type Struck } from './shotEffects.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

const FIRST_WEAPON = 0x22;
/** Half side of the crater and reach of the fire on trees per hit type, world units: word at 0x5356f2 + 10 * type (0x40ad8e). */
export const SCORCH_RADIUS = [
  450, 600, 700, 512, 600, 0, 0, 0, 0, 0, 300, 300, 600, 600, 100, 1200, 600, 120, 1536, 0, 1536, 900, 1536, 1536, 1152,
] as const;
/** Types from here on are the ground under weapons and carry no smoke of their own. */
const PLATFORMS = 0x1e;

/** A flash model that grows and fades. */
interface Flash { readonly model: FlashModel; readonly since: number; readonly x: number; readonly y: number; readonly z: number; readonly tilt: number; readonly yaw: number }
interface FlashLook { readonly ticks: number; readonly size: number; readonly growth: number; readonly bright: number; readonly fade: number }
const EXPLOSION: FlashLook = { ticks: 10, size: 3.5, growth: 0.7, bright: 255, fade: 50 };
const SHIELD: FlashLook = { ticks: 24, size: 4, growth: 1.5, bright: 245, fade: 10 };
const lookOf = (f: Flash): FlashLook => (f.model === 'explosion' ? EXPLOSION : SHIELD);

/** A flash model in its place. An explosion fades by its opacity, a shield's hit by colour and opacity together. */
export interface PlacedFlash { readonly model: FlashModel; readonly at: Placement; readonly light: number; readonly alpha: number }

/** The fire pot on a burning catapult: how far its flame stands above it, and its half size. */
const POT = /flammentopf/, POT_UP = 0.35, POT_WIDTH = 0.18, POT_HEIGHT = 0.25;

interface Flight { from: Vec3; to: Vec3; speed: Vec3 }

export interface EffectSource {
  readonly level: number;
  readonly recorded: readonly RecordedEffect[];
  /** Number of damaged models per type (exeTables.ts). */
  readonly damageStages: readonly number[];
  /** Models of a weapon as it stands now, and the ticks since its last shot (CastlePainter). */
  weaponModels(side: number, w: SimWeapon): readonly PlacedModel[];
  sinceShot(side: number, w: SimWeapon): number | undefined;
  /** Footprint and bolt end height per type (exeTables.ts). */
  readonly sizes: readonly number[];
  readonly boltHeights: readonly number[];
  /** Told where a hit leaves a crater: trees burn there too (MatchNature.scorch). */
  scorch?(type: number, x: number, z: number, radius: number): void;
}

export class MatchEffects {
  readonly craters: Craters;
  private readonly rng = new Lcg(1);
  private readonly particles = new Particles();
  private readonly flames = new Flames<Fire>();
  private readonly burning = new Set<Fire>();
  /** Balls that wait or fly, with their last step. */
  private readonly flights = new Map<BallRecord, Flight>();
  private playing: Playing[] = [];
  private flashes: Flash[] = [];
  private bolts: { readonly shape: BoltShape; readonly since: number }[] = [];
  private readonly clouds: SpellClouds;

  constructor(private readonly sim: Sim, private readonly source: EffectSource) {
    this.craters = new Craters(sim.inputs.terrain);
    this.clouds = new SpellClouds(sim);
  }

  private readonly rand = (): number => this.rng.next();
  private readonly ground = (x: number, z: number): number => surfaceAt(this.sim.inputs.terrain, x, z);
  private started(b: BallRecord): boolean { return b.start < this.sim.clock; }

  get balls(): number { return [...this.flights.keys()].filter((b) => this.started(b)).length; }
  /** Impacts that still show. */
  get impacts(): number { return this.playing.length + this.flashes.length; }
  get smoke(): number { return this.particles.list.length; }

  /** Call after every tick of the match. */
  tick(): void {
    const { sim } = this, { clock } = sim;
    this.particles.tick(windAt(sim, clock));
    this.flames.tick();
    this.craters.tick(clock);
    this.playing = this.playing.filter((p) => !isOver(p, this.source.recorded, clock));
    this.flashes = this.flashes.filter((f) => clock - f.since < lookOf(f).ticks);
    this.bolts = this.bolts.filter((b) => boltAlive(clock - b.since));
    this.follow();
    this.burn();
    for (const castle of sim.castles) this.smokeOver(castle);
    for (const p of this.clouds.tick(this.rand)) this.particles.add(p);
  }

  private follow(): void {
    const { actions } = this.sim, now = new Set<unknown>(actions);
    for (const b of this.flights.keys()) if (!now.has(b)) this.flights.delete(b);
    for (const b of actions) {
      if (!isBall(b)) continue;
      const { pos, vel } = b.ball, from = this.flights.get(b)?.to ?? pos;
      this.flights.set(b, { from, to: pos, speed: vel });
      if (this.started(b)) for (const p of trailParticles(b.ball.type - FIRST_WEAPON, from, pos, this.rand)) this.particles.add(p);
    }
  }

  private burn(): void {
    const fires = new Set(this.sim.fires);
    // A fire that rain puts out takes its flames along; one that burns down has lost them already.
    this.flames.putOut((f) => !fires.has(f));
    for (const f of this.burning) if (!fires.has(f)) this.burning.delete(f);
    for (const f of fires) {
      if (!this.burning.has(f)) {
        this.burning.add(f);
        for (const flame of fireFlames(f, this.ground, this.rand)) this.flames.add(flame);
      }
      const smoke = fireSmoke(f, this.ground, this.rand);
      if (smoke) this.particles.add(smoke);
    }
  }

  private smokeOver(castle: SimCastle): void {
    const y = castle.ground / WORLD_PER_UNIT, side = this.sim.castles.indexOf(castle);
    for (const cell of castle.cells) {
      if (!cell || cell.type >= PLATFORMS) continue;
      const [x, z] = cellCentre(cell), share = durabilityShare(cell.type, cell.durability);
      const smoke = buildingSmoke({ type: cell.type, x: x / WORLD_PER_UNIT, y, z: z / WORLD_PER_UNIT, size: footprint(cell.type), share,
        damaged: damageStage(share, this.source.damageStages[cell.type] ?? 0) > 0, underConstruction: cell.construction !== undefined }, this.sim.clock, this.rand);
      for (const p of smoke) this.particles.add(p);
    }
    for (const w of castle.weapons) {
      const since = w && this.source.sinceShot(side, w);
      if (!w || since === undefined || !smokes(w.type, since)) continue;
      for (const p of weaponSmoke(w.type, since, this.source.weaponModels(side, w), this.rand)) this.particles.add(p);
    }
  }

  event(e: SimEvent): void {
    this.clouds.event(e);
    if (e.kind === 'removal' && e.what.kind === 'bolt') this.bolt(e.what);
    if (e.kind === 'explosion') this.strike(e.type, 'ground', e.at);
    if (e.kind !== 'landed' || e.end === 'left') return;
    const type = e.type - FIRST_WEAPON;
    if (e.end === 'shield') this.shield(e.type, e.at);
    else if (e.end === 'castle') this.strike(type, 'castle', e.at, areaDamageForType(e.hit?.type ?? 0) > 0);
    else if (e.end === 'air') this.strike(type, 'castle', e.at, false); // a hit in the air leaves no crater
    else if (e.flagged) this.strike(type, hasLava(this.source.level) ? 'lava' : 'liquid', e.at, false);
    else this.strike(type, 'ground', e.at);
  }

  /** The lightning bolt from above the struck castle's middle onto the cell (0x4496a0). */
  private bolt({ owner, type, b, c }: { owner: number; type: number; b: number; c: number }): void {
    const { start, ground } = this.sim.castles[owner]!;
    const [xmin, xmax, zmin, zmax] = castleBox(start);
    const shape = boltShape({ type: start.type, col: start.col, row: start.row, ground, x: [xmin, xmax], z: [zmin, zmax] },
      { type, col: b, row: c }, { size: this.source.sizes[type]!, endHeight: this.source.boltHeights[type]! });
    this.bolts.push({ shape, since: this.sim.clock });
  }

  /** `burns`: a blast leaves no crater under a building that cannot burn. */
  private strike(type: number, struck: Struck, at: Vec3, burns = true): void {
    const { clock } = this.sim, [x, y, z] = at.map((v) => v / WORLD_PER_UNIT) as [number, number, number];
    const { effects, flash } = impactOf(type, struck);
    for (const effect of effects) this.playing.push({ ...effect, x, y, z, turn: (this.rand() / 0x8000) * 2 * Math.PI, since: clock });
    if (flash) this.flashes.push({ model: 'explosion', since: clock, x, y, z, tilt: 0, yaw: 0 });
    const radius = SCORCH_RADIUS[type] ?? 0;
    if (!burns || radius === 0) return;
    this.craters.add(at[0], at[2], radius, clock);
    this.source.scorch?.(type, at[0], at[2], radius);
  }

  /** The shot shows on the shield it met, turned outwards from the middle of the castle. */
  private shield(weapon: number, at: Vec3): void {
    const middles = this.sim.castles.map(({ start, ground }): Vec3 => {
      const [xmin, xmax, zmin, zmax] = castleBox(start);
      return [(xmin + xmax) >> 1, ground, (zmin + zmax) >> 1];
    });
    const away = (c: Vec3): Vec3 => [at[0] - c[0], at[1] - c[1], at[2] - c[2]];
    const [dx, dy, dz] = middles.map(away).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0]!;
    const [x, y, z] = at.map((v) => v / WORLD_PER_UNIT) as [number, number, number];
    const type = weapon > 0x35 ? 0x2e : weapon; // the balls a rocket sheds count as gun shots
    this.flashes.push({ model: shotClass(type) === 1 ? 'shield1' : 'shield0', since: this.sim.clock, x, y, z,
      // The model's top points at -y.
      tilt: Math.acos(Math.max(-1, Math.min(1, -dy / (Math.hypot(dx, dy, dz) || 1)))), yaw: Math.atan2(-dx, -dz) });
  }

  /** The balls in the air. `part` of a tick has passed since the last one: a ball is drawn one tick late and moves evenly. */
  ballModels(part: number): PlacedModel[] {
    return [...this.flights].flatMap(([b, { from, to, speed }]) => {
      if (!this.started(b)) return [];
      const at = [0, 1, 2].map((k) => from[k]! + (to[k]! - from[k]!) * part) as unknown as Vec3;
      const ball = ballModel(b.ball.type - FIRST_WEAPON, at, speed);
      return ball ? [{ ...ball, layer: 'solid' as const }] : [];
    });
  }

  flashModels(): PlacedFlash[] {
    const bolts = this.bolts.map(({ shape, since }): PlacedFlash =>
      ({ model: 'bolt', at: boltPlacement(shape), light: 1, alpha: boltAlpha(this.sim.clock - since) / 255 }));
    return bolts.concat(this.flashes.map((f) => {
      const look = lookOf(f), t = this.sim.clock - f.since, size = look.size + look.growth * t;
      const [ct, st, cy, sy] = [Math.cos(f.tilt), Math.sin(f.tilt), Math.cos(f.yaw), Math.sin(f.yaw)];
      const alpha = ((look.bright - look.fade * t) & 0xff) / 255; // the game's byte wraps around
      return { model: f.model, alpha, light: f.model === 'explosion' ? 1 : alpha,
        at: [cy * size, sy * st * size, sy * ct * size, f.x, 0, ct * size, -st * size, f.y, -sy * size, cy * st * size, cy * ct * size, f.z] };
    }));
  }

  /** Everything that faces the viewer. `castles` are the models drawn now: burning ammunition has a flame. */
  sprites(castles: readonly PlacedModel[]): Sprite[] {
    const { clock, magic } = this.sim;
    const out: Sprite[] = [...this.particles.list, ...this.flames.list];
    for (const p of this.playing) out.push(...playedSprites(p, this.source.recorded, clock));
    if (magic.weather.rain === 0) {
      castles.forEach(({ model, at }, i) => {
        if (!POT.test(model)) return;
        out.push({ x: at[3]!, y: at[7]! - POT_UP, z: at[11]!, w: POT_WIDTH, h: POT_HEIGHT, r: 255, g: 255, b: 255, a: 255,
          kind: FLAME + ((clock + i) % FLAME_PICTURES) });
      });
    }
    return out;
  }
}
