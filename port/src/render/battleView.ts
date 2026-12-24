// Draws a level in WebGL2 (P8.4f): sky, clouds, backdrop, terrain, then the castles. Takes its own input types only
// (LevelScene, CastleGroup, an hour); the match page hands its state over through them.
import { OrbitCamera } from './camera.js';
import { lightAt, type Rgb } from './exeTables.js';
import { type CastleGroup, type LevelScene } from './levelScene.js';
import { type MeshPart } from './models.js';
import { skyColours, skyMesh } from './sky.js';
import { GRID, groundAt, terrainColours } from './terrainMesh.js';
import { type TextureImage } from './texFile.js';

/** Vertex attribute slots, the same in every program. INSTANCE takes three slots (a 3 x 4 matrix). */
const POSITION = 0, UV = 1, NORMAL = 2, COLOUR = 3, INSTANCE = 4;

/** The game multiplies texture and light and doubles the result, so 0x80 is neutral light. */
const LIT_FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D picture;
in vec2 uv;
in vec4 light;
out vec4 colour;
void main() {
  vec4 t = texture(picture, uv);
  colour = vec4(min(t.rgb * light.rgb * 2.0, 1.0), t.a * light.a);
  if (colour.a < 0.02) discard;
}`;

const TERRAIN_VERTEX = `#version 300 es
uniform mat4 view;
layout(location = ${POSITION}) in vec3 position;
layout(location = ${UV}) in vec2 corner;
layout(location = ${COLOUR}) in vec4 tint;
out vec2 uv;
out vec4 light;
void main() { uv = corner; light = tint; gl_Position = view * vec4(position, 1.0); }`;

const MODEL_VERTEX = `#version 300 es
uniform mat4 view;
uniform vec3 ambient, sunColour, sunFrom, backColour, viewRight, viewDown;
uniform bool shiny;
layout(location = ${POSITION}) in vec3 position;
layout(location = ${UV}) in vec2 corner;
layout(location = ${NORMAL}) in vec3 normal;
layout(location = ${INSTANCE}) in vec4 row0;
layout(location = ${INSTANCE + 1}) in vec4 row1;
layout(location = ${INSTANCE + 2}) in vec4 row2;
out vec2 uv;
out vec4 light;
void main() {
  vec3 n = vec3(dot(row0.xyz, normal), dot(row1.xyz, normal), dot(row2.xyz, normal));
  float facing = dot(n, sunFrom);
  // Shiny parts show the texture as a mirror: its middle faces the viewer.
  uv = shiny ? 0.5 + 0.5 * vec2(dot(n, viewRight), dot(n, viewDown)) : corner;
  light = vec4(min(ambient + sunColour * max(facing, 0.0) + backColour * max(-facing, 0.0), 1.0), 1.0);
  vec4 p = vec4(position, 1.0);
  gl_Position = view * vec4(dot(row0, p), dot(row1, p), dot(row2, p), 1.0);
}`;

const SKY_VERTEX = `#version 300 es
uniform mat4 view;
layout(location = ${POSITION}) in vec3 position;
layout(location = ${COLOUR}) in vec4 tint;
out vec4 light;
void main() { light = tint; gl_Position = view * vec4(position, 1.0); }`;

const SKY_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 light;
out vec4 colour;
void main() { colour = vec4(light.rgb, 1.0); }`;

const PLACEMENT_FLOATS = 12;
/** The sun's light travels along (1, 1, 1) with y down (light 0x2191eb8), so it comes from the opposite side. */
const SUN_FROM: Rgb = [-1 / Math.sqrt(3), -1 / Math.sqrt(3), -1 / Math.sqrt(3)];
const UP: Rgb = [0, -1, 0];
const BLACK: Rgb = [0, 0, 0];
/** Ids of BodenSet_*.tex. */
const GROUND_TEXTURES = Array.from({ length: 10 }, (_, i) => 1980 + i);
/** Cloud models hang this far above the origin. */
const CLOUD_Y = -100;

interface ModelDraw {
  readonly vao: WebGLVertexArrayObject;
  readonly count: number;
  readonly instances: number;
  readonly texture: number | null;
  readonly decal: boolean;
  readonly shiny: boolean;
}

/** WebGL objects that live and die together (a level, a set of castles). */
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

  texture(width: number, height: number, rgba: Uint8Array, wrap: GLenum): WebGLTexture {
    const gl = this.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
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
  readonly backdrop: readonly ModelDraw[];
  readonly clouds: readonly ModelDraw[];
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
  private level: LevelDraw | null = null;
  private castles: { readonly own: Owned; readonly draws: readonly ModelDraw[] } | null = null;
  private hour = 0x40;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false });
    if (!gl) throw new Error('this browser has no WebGL 2');
    this.gl = gl;
    this.terrainProgram = program(gl, TERRAIN_VERTEX, LIT_FRAGMENT);
    this.modelProgram = program(gl, MODEL_VERTEX, LIT_FRAGMENT);
    this.skyProgram = program(gl, SKY_VERTEX, SKY_FRAGMENT);
    this.white = new Owned(gl).texture(1, 1, new Uint8Array([255, 255, 255, 255]), gl.REPEAT);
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
    this.level?.own.free();
    this.level = null;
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

    const still = (parts: readonly MeshPart[], y: number): ModelDraw[] =>
      this.models(own, parts, [[1, 0, 0, 0, 0, 1, 0, y, 0, 0, 1, 0]], false);
    const backdrop = still(scene.backdrop, 0), clouds = still(scene.clouds, CLOUD_Y);
    this.level = { scene, own, textures, terrain, terrainColours: terrainColourBuffer, sky, skyColours: skyColourBuffer,
      skyCount: dome.indices.length, backdrop, clouds, light };
    this.camera = new OrbitCamera((x, z) => groundAt(scene.collision, x, z));
    this.setHour(this.hour);
  }

  setCastles(group: CastleGroup | null): void {
    this.castles?.own.free();
    this.castles = null;
    if (!group) return;
    const own = new Owned(this.gl);
    const draws: ModelDraw[] = [];
    for (const [name, parts] of group.models) {
      const at = group.placed.filter((p) => p.model === name);
      draws.push(...this.models(own, parts, at.map((p) => p.at), at[0]?.decal ?? false));
    }
    // Ground pictures first: buildings stand on them.
    this.castles = { own, draws: draws.sort((a, b) => Number(b.decal) - Number(a.decal)) };
  }

  /** Time of day as a tile of the light picture, 0..255: 0x40 is noon, 0xc0 midnight. */
  setHour(hour: number): void {
    this.hour = ((Math.floor(hour) % 256) + 256) % 256;
    const level = this.level;
    if (!level) return;
    const gl = this.gl, { corners } = level.scene.terrain;
    const byCorner = new Uint32Array(terrainColours(level.light, level.scene.alpha, this.hour).buffer, 0, GRID * GRID);
    gl.bindBuffer(gl.ARRAY_BUFFER, level.terrainColours);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, Uint32Array.from(corners, (c) => byCorner[c]!));
    gl.bindBuffer(gl.ARRAY_BUFFER, level.skyColours);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, skyColours(level.scene.sky, this.hour));
  }

  draw(): void {
    const gl = this.gl, level = this.level;
    const width = Math.max(1, Math.round(this.canvas.clientWidth * devicePixelRatio));
    const height = Math.max(1, Math.round(this.canvas.clientHeight * devicePixelRatio));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    gl.viewport(0, 0, width, height);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!level) return;
    const view = this.camera.matrix(width / height);
    const light = lightAt(level.scene.tables.lightKeys, this.hour);

    // The far picture never hides anything nearer.
    gl.depthMask(false);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    this.use(this.skyProgram, view);
    gl.bindVertexArray(level.sky);
    gl.drawElements(gl.TRIANGLES, level.skyCount, gl.UNSIGNED_SHORT, 0);
    gl.enable(gl.BLEND);
    this.use(this.modelProgram, view);
    const { right, down } = this.camera.axes();
    gl.uniform3f(gl.getUniformLocation(this.modelProgram, 'viewRight'), ...right);
    gl.uniform3f(gl.getUniformLocation(this.modelProgram, 'viewDown'), ...down);
    this.setLight(light.cloudAmbient, light.cloudTop, UP, light.cloudBottom);
    for (const d of level.clouds) this.drawModel(level, d);
    this.setLight(light.ambient, light.sun, SUN_FROM, BLACK);
    for (const d of level.backdrop) this.drawModel(level, d);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    gl.depthMask(true);
    this.use(this.terrainProgram, view);
    gl.bindVertexArray(level.terrain);
    for (const run of level.scene.terrain.runs) {
      gl.bindTexture(gl.TEXTURE_2D, level.textures.get(run.texture)?.texture ?? this.white);
      gl.drawElements(gl.TRIANGLES, run.count, gl.UNSIGNED_INT, 4 * run.first);
    }

    if (this.castles) {
      const { draws } = this.castles;
      const seeThrough = (d: ModelDraw): boolean => d.texture !== null && (level.textures.get(d.texture)?.alpha ?? false);
      this.use(this.modelProgram, view);
      gl.depthMask(false);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -2);
      for (const d of draws) if (d.decal) this.drawModel(level, d);
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.depthMask(true);
      for (const d of draws) if (!d.decal && !seeThrough(d)) this.drawModel(level, d);
      for (const d of draws) if (!d.decal && seeThrough(d)) this.drawModel(level, d);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }

  private colourBuffer(own: Owned, empty: Uint8Array, size: number): WebGLBuffer {
    const gl = this.gl, b = own.buffer(gl.ARRAY_BUFFER, empty, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(COLOUR);
    gl.vertexAttribPointer(COLOUR, size, gl.UNSIGNED_BYTE, true, 0, 0);
    return b;
  }

  /** One draw per texture of a model, for all its places at once. */
  private models(own: Owned, parts: readonly MeshPart[], places: readonly (readonly number[])[], decal: boolean): ModelDraw[] {
    const gl = this.gl;
    const instances = own.buffer(gl.ARRAY_BUFFER, Float32Array.from(places.flat()));
    return parts.map((part) => {
      const vao = own.vertexArray();
      own.attribute(POSITION, 3, part.positions);
      own.attribute(UV, 2, part.uvs);
      own.attribute(NORMAL, 3, part.normals);
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      for (let row = 0; row < 3; row++) {
        gl.enableVertexAttribArray(INSTANCE + row);
        gl.vertexAttribPointer(INSTANCE + row, 4, gl.FLOAT, false, 4 * PLACEMENT_FLOATS, 16 * row);
        gl.vertexAttribDivisor(INSTANCE + row, 1);
      }
      return { vao, count: part.positions.length / 3, instances: places.length, texture: part.texture, decal, shiny: part.shiny };
    });
  }

  private use(p: WebGLProgram, view: Float32Array): void {
    this.gl.useProgram(p);
    this.gl.uniformMatrix4fv(this.gl.getUniformLocation(p, 'view'), false, view);
  }

  private setLight(ambient: Rgb, front: Rgb, from: Rgb, back: Rgb): void {
    const gl = this.gl, p = this.modelProgram;
    for (const [name, v] of Object.entries({ ambient, sunColour: front, sunFrom: from, backColour: back })) {
      gl.uniform3f(gl.getUniformLocation(p, name), v[0], v[1], v[2]);
    }
  }

  private drawModel(level: LevelDraw, d: ModelDraw): void {
    const gl = this.gl;
    // A part without a texture in the file is drawn in plain light.
    gl.bindTexture(gl.TEXTURE_2D, (d.texture === null ? undefined : level.textures.get(d.texture)?.texture) ?? this.white);
    gl.uniform1i(gl.getUniformLocation(this.modelProgram, 'shiny'), d.shiny ? 1 : 0);
    gl.bindVertexArray(d.vao);
    gl.drawArraysInstanced(gl.TRIANGLES, 0, d.count, d.instances);
  }
}
