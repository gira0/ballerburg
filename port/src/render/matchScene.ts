// The match in the 3D view (P8.4fa; notes/P8.4fa-3d-match.md): match state to models, a ray from the pointer to the
// castles, and what the port draws over the picture (balls, impacts, target path, places). Reads the match, never
// changes it. The game's own models come from castleModels.ts; the marks over the picture are the port's own.
import { castleGridToWorld, type CastleStart } from '../castles.js';
import { buildTicks } from '../construction.js';
import { fullDurability } from '../damage.js';
import { GRID_COLS, footprint } from '../removal.js';
import type { Vec3 } from '../shotPhysics.js';
import {
  barrel, cellAtWorld, isBall, weaponCentre, type BallRecord, type Sim, type SimCastle, type SimCell,
  type SimEvent, type SimWeapon,
} from '../sim/state.js';
import type { OrbitCamera } from './camera.js';
import { castleScene, parseLevelRecord, parsePlateau, type CastleInput, type CastleItem, type Placement, type PlacedModel } from './castleModels.js';
import type { RenderTables } from './exeTables.js';
import type { GameFiles } from './gameFiles.js';
import { loadCastles, type CastleGroup, type LevelScene, type ModelCache } from './levelScene.js';
import type { MeshPart } from './models.js';
import { groundAt, HALF, WORLD_PER_UNIT } from './terrainMesh.js';

type Tables = Pick<RenderTables, 'sizes' | 'wallHeights'>;
type Models = ReadonlyMap<string, readonly MeshPart[]>;

/** Cell types that only carry a weapon: the weapon's own entry brings their ground picture. */
const isPlatform = (type: number): boolean => type >= 0x1f && type <= 0x21;
/** Types a match can put into a castle and castleModels.ts has a model for. */
export const MATCH_TYPES: readonly number[] = [
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, 29,
  0x22, 0x23, 0x24, 0x25, 0x26, 0x2b, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33,
];
const LAST_WALL_SHAPE = 11;

const toUnits = (v: Vec3): Vec3 => [v[0] / WORLD_PER_UNIT, v[1] / WORLD_PER_UNIT, v[2] / WORLD_PER_UNIT];

/** Every model a match can need, so that a new building never waits for a file. */
export async function loadMatchModels(models: ModelCache, scene: LevelScene): Promise<Models> {
  const items = MATCH_TYPES.map((type): CastleItem => ({ type, x: 0, y: 0, turn: 0 }));
  return (await loadCastles(models, scene, [{ player: 0, start: { col: 0, row: 0, type: 0 }, items }])).models;
}

/**
 * Every castle that some record of a level uses, and plateau 0 for levels without a record. A level can have several
 * records with different castles, and the match plays one of them.
 */
export async function campaignCastles(files: GameFiles, scene: LevelScene): Promise<CastleInput[]> {
  const names = files.names().filter((name) => /^data\\kampagne\\lv\d+_\d+_\d+\.odn$/.test(name));
  const used = new Set([0, 1, 2, 3].map((player) => `${player} 0`));
  for (const bytes of await Promise.all(names.map((name) => files.record(name)))) {
    const { level, plateaus } = parseLevelRecord(bytes);
    if (level === scene.level) plateaus.forEach((id, player) => { if (id !== null) used.add(`${player} ${id}`); });
  }
  // Some records name a list that the archive does not hold.
  const held = [...used].map((key) => key.split(' ').map(Number) as [number, number])
    .filter(([, id]) => files.has(`data\\plateaus\\plateau.${id}`));
  return Promise.all(held.map(async ([player, id]) => {
    const items = parsePlateau(await files.record(`data\\plateaus\\plateau.${id}`));
    return { player, start: scene.tables.startCells[scene.level]![player]!, items };
  }));
}

/** Turns a placed model about the upright line through (x, z) and lifts it. */
function swing(at: Placement, x: number, z: number, angle: number, lift: number): Placement {
  const c = Math.cos(angle), s = Math.sin(angle);
  const out = [...at];
  for (let k = 0; k < 4; k++) {
    const dx = at[k]! - (k === 3 ? x : 0), dz = at[8 + k]! - (k === 3 ? z : 0);
    out[k] = c * dx + s * dz + (k === 3 ? x : 0);
    out[8 + k] = c * dz - s * dx + (k === 3 ? z : 0);
  }
  out[7] = at[7]! - lift;
  return out;
}

/** Squeezes a model towards the ground: how the port shows a building site. */
function squeeze(at: Placement, ground: number, share: number): Placement {
  const out = [...at];
  for (let k = 4; k < 7; k++) out[k] = at[k]! * share;
  out[7] = ground + (at[7]! - ground) * share;
  return out;
}

/** Steps in which a building site grows. */
const GROWTH_STEPS = 24;

/** Finished share of a building site, 1 for a finished building. */
export function builtShare(cell: SimCell): number {
  if (!cell.construction) return 1;
  const total = buildTicks(cell.type);
  const steps = Math.floor((GROWTH_STEPS * (total - cell.construction.ticksLeft)) / total);
  return Math.max(2, steps) / GROWTH_STEPS;
}

/** Turns the match's castles into placed models. Keeps what did not change since the last call. */
export class CastlePainter {
  private readonly grounds: readonly number[];
  private readonly turns = new WeakMap<SimCell, number>();
  private readonly placed = new Map<string, readonly PlacedModel[]>();
  private signature = '';
  /** Buildings whose turn came from a plateau list. */
  turned = 0;
  /** What the last picture shows: "c" (building) or "w" (weapon) with side, type and grid corner. */
  shown: readonly string[] = [];

  /**
   * `ground` gives the height under a castle in render units. `plateaus` (campaignCastles) have the quarter turns that
   * the match's layout lists leave out: they only turn the pictures of the castle's first buildings.
   */
  constructor(
    private readonly sim: Sim, private readonly models: Models, private readonly tables: Tables,
    ground: (castle: CastleInput) => number, plateaus: readonly CastleInput[] = [],
  ) {
    this.grounds = sim.castles.map((c, player) => ground({ player, start: c.start, items: [] }));
    const same = (a: CastleStart, b: CastleStart): boolean => a.col === b.col && a.row === b.row && a.type === b.type;
    for (const castle of sim.castles) {
      // Walls take their turn from their neighbours, in the match as in the game.
      const cells = castle.cells.filter((c): c is SimCell => c !== undefined && c.type > LAST_WALL_SHAPE && !isPlatform(c.type));
      for (const { start, items } of plateaus) {
        if (!same(start, castle.start)) continue;
        const turns = new Map(items.map((i) => [`${i.type} ${i.x} ${i.y}`, i.turn]));
        const found = cells.map((c) => turns.get(`${c.type} ${c.b} ${c.c}`));
        if (found.includes(undefined)) continue;
        cells.forEach((c, i) => this.turns.set(c, found[i]!));
        this.turned += cells.length;
        break;
      }
    }
  }

  /** The castles as BattleView.setCastles takes them, or null when nothing changed since the last call. */
  update(): CastleGroup | null {
    const parts = this.sim.castles.flatMap((castle, side) => [
      ...castle.cells.flatMap((cell) => (cell && !isPlatform(cell.type) ? [this.building(side, castle, cell)] : [])),
      ...castle.weapons.flatMap((w) => (w ? [this.weapon(side, castle, w)] : [])),
    ]);
    const signature = parts.map((p) => p.key).join();
    if (signature === this.signature) return null;
    this.signature = signature;
    this.shown = parts.map((p) => p.key.split(' ').slice(0, 4).join(' '));
    const used = new Set(parts.map((p) => p.key));
    for (const key of this.placed.keys()) if (!used.has(key)) this.placed.delete(key);
    const placed = parts.flatMap(({ key, make }) => {
      let models = this.placed.get(key);
      if (!models) this.placed.set(key, (models = make()));
      return models;
    });
    const names = new Set(placed.map((p) => p.model));
    return { placed, models: new Map([...this.models].filter(([name]) => names.has(name))), unknown: new Map() };
  }

  private scene(side: number, castle: SimCastle, item: CastleItem): readonly PlacedModel[] {
    return castleScene({ player: side, start: castle.start, items: [item] }, this.grounds[side]!, this.tables).models;
  }

  private building(side: number, castle: SimCastle, cell: SimCell) {
    const turn = this.turns.get(cell) ?? (cell.flags >> 12) & 3;
    const share = builtShare(cell);
    return {
      key: `c${side} ${cell.type} ${cell.b} ${cell.c} ${turn} ${share.toFixed(2)}`,
      make: () => this.scene(side, castle, { type: cell.type, x: cell.b, y: cell.c, turn })
        .map((m) => (share === 1 ? m : { ...m, at: squeeze(m.at, this.grounds[side]!, share) })),
    };
  }

  private weapon(side: number, castle: SimCastle, w: SimWeapon) {
    const below = castle.cells[castle.cellGrid[w.b * GRID_COLS + w.c]!];
    const lift = below ? (this.tables.wallHeights[below.type] ?? 0) / WORLD_PER_UNIT : 0;
    return {
      key: `w${side} ${w.type} ${w.b} ${w.c} ${lift} ${w.heading}`,
      make: () => {
        const [x, z] = weaponCentre(castle, w);
        // The model at rest looks along the castle, a heading of `type` quarter turns.
        const angle = ((barrel(castle, w).heading - 1024 * castle.start.type) * Math.PI) / 2048;
        return this.scene(side, castle, { type: w.type, x: w.b, y: w.c, turn: 0 })
          .map((m) => (m.decal ? m : { ...m, at: swing(m.at, x / WORLD_PER_UNIT, z / WORLD_PER_UNIT, angle, lift) }));
      },
    };
  }
}

/** Height of every type's model above its ground, in render units: what the pointer can touch. */
export function modelHeights(models: Models, tables: Tables): Map<number, number> {
  return new Map(MATCH_TYPES.map((type) => {
    const input = { player: 0, start: { col: 0, row: 0, type: 0 }, items: [{ type, x: 0, y: 0, turn: 0 }] };
    let top = 0;
    for (const { model, at, decal } of castleScene(input, 0, tables).models) {
      if (decal) continue;
      for (const { positions: p } of models.get(model) ?? []) {
        for (let i = 0; i < p.length; i += 3) top = Math.min(top, at[4]! * p[i]! + at[5]! * p[i + 1]! + at[6]! * p[i + 2]! + at[7]!);
      }
    }
    return [type, -top];
  }));
}

// ---- pointer ----

export interface PickedPlace {
  /** World point (x, z) under the pointer. */
  readonly at: readonly [number, number];
  /** Castle cell under the pointer. */
  readonly side?: number;
  readonly cell?: number;
}

/** Direction through a point of the picture, (-1, -1) lower left to (1, 1) upper right. */
export function pointerRay(camera: OrbitCamera, aspect: number, px: number, py: number): { from: Vec3; along: Vec3 } {
  const m = camera.matrix(aspect);
  const { right: r, down: d } = camera.axes();
  const sx = Math.hypot(m[0]!, m[4]!, m[8]!), sy = Math.hypot(m[1]!, m[5]!, m[9]!);
  const forward: Vec3 = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]];
  const along = [0, 1, 2].map((k) => forward[k]! + (px / sx) * r[k]! - (py / sy) * d[k]!);
  const n = Math.hypot(...along);
  return { from: camera.eye(), along: along.map((v) => v / n) as unknown as Vec3 };
}

const MAX_WAY = 6000;

/** First ground or castle cell on a ray, or undefined when it leaves the map. `heights` as from modelHeights. */
export function pick(
  sim: Sim, heights: ReadonlyMap<number, number>, ray: { from: Vec3; along: Vec3 },
): PickedPlace | undefined {
  const { from, along } = ray;
  for (let way = 0; way < MAX_WAY;) {
    const [x, y, z] = [0, 1, 2].map((k) => from[k]! + along[k]! * way) as [number, number, number];
    if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) {
      way += 10;
      continue;
    }
    // y grows downwards
    const above = groundAt(sim.inputs.terrain, x, z) - y;
    const at = [x * WORLD_PER_UNIT, z * WORLD_PER_UNIT] as const;
    if (above < 60) {
      for (const [side, castle] of sim.castles.entries()) {
        const cell = cellAtWorld(castle, ...at);
        if (cell === undefined) continue;
        const { type, b, c } = castle.cells[cell]!;
        const weapon = castle.weapons[castle.weaponGrid[b * GRID_COLS + c]!];
        if (above <= (heights.get(type) ?? 0) + (weapon ? heights.get(weapon.type) ?? 0 : 0)) return { at, side, cell };
      }
    }
    if (above <= 0) return { at };
    way += Math.min(20, Math.max(0.5, (above - 60) * 0.5, above < 60 ? 1 : 0));
  }
  return undefined;
}

// ---- marks over the picture ----

export type Colour = readonly [number, number, number, number];

/** A square on the ground of a castle, in grid cells. */
export interface Mark { readonly side: number; readonly b: number; readonly c: number; readonly size: number; readonly colour: Colour }

const IMPACT_SECONDS = 0.7;
const TRAIL = 10;
const STONE: Colour = [0.13, 0.12, 0.11, 1], FIRE: Colour = [1, 0.5, 0.1, 1];
const DUST: Colour = [0.75, 0.68, 0.55, 0.7], HIT: Colour = [1, 0.55, 0.15, 0.85];
const PATH: Colour = [1, 1, 1, 0.75], SMOKE: Colour = [0.9, 0.9, 0.9, 0.5];
/** Feuerkatapult, Heiße Gina, Feuerballista and the rockets with their balls. */
const BURNING: ReadonlySet<number> = new Set([0x23, 0x25, 0x2c, 0x30, 0x33, 0x3a]);

/** Balls in the air with the way they came, and impacts that still show. Fed once per tick and per event. */
export class ShotMarks {
  private readonly ways = new Map<BallRecord, Vec3[]>();
  private impacts: { at: Vec3; hit: boolean; since: number }[] = [];

  constructor(private readonly sim: Sim) {}

  get balls(): number { return this.ways.size; }
  get impactCount(): number { return this.impacts.length; }

  /** Call after every tick. */
  tick(): void {
    const flying = new Set(this.sim.actions.filter((a): a is BallRecord => isBall(a) && a.start < this.sim.clock));
    for (const record of this.ways.keys()) if (!flying.has(record)) this.ways.delete(record);
    for (const record of flying) {
      const way = this.ways.get(record) ?? [];
      way.push(toUnits(record.ball.pos));
      if (way.length > TRAIL) way.shift();
      this.ways.set(record, way);
    }
  }

  /** `now` in seconds, the clock that draw() gets too. */
  event(e: SimEvent, now: number): void {
    if (e.kind === 'landed' && e.end !== 'left') this.impacts.push({ at: toUnits(e.at), hit: e.hit !== undefined, since: now });
  }

  /** `part` is how much of the next tick has passed, 0..1: the ball is drawn one tick late and moves evenly. */
  draw(out: Marks, now: number, part: number): void {
    for (const [record, way] of this.ways) {
      const colour = BURNING.has(record.type) ? FIRE : STONE;
      const last = way.at(-1)!, before = way.at(-2) ?? last;
      const at = [0, 1, 2].map((k) => before[k]! + (last[k]! - before[k]!) * part) as unknown as Vec3;
      out.line([...way.slice(0, -1), at], 0.6, SMOKE, true);
      out.disc(at, 1.3, 0.005, colour);
    }
    this.impacts = this.impacts.filter((i) => now - i.since < IMPACT_SECONDS);
    for (const { at, hit, since } of this.impacts) {
      const t = (now - since) / IMPACT_SECONDS;
      const [r, g, b, a] = hit ? HIT : DUST;
      out.disc(at, 2 + 6 * t, 0.006, [r, g, b, a * (1 - t)]);
    }
  }
}

const FLOATS = 7;
const DISC_CORNERS = 14;

/** Triangles of one frame: x, y, z, r, g, b, a per corner. Free of the DOM. */
export class Marks {
  readonly corners: number[] = [];
  private readonly right: Vec3;
  private readonly down: Vec3;
  private readonly eye: Vec3;

  constructor(camera: OrbitCamera, private readonly sim: Sim) {
    ({ right: this.right, down: this.down } = camera.axes());
    this.eye = camera.eye();
  }

  private away(at: Vec3): number { return Math.hypot(at[0] - this.eye[0], at[1] - this.eye[1], at[2] - this.eye[2]); }

  /** A round spot that faces the viewer, at least `least` of its distance wide. */
  disc(at: Vec3, radius: number, least: number, colour: Colour): void {
    const r = Math.max(radius, least * this.away(at));
    const corner = (i: number): number[] => {
      const a = (2 * Math.PI * i) / DISC_CORNERS, c = r * Math.cos(a), s = r * Math.sin(a);
      return [0, 1, 2].map((k) => at[k]! + c * this.right[k]! + s * this.down[k]!);
    };
    for (let i = 0; i < DISC_CORNERS; i++) this.corners.push(...at, ...colour, ...corner(i), ...colour, ...corner(i + 1), ...colour);
  }

  /** A line that faces the viewer. With `fade` its first end is clear. */
  line(points: readonly Vec3[], width: number, colour: Colour, fade = false): void {
    const [r, g, b, a] = colour;
    for (let i = 1; i < points.length; i++) {
      const p = points[i - 1]!, q = points[i]!;
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const, e = [p[0] - this.eye[0], p[1] - this.eye[1], p[2] - this.eye[2]] as const;
      const side = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]];
      const n = Math.hypot(...side);
      if (n === 0) continue;
      const w = Math.max(width, 0.002 * this.away(p)) / n;
      const at = (v: Vec3, s: number): number[] => v.map((x, k) => x + s * w * side[k]!);
      const from = [r, g, b, fade ? (a * (i - 1)) / points.length : a], to = [r, g, b, fade ? (a * i) / points.length : a];
      this.corners.push(...at(p, 1), ...from, ...at(p, -1), ...from, ...at(q, 1), ...to, ...at(q, 1), ...to, ...at(p, -1), ...from, ...at(q, -1), ...to);
    }
  }

  /** The way of an aimed shot, with a spot where it comes down. `track` in world units (play.ts preview). */
  path(track: readonly Vec3[]): void {
    const points = track.map(toUnits);
    this.line(points, 0.5, PATH);
    this.disc(points.at(-1)!, 3, 0.006, [1, 0.85, 0.1, 0.8]);
  }

  /** A square on the castle ground. `rim` lets it stand out around a building. Squares come before balls and lines. */
  square({ side, b, c, size, colour }: Mark, rim = 0): void {
    const castle = this.sim.castles[side]!;
    const y = castle.ground / WORLD_PER_UNIT - 0.6;
    const [p, q, r, s] = [[b - rim, c - rim], [b + size + rim, c - rim], [b - rim, c + size + rim], [b + size + rim, c + size + rim]].map(([x, z]) => {
      const [wx, wz] = castleGridToWorld(castle.start, x!, z!);
      return [wx / WORLD_PER_UNIT, y, wz / WORLD_PER_UNIT, ...colour];
    });
    this.corners.push(...p!, ...q!, ...r!, ...r!, ...q!, ...s!);
  }
}

const HURT: Colour = [1, 0.75, 0.1, 0.45], BROKEN: Colour = [0.95, 0.15, 0.1, 0.55];

/** Coloured squares under the damaged buildings of a side: what can be repaired. */
export function damageMarks(sim: Sim, side: number): Mark[] {
  return sim.castles[side]!.cells.flatMap((cell) => {
    if (!cell || cell.construction || isPlatform(cell.type)) return [];
    const share = cell.durability / fullDurability(cell.type);
    if (share >= 1) return [];
    return [{ side, b: cell.b, c: cell.c, size: footprint(cell.type), colour: share < 0.5 ? BROKEN : HURT }];
  });
}

const VERTEX = `#version 300 es
uniform mat4 view;
layout(location = 0) in vec3 position;
layout(location = 1) in vec4 tint;
out vec4 light;
void main() { light = tint; gl_Position = view * vec4(position, 1.0); }`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec4 light;
out vec4 colour;
void main() { colour = light; }`;

/** Draws the marks into BattleView's canvas, right after BattleView.draw(). */
export class MarkLayer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly view: WebGLUniformLocation | null;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2');
    if (!gl) throw new Error('this browser has no WebGL 2');
    this.gl = gl;
    this.program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(this.program, s);
    }
    gl.linkProgram(this.program);
    this.view = gl.getUniformLocation(this.program, 'view');
    this.vao = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    for (const [slot, size, at] of [[0, 3, 0], [1, 4, 12]] as const) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 4 * FLOATS, at);
    }
    gl.bindVertexArray(null);
  }

  draw(camera: OrbitCamera, marks: Marks): void {
    const { gl } = this;
    const corners = Float32Array.from(marks.corners);
    if (corners.length === 0) return;
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.view, false, camera.matrix(this.canvas.width / this.canvas.height));
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STREAM_DRAW);
    gl.enable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, 0, corners.length / FLOATS);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}

