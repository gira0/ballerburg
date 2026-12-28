// Draws a level in WebGL2 (P8.4f, P8.4fb): sky, clouds, backdrop, terrain, then the castles with their shadows and lit
// windows, and the trees. Takes its own input types only (LevelScene, CastleGroup, trees, an hour); the match page
// hands its state over through them.
import type { Detail } from '../settings.js';
import { OrbitCamera, type V3 } from './camera.js';
import { type Layer, type PlacedModel } from './castleModels.js';
import { DAY, lightAt, type Rgb } from './exeTables.js';
import { NO_FOG, nearestCastle, type Fog, type Nearest } from './fog.js';
import { WINDOW_TEXTURE, type CastleGroup, type CastleModels, type LevelScene } from './levelScene.js';
import { type MeshPart } from './models.js';
import { STILL, type MotionState } from './motion.js';
import { type Tree } from './scenery.js';
import { HourColours } from './hourColours.js';
import { skyColours, skyMesh } from './sky.js';
import { GRID, groundAt, terrainColours } from './terrainMesh.js';
import { type TextureImage } from './texFile.js';

/** Vertex attribute slots, the same in every program. INSTANCE takes three slots (a 3 x 4 matrix). */
const POSITION = 0, UV = 1, NORMAL = 2, COLOUR = 3, INSTANCE = 4, GLOW = 7;
/** Slots of a tree: middle, half size with the picture's number, light. */
const MIDDLE = 0, SIZE = 1, LIGHT = 2;

/** The card's fog per corner: clearness falls evenly from 1 at fogRange.x to 0 at fogRange.y along the line of sight. */
export const FOG_VERTEX = `uniform vec2 fogRange;
out float clear;
void fogged() { clear = clamp((fogRange.y - gl_Position.w) / (fogRange.y - fogRange.x), 0.0, 1.0); }`;
export const FOG_FRAGMENT = `uniform vec3 fogColour;
in float clear;`;

/** The game multiplies texture and light and doubles the result, so 0x80 is neutral light. */
const LIT_FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D picture;
in vec2 uv;
in vec4 light;
${FOG_FRAGMENT}
out vec4 colour;
void main() {
  vec4 t = texture(picture, uv);
  colour = vec4(mix(fogColour, min(t.rgb * light.rgb * 2.0, 1.0), clear), t.a * light.a);
  if (colour.a < 0.02) discard;
}`;

const TERRAIN_VERTEX = `#version 300 es
uniform mat4 view;
layout(location = ${POSITION}) in vec3 position;
layout(location = ${UV}) in vec2 corner;
layout(location = ${COLOUR}) in vec4 tint;
out vec2 uv;
out vec4 light;
${FOG_VERTEX}
void main() { uv = corner; light = tint; gl_Position = view * vec4(position, 1.0); fogged(); }`;

const MODEL_VERTEX = `#version 300 es
uniform mat4 view;
uniform vec3 ambient, sunColour, sunFrom, backColour, viewRight, viewDown;
uniform bool shiny;
uniform float fade;
${FOG_VERTEX}
layout(location = ${POSITION}) in vec3 position;
layout(location = ${UV}) in vec2 corner;
layout(location = ${NORMAL}) in vec3 normal;
layout(location = ${INSTANCE}) in vec4 row0;
layout(location = ${INSTANCE + 1}) in vec4 row1;
layout(location = ${INSTANCE + 2}) in vec4 row2;
layout(location = ${GLOW}) in float glow;
out vec2 uv;
out vec4 light;
void main() {
  vec3 n = vec3(dot(row0.xyz, normal), dot(row1.xyz, normal), dot(row2.xyz, normal));
  float facing = dot(n, sunFrom);
  // Shiny parts show the texture as a mirror: its middle faces the viewer.
  uv = shiny ? 0.5 + 0.5 * vec2(dot(n, viewRight), dot(n, viewDown)) : corner;
  light = vec4(min(ambient + sunColour * max(facing, 0.0) + backColour * max(-facing, 0.0), 1.0) * glow, fade);
  vec4 p = vec4(position, 1.0);
  gl_Position = view * vec4(dot(row0, p), dot(row1, p), dot(row2, p), 1.0);
  fogged();
}`;

const SKY_VERTEX = `#version 300 es
uniform mat4 view;
layout(location = ${POSITION}) in vec3 position;
layout(location = ${COLOUR}) in vec4 tint;
out vec4 light;
${FOG_VERTEX}
void main() { light = tint; gl_Position = view * vec4(position, 1.0); fogged(); }`;

const SKY_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 light;
${FOG_FRAGMENT}
out vec4 colour;
void main() { colour = vec4(mix(fogColour, light.rgb, clear), 1.0); }`;

/** Shadow models come flattened onto the ground; they are plain black. */
const SHADOW_VERTEX = `#version 300 es
uniform mat4 view;
layout(location = ${POSITION}) in vec3 position;
layout(location = ${INSTANCE}) in vec4 row0;
layout(location = ${INSTANCE + 1}) in vec4 row1;
layout(location = ${INSTANCE + 2}) in vec4 row2;
void main() {
  vec4 p = vec4(position, 1.0);
  gl_Position = view * vec4(dot(row0, p), dot(row1, p), dot(row2, p), 1.0);
}`;

const SHADOW_FRAGMENT = `#version 300 es
precision mediump float;
uniform float strength;
out vec4 colour;
void main() { colour = vec4(0.0, 0.0, 0.0, strength); }`;

/** A tree is a picture that always faces the viewer. */
const TREE_VERTEX = `#version 300 es
uniform mat4 view;
uniform vec3 viewRight, viewDown;
layout(location = ${MIDDLE}) in vec3 middle;
layout(location = ${SIZE}) in vec3 size;
layout(location = ${LIGHT}) in vec4 tint;
out vec3 uv;
out vec4 light;
${FOG_VERTEX}
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 off = (2.0 * corner - 1.0) * size.xy;
  uv = vec3(corner, size.z);
  light = tint;
  gl_Position = view * vec4(middle + off.x * viewRight + off.y * viewDown, 1.0);
  fogged();
}`;

const TREE_FRAGMENT = `#version 300 es
precision mediump float;
precision mediump sampler2DArray;
uniform sampler2DArray pictures;
in vec3 uv;
in vec4 light;
${FOG_FRAGMENT}
out vec4 colour;
void main() {
  vec4 t = texture(pictures, uv); // colours already multiplied by alpha
  colour = vec4(mix(fogColour * t.a, min(t.rgb * light.rgb * 2.0, t.a), clear), t.a) * light.a;
  if (colour.a < 0.02) discard;
}`;

/** 3 x 4 matrix and glow. */
const PLACEMENT_FLOATS = 13;
/** Three floats of position, three of size and picture, four bytes of light. */
const TREE_FLOATS = 7;
/** The sun's light travels along (1, 1, 1) with y down (light 0x2191eb8), so it comes from the opposite side. */
const SUN_FROM: Rgb = [-1 / Math.sqrt(3), -1 / Math.sqrt(3), -1 / Math.sqrt(3)];
const UP: Rgb = [0, -1, 0];
const BLACK: Rgb = [0, 0, 0];
/** Shows a texture as it is, since the shader doubles. */
const NEUTRAL: Rgb = [0.5, 0.5, 0.5];
const UNMOVED = { at: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0] };
/** Ids of BodenSet_*.tex. */
const GROUND_TEXTURES = Array.from({ length: 10 }, (_, i) => 1980 + i);
/** Cloud models hang this far above the origin. */
const CLOUD_Y = -100;
/** Darkest shadow: 0x64 of 0x100 (0x43c31e). */
const SHADOW_STRENGTH = 100 / 256;
/** Clock ticks per hour tile. */
const HOUR = DAY / 256;

/** Shadows fade in and out over the day and are gone at night (0x44e100); 0..1. */
export function shadowStrength(hour: number): number {
  const clock = hour * HOUR;
  const byte = clock < 0x200 ? clock >> 1 : clock < 0xe00 ? 255 : clock < 0x1000 ? (0xfff - clock) >> 1 : 0;
  return SHADOW_STRENGTH * (byte / 256);
}

/** Windows are lit from dusk to dawn (FUN_00464490). */
export function windowsLit(hour: number): boolean { return hour * HOUR > 0x12c0 && hour * HOUR < 0x1d40; }

interface ModelDraw {
  readonly vao: WebGLVertexArrayObject;
  readonly count: number;
  readonly texture: number | null;
  readonly shiny: boolean;
}

/** A model on the graphics card, with a buffer for its places. */
interface UploadedModel {
  readonly parts: readonly MeshPart[];
  readonly draws: readonly ModelDraw[];
  readonly places: WebGLBuffer;
}

/** A model and how often it stands in the picture. */
interface Shown {
  readonly model: UploadedModel;
  readonly layer: Layer;
  readonly count: number;
  /** The castle whose ground picture or shadow this is. */
  readonly side: number | undefined;
}

/** WebGL objects that live and die together (a level, a set of castles). */
/** `drop` is the game's TextureDetail value (HIGH 0, MEDIUM 1, LOW 2), `ratio` the most canvas pixels per CSS pixel. */
export const DETAIL: Readonly<Record<Detail, { readonly drop: number; readonly ratio: number }>> = {
  high: { drop: 0, ratio: Infinity },
  medium: { drop: 1, ratio: 1 },
  low: { drop: 2, ratio: 0.75 },
};

class Owned {
  private readonly frees: (() => void)[] = [];
  constructor(private readonly gl: WebGL2RenderingContext) {}

  buffer(target: GLenum, data: ArrayBufferView, usage: GLenum = this.gl.STATIC_DRAW): WebGLBuffer {
    const gl = this.gl, b = gl.createBuffer();
    gl.bindBuffer(target, b);
    gl.bufferData(target, data, usage);
    this.frees.push(() => gl.deleteBuffer(b));
    return b;
  }

  vertexArray(): WebGLVertexArrayObject {
    const gl = this.gl, vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    this.frees.push(() => gl.deleteVertexArray(vao));
    return vao;
  }

  attribute(slot: number, size: number, data: Float32Array): void {
    const gl = this.gl;
    this.buffer(gl.ARRAY_BUFFER, data);
    gl.enableVertexAttribArray(slot);
    gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 0, 0);
  }

  /** The textures made so far, with the number of the smallest of their reduced pictures. */
  readonly pictured: { readonly kind: GLenum; readonly texture: WebGLTexture; readonly levels: number }[] = [];

  texture(width: number, height: number, rgba: Uint8Array, wrap: GLenum): WebGLTexture {
    const gl = this.gl, t = gl.createTexture();
    this.pictured.push({ kind: gl.TEXTURE_2D, texture: t, levels: Math.floor(Math.log2(Math.max(width, height))) });
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    this.frees.push(() => gl.deleteTexture(t));
    return t;
  }

  /**
   * Pictures of one size as layers of one texture. Colours are multiplied by alpha, so that the colour of see-through
   * pixels does not show around small, far pictures.
   */
  pictures(images: readonly TextureImage[]): WebGLTexture {
    const gl = this.gl, t = gl.createTexture(), kind = gl.TEXTURE_2D_ARRAY;
    const { width, height } = images[0]!;
    this.pictured.push({ kind, texture: t, levels: Math.floor(Math.log2(Math.max(width, height))) });
    gl.bindTexture(kind, t);
    gl.texImage3D(kind, 0, gl.RGBA, width, height, images.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    images.forEach((image, i) => gl.texSubImage3D(kind, 0, 0, 0, i, width, height, 1, gl.RGBA, gl.UNSIGNED_BYTE,
      image.rgba.map((v, k) => (k % 4 === 3 ? v : Math.round((v * image.rgba[k | 3]!) / 255)))));
    gl.generateMipmap(kind);
    gl.texParameteri(kind, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(kind, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.frees.push(() => gl.deleteTexture(t));
    return t;
  }

  free(): void { for (const f of this.frees.splice(0)) f(); }
}

function program(gl: WebGL2RenderingContext, vertex: string, fragment: string): WebGLProgram {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(`shader: ${gl.getProgramInfoLog(p) ?? 'does not link'}`);
  }
  return p;
}

interface LevelDraw {
  readonly scene: LevelScene;
  readonly own: Owned;
  readonly textures: ReadonlyMap<number, { readonly texture: WebGLTexture; readonly alpha: boolean }>;
  readonly terrain: WebGLVertexArrayObject;
  readonly terrainColours: WebGLBuffer;
  readonly sky: WebGLVertexArrayObject;
  readonly skyColours: WebGLBuffer;
  readonly skyCount: number;
  readonly backdrop: UploadedModel;
  readonly clouds: readonly UploadedModel[];
  readonly trees: WebGLVertexArrayObject;
  readonly treeBuffer: WebGLBuffer;
  readonly treePictures: WebGLTexture;
  /** Decoded light picture, RGBA, top row first. */
  readonly light: ArrayLike<number>;
}

export class BattleView {
  camera = new OrbitCamera(() => 0);
  private readonly gl: WebGL2RenderingContext;
  private readonly terrainProgram: WebGLProgram;
  private readonly modelProgram: WebGLProgram;
  private readonly skyProgram: WebGLProgram;
  private readonly white: WebGLTexture;
  private readonly shadowProgram: WebGLProgram;
  private readonly treeProgram: WebGLProgram;
  private level: LevelDraw | null = null;
  /** Castle models stay on the graphics card from level to level. */
  private readonly uploaded = new Map<string, UploadedModel>();
  private readonly kept: Owned;
  private shown: readonly Shown[] = [];
  /** Models that move in the open, such as shots. */
  private moving: readonly Shown[] = [];
  /** Draws behind clouds and land, right after the sky (stars). Leaves the state of WebGL as it was. */
  drawSky: ((view: Float32Array, hour: number, fog: Fog) => void) | undefined;
  private trees: readonly Tree[] = [];
  /** Light at each grid corner, four bytes in one number. */
  private cornerLight: Uint32Array = new Uint32Array(GRID * GRID);
  private hour = 0x40;
  /** The level whose colours are those of `hour`. */
  private lit: LevelDraw | null = null;
  private readonly groundHours = new HourColours();
  private readonly skyHours = new HourColours();
  private detail: Detail = 'high';
  /** Fog of the running spells. */
  fog: Fog = NO_FOG;
  /** Middles of the castles of a running match; without them every castle has its ground pictures and shadows. */
  centres: readonly V3[] | undefined;
  private nearest: Nearest | undefined;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, stencil: true });
    if (!gl) throw new Error('this browser has no WebGL 2');
    this.gl = gl;
    this.terrainProgram = program(gl, TERRAIN_VERTEX, LIT_FRAGMENT);
    this.modelProgram = program(gl, MODEL_VERTEX, LIT_FRAGMENT);
    this.skyProgram = program(gl, SKY_VERTEX, SKY_FRAGMENT);
    this.shadowProgram = program(gl, SHADOW_VERTEX, SHADOW_FRAGMENT);
    this.treeProgram = program(gl, TREE_VERTEX, TREE_FRAGMENT);
    this.kept = new Owned(gl);
    this.white = this.kept.texture(1, 1, new Uint8Array([255, 255, 255, 255]), gl.REPEAT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.enable(gl.CULL_FACE);
    // Triangles run clockwise seen from their visible side.
    gl.frontFace(gl.CW);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  }

  /** Shows a level without castles. `light` is its decoded light picture (2048 x 2048 RGBA, top row first). */
  setLevel(scene: LevelScene, light: ArrayLike<number>): void {
    this.setCastles(null);
    this.setMoving([], new Map());
    this.level?.own.free();
    this.level = null;
    this.groundHours.clear();
    this.skyHours.clear();
    const gl = this.gl, own = new Owned(gl);
    // Terrain and ground pictures fill their faces exactly once; repeating would bleed in the opposite edge.
    const once = new Set([...scene.terrain.runs.map((r) => r.texture), ...GROUND_TEXTURES]);
    const textures = new Map([...scene.textures].map(([id, image]: [number, TextureImage]) => [id, {
      texture: own.texture(image.width, image.height, image.rgba, once.has(id) ? gl.CLAMP_TO_EDGE : gl.REPEAT),
      alpha: image.alpha,
    }]));

    const terrain = own.vertexArray();
    own.attribute(POSITION, 3, scene.terrain.positions);
    own.attribute(UV, 2, scene.terrain.uvs);
    own.buffer(gl.ELEMENT_ARRAY_BUFFER, scene.terrain.indices);
    const terrainColourBuffer = this.colourBuffer(own, new Uint8Array(4 * scene.terrain.corners.length), 4);

    const dome = skyMesh();
    const sky = own.vertexArray();
    own.attribute(POSITION, 3, dome.positions);
    own.buffer(gl.ELEMENT_ARRAY_BUFFER, dome.indices);
    const skyColourBuffer = this.colourBuffer(own, new Uint8Array(dome.positions.length), 3);

    const trees = own.vertexArray();
    const treeBuffer = own.buffer(gl.ARRAY_BUFFER, new Float32Array(TREE_FLOATS * scene.trees.length), gl.DYNAMIC_DRAW);
    for (const [slot, size, type, at] of [[MIDDLE, 3, gl.FLOAT, 0], [SIZE, 3, gl.FLOAT, 12], [LIGHT, 4, gl.UNSIGNED_BYTE, 24]] as const) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, type, type === gl.UNSIGNED_BYTE, 4 * TREE_FLOATS, at);
      gl.vertexAttribDivisor(slot, 1);
    }

    const backdrop = this.upload(own, scene.backdrop);
    this.put(backdrop, [UNMOVED], gl.STATIC_DRAW);
    this.level = { scene, own, textures, terrain, terrainColours: terrainColourBuffer, sky, skyColours: skyColourBuffer,
      skyCount: dome.indices.length, backdrop, clouds: scene.clouds.map((parts) => this.upload(own, parts)), light,
      trees, treeBuffer, treePictures: own.pictures(scene.treePictures) };
    this.applyDetail();
    this.setMotion(STILL);
    this.setTrees(scene.trees);
    this.camera = new OrbitCamera((x, z) => groundAt(scene.collision, x, z));
    this.setHour(this.hour);
  }

  /** Picture detail of the options (P8.5i): smaller textures, and fewer pixels on fine screens. */
  setDetail(detail: Detail): void {
    this.detail = detail;
    this.applyDetail();
  }

  private applyDetail(): void {
    const gl = this.gl, drop = DETAIL[this.detail].drop;
    for (const owned of [this.kept, this.level?.own]) {
      for (const { kind, texture, levels } of owned?.pictured ?? []) {
        gl.bindTexture(kind, texture);
        gl.texParameteri(kind, gl.TEXTURE_BASE_LEVEL, Math.min(drop, levels));
      }
    }
  }

  /** Castles in their present state. Models already on the graphics card are used again, so call it as often as needed. */
  setCastles(group: CastleGroup | null): void {
    this.shown = group ? this.place(group.placed, group.models, '') : [];
  }

  /** Moving models in their present places. They have buffers of their own, as castles show some of them too. */
  setMoving(placed: readonly PlacedModel[], models: CastleModels): void { this.moving = this.place(placed, models, 'moving '); }

  /** Light on the ground now, four bytes per grid corner. */
  get groundLight(): Uint8Array { return new Uint8Array(this.cornerLight.buffer, this.cornerLight.byteOffset, this.cornerLight.byteLength); }

  private place(placed: readonly PlacedModel[], models: CastleModels, set: string): Shown[] {
    const places = new Map<string, PlacedModel[]>();
    for (const p of placed) {
      // Flat things of different castles are drawn apart, so that all but the nearest can be left out.
      const group = p.side === undefined ? p.model : `${p.model}#${p.side}`;
      const list = places.get(group);
      if (list) list.push(p);
      else places.set(group, [p]);
    }
    return [...places].map(([group, list]) => {
      const name = list[0]!.model, parts = models.get(name) ?? [], key = set + group;
      let model = this.uploaded.get(key);
      if (!model || model.parts !== parts) this.uploaded.set(key, (model = this.upload(this.kept, parts)));
      this.put(model, list, this.gl.DYNAMIC_DRAW);
      return { model, layer: list[0]!.layer, count: list.length, side: list[0]!.side };
    });
  }

  /** The level's trees, whole or burnt. */
  setTrees(trees: readonly Tree[]): void { this.trees = trees; }

  /** Drifts the clouds. Everything else that moves comes with the castles. */
  setMotion(motion: MotionState): void {
    this.level?.clouds.forEach((cloud, i) => {
      const c = Math.cos(motion.clouds[i]!), s = Math.sin(motion.clouds[i]!);
      this.put(cloud, [{ at: [c, 0, s, 0, 0, 1, 0, CLOUD_Y, -s, 0, c, 0] }], this.gl.DYNAMIC_DRAW);
    });
  }

  /** Time of day as a tile of the light picture, 0 up to 256: 0x40 is noon, 0xc0 midnight. Between two tiles the light is mixed. */
  setHour(hour: number): void {
    const next = ((hour % 256) + 256) % 256;
    if (next === this.hour && this.lit === this.level) return;
    this.hour = next;
    this.lit = this.level;
    const level = this.level;
    if (!level) return;
    const gl = this.gl, { corners } = level.scene.terrain;
    const byCorner = new Uint32Array(this.groundHours.at(this.hour, (tile) => terrainColours(level.light, level.scene.alpha, tile)).buffer);
    this.cornerLight = byCorner;
    gl.bindBuffer(gl.ARRAY_BUFFER, level.terrainColours);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, Uint32Array.from(corners, (c) => byCorner[c]!));
    gl.bindBuffer(gl.ARRAY_BUFFER, level.skyColours);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.skyHours.at(this.hour, (tile) => skyColours(level.scene.sky, tile)));
  }

  draw(): void {
    const gl = this.gl, level = this.level;
    const ratio = Math.min(devicePixelRatio, DETAIL[this.detail].ratio);
    const width = Math.max(1, Math.round(this.canvas.clientWidth * ratio));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * ratio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    if (!level) return;
    const view = this.camera.matrix(width / height);
    this.nearest = this.centres && nearestCastle(this.camera.eye(), this.centres);
    const light = lightAt(level.scene.tables.lightKeys, this.hour);

    // The far picture never hides anything nearer.
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    this.use(this.skyProgram, view);
    gl.bindVertexArray(level.sky);
    gl.drawElements(gl.TRIANGLES, level.skyCount, gl.UNSIGNED_SHORT, 0);
    this.drawSky?.(view, this.hour, this.fog);
    gl.enable(gl.BLEND);
    this.use(this.modelProgram, view);
    this.faceViewer(this.modelProgram);
    this.setLight(light.cloudAmbient, light.cloudTop, UP, light.cloudBottom);
    // Layers 03, 02, 01: each lies over the ones before.
    for (const cloud of [...level.clouds].reverse()) for (const d of cloud.draws) this.drawModel(level, d, 1);
    this.setLight(light.ambient, light.sun, SUN_FROM, BLACK);
    for (const d of level.backdrop.draws) this.drawModel(level, d, 1);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    gl.depthMask(true);
    this.use(this.terrainProgram, view);
    gl.bindVertexArray(level.terrain);
    for (const run of level.scene.terrain.runs) {
      gl.bindTexture(gl.TEXTURE_2D, level.textures.get(run.texture)?.texture ?? this.white);
      gl.drawElements(gl.TRIANGLES, run.count, gl.UNSIGNED_INT, 4 * run.first);
    }

    const seeThrough = (d: ModelDraw): boolean => this.seeThrough(level, d);
    this.use(this.modelProgram, view);
    // Flat things on the ground: pictures under buildings, then shadows.
    gl.depthMask(false);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-2, -2);
    gl.uniform1f(gl.getUniformLocation(this.modelProgram, 'fade'), this.nearest?.fade ?? 1);
    this.drawLayer(level, 'ground', () => true);
    this.drawShadows(view);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);
    this.use(this.modelProgram, view);
    this.drawLayer(level, 'solid', (d) => !seeThrough(d));
    this.drawTrees(level, view);
    this.use(this.modelProgram, view);
    this.drawLayer(level, 'solid', seeThrough);

    // Light adds to what is there.
    gl.depthMask(false);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE);
    this.setLight(NEUTRAL, BLACK, UP, BLACK);
    // Glowing things fade out in the fog instead of turning grey.
    gl.uniform3f(gl.getUniformLocation(this.modelProgram, 'fogColour'), 0, 0, 0);
    if (windowsLit(this.hour) && level.textures.has(WINDOW_TEXTURE)) this.drawLayer(level, 'windows', () => true);
    this.drawLayer(level, 'flash', () => true);
    this.setLight(light.ambient, light.sun, SUN_FROM, BLACK);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  /**
   * Draws only these models, seen by a viewer at the origin, into the lower left corner of the canvas (P8.4fq): in the light
   * of the hour on black, or as a black shape on white. Returns the pixels, lowest row first; the next draw() paints over
   * them. Undefined without a level, or when the canvas is too small.
   */
  drawAlone(placed: readonly PlacedModel[], models: CastleModels, view: Float32Array, width: number, height: number, look: 'model' | 'shape'): Uint8Array | undefined {
    const { gl, level } = this;
    if (!level || this.canvas.width < width || this.canvas.height < height) return undefined;
    const paper = look === 'shape' ? 1 : 0;
    gl.viewport(0, 0, width, height);
    gl.clearColor(paper, paper, paper, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.clearColor(0, 0, 0, 0);
    this.use(this.modelProgram, view, NO_FOG);
    gl.uniform3f(gl.getUniformLocation(this.modelProgram, 'viewRight'), 1, 0, 0);
    gl.uniform3f(gl.getUniformLocation(this.modelProgram, 'viewDown'), 0, 1, 0);
    const { ambient, sun } = lightAt(level.scene.tables.lightKeys, this.hour);
    if (look === 'shape') this.setLight(BLACK, BLACK, SUN_FROM, BLACK);
    else this.setLight(ambient, sun, SUN_FROM, BLACK);
    gl.enable(gl.BLEND);
    const shown = this.place(placed, models, 'alone ');
    for (const soft of [false, true]) {
      for (const { model, count } of shown) {
        for (const d of model.draws) if (this.seeThrough(level, d) === soft) this.drawModel(level, d, count);
      }
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    const pixels = new Uint8Array(4 * width * height);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    return pixels;
  }

  private seeThrough(level: LevelDraw, d: ModelDraw): boolean {
    return d.texture !== null && (level.textures.get(d.texture)?.alpha ?? false);
  }

  private colourBuffer(own: Owned, empty: Uint8Array, size: number): WebGLBuffer {
    const gl = this.gl, b = own.buffer(gl.ARRAY_BUFFER, empty, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(COLOUR);
    gl.vertexAttribPointer(COLOUR, size, gl.UNSIGNED_BYTE, true, 0, 0);
    return b;
  }

  private drawLayer(level: LevelDraw, layer: Layer, wanted: (d: ModelDraw) => boolean): void {
    for (const { model, layer: own, count, side } of [...this.shown, ...this.moving]) {
      if (side !== undefined && this.nearest && side !== this.nearest.side) continue;
      if (own === layer) for (const d of model.draws) if (wanted(d)) this.drawModel(level, d, count);
    }
  }

  /** Every spot of ground gets dark once, however many shadows fall on it: the stencil remembers where. */
  private drawShadows(view: Float32Array): void {
    // Shadows go with the distance and with the fog (0x43c2de..0x43c346).
    const gl = this.gl, strength = shadowStrength(this.hour) * (this.nearest?.fade ?? 1) * ((256 - this.fog.strength) / 256);
    if (strength === 0) return;
    this.use(this.shadowProgram, view);
    gl.uniform1f(gl.getUniformLocation(this.shadowProgram, 'strength'), strength);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.polygonOffset(-4, -4);
    for (const { model, layer, count, side } of [...this.shown, ...this.moving]) {
      if (layer !== 'shadow' || (side !== undefined && this.nearest && side !== this.nearest.side)) continue;
      for (const d of model.draws) {
        gl.bindVertexArray(d.vao);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, d.count, count);
      }
    }
    gl.disable(gl.STENCIL_TEST);
    gl.enable(gl.CULL_FACE);
  }

  /** Far trees first, so that the soft edges of near ones lie over them. */
  private drawTrees(level: LevelDraw, view: Float32Array): void {
    const gl = this.gl, { trees } = this;
    if (trees.length === 0) return;
    // The last row of the clip matrix gives the distance along the line of sight.
    const far = Float32Array.from(trees, (t) => view[3]! * t.x + view[7]! * t.y + view[11]! * t.z);
    const order = Uint32Array.from(trees.keys()).sort((a, b) => far[b]! - far[a]!);
    const data = new Float32Array(TREE_FLOATS * trees.length), light = new Uint32Array(data.buffer);
    order.forEach((index, i) => {
      const t = trees[index]!, at = TREE_FLOATS * i;
      data.set([t.x, t.y, t.z, t.halfWidth, t.halfHeight, t.picture], at);
      light[at + 6] = this.cornerLight[t.corner]!;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, level.treeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    this.use(this.treeProgram, view);
    this.faceViewer(this.treeProgram);
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, level.treePictures);
    gl.bindVertexArray(level.trees);
    gl.disable(gl.CULL_FACE);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, trees.length);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.CULL_FACE);
  }

  /** One draw per texture of a model, for all its places at once. */
  private upload(own: Owned, parts: readonly MeshPart[]): UploadedModel {
    const gl = this.gl;
    const places = own.buffer(gl.ARRAY_BUFFER, new Float32Array(PLACEMENT_FLOATS), gl.DYNAMIC_DRAW);
    const draws = parts.map((part) => {
      const vao = own.vertexArray();
      own.attribute(POSITION, 3, part.positions);
      own.attribute(UV, 2, part.uvs);
      own.attribute(NORMAL, 3, part.normals);
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      for (let k = 0; k <= 3; k++) {
        const slot = k < 3 ? INSTANCE + k : GLOW;
        gl.enableVertexAttribArray(slot);
        gl.vertexAttribPointer(slot, k < 3 ? 4 : 1, gl.FLOAT, false, 4 * PLACEMENT_FLOATS, 16 * k);
        gl.vertexAttribDivisor(slot, 1);
      }
      return { vao, count: part.positions.length / 3, texture: part.texture, shiny: part.shiny };
    });
    return { parts, draws, places };
  }

  private put(model: UploadedModel, places: readonly Pick<PlacedModel, 'at' | 'glow'>[], usage: GLenum): void {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, model.places);
    gl.bufferData(gl.ARRAY_BUFFER, Float32Array.from(places.flatMap((p) => [...p.at, p.glow ?? 1])), usage);
  }

  private faceViewer(p: WebGLProgram): void {
    const gl = this.gl, { right, down } = this.camera.axes();
    gl.uniform3f(gl.getUniformLocation(p, 'viewRight'), ...right);
    gl.uniform3f(gl.getUniformLocation(p, 'viewDown'), ...down);
  }

  private use(p: WebGLProgram, view: Float32Array, fog: Fog = this.fog): void {
    const gl = this.gl;
    gl.useProgram(p);
    gl.uniformMatrix4fv(gl.getUniformLocation(p, 'view'), false, view);
    // A program without these uniforms has no location for them, and the calls do nothing.
    gl.uniform2f(gl.getUniformLocation(p, 'fogRange'), fog.start, fog.end);
    gl.uniform3f(gl.getUniformLocation(p, 'fogColour'), ...fog.colour);
    gl.uniform1f(gl.getUniformLocation(p, 'fade'), 1);
  }

  private setLight(ambient: Rgb, front: Rgb, from: Rgb, back: Rgb): void {
    const gl = this.gl, p = this.modelProgram;
    for (const [name, v] of Object.entries({ ambient, sunColour: front, sunFrom: from, backColour: back })) {
      gl.uniform3f(gl.getUniformLocation(p, name), v[0], v[1], v[2]);
    }
  }

  private drawModel(level: LevelDraw, d: ModelDraw, count: number): void {
    const gl = this.gl;
    // A part without a texture in the file is drawn in plain light.
    gl.bindTexture(gl.TEXTURE_2D, (d.texture === null ? undefined : level.textures.get(d.texture)?.texture) ?? this.white);
    gl.uniform1i(gl.getUniformLocation(this.modelProgram, 'shiny'), d.shiny ? 1 : 0);
    gl.bindVertexArray(d.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, d.count, count);
  }
}
