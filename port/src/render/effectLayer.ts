// Draws sprites, flashes, craters and stars into BattleView's canvas (P8.4fg, P8.4fl). Smoke lies over the picture by its
// alpha; fire, explosions and stars add their light. Unlike ground and castles, they are not doubled: the top byte of
// their texture flags is 0 (alpha) or 3 (add), not 4 (d3d_Dll 0x502a340).
import { FOG_FRAGMENT, FOG_VERTEX, type BattleView } from './battleView.js';
import { NO_FOG, type Fog } from './fog.js';
import { addsLight } from './effectFiles.js';
import { CORNER, mergeAdding, spriteRuns, type Run } from './effectMesh.js';
import { starSky, starsAt } from './stars.js';
import type { TextureImage } from './texFile.js';

const VERTEX = `#version 300 es
uniform mat4 view;
layout(location = 0) in vec3 position;
layout(location = 1) in vec2 corner;
layout(location = 2) in vec4 tint;
out vec2 uv;
out vec4 light;
${FOG_VERTEX}
void main() { uv = corner; light = tint; gl_Position = view * vec4(position, 1.0); fogged(); }`;
const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D picture;
in vec2 uv;
in vec4 light;
${FOG_FRAGMENT}
out vec4 colour;
void main() {
  vec4 t = texture(picture, uv) * light;
  colour = vec4(mix(fogColour, t.rgb, clear), t.a);
}`;

/** How a layer meets what is there: stars lie behind everything, craters on the ground, the rest in the open. */
export type Depth = 'sky' | 'ground' | 'air';

export class EffectLayer {
  private readonly gl: WebGL2RenderingContext;
  private readonly program: WebGLProgram;
  private readonly view: WebGLUniformLocation | null;
  private readonly vao: WebGLVertexArrayObject;
  private readonly buffer: WebGLBuffer;
  private readonly textures = new Map<number, { readonly texture: WebGLTexture; readonly adds: boolean }>();

  /** The canvas must have its WebGL 2 context already (BattleView). */
  constructor(canvas: HTMLCanvasElement) {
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
    for (const [slot, size, at] of [[0, 3, 0], [1, 2, 12], [2, 4, 20]] as const) {
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, size, gl.FLOAT, false, 4 * CORNER, at);
    }
    gl.bindVertexArray(null);
  }

  setPictures(pictures: ReadonlyMap<number, TextureImage>): void {
    const { gl } = this;
    for (const { texture } of this.textures.values()) gl.deleteTexture(texture);
    this.textures.clear();
    for (const [id, image] of pictures) {
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, image.width, image.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, image.rgba);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.textures.set(id, { texture, adds: addsLight(image) });
    }
  }

  /**
   * Runs without a picture are left out. BattleView draws the sky with blending, face culling and depth writes off, and
   * leaves culling and depth writes on after a frame. Both are put back without asking WebGL: a query makes the page wait
   * for the graphics card (P8.7d).
   */
  draw(view: Float32Array, runs: readonly Run[], depth: Depth, fog: Fog = NO_FOG): void {
    const { gl } = this;
    const shown = mergeAdding(runs.filter((r) => r.corners.length > 0 && this.textures.has(r.picture)),
      (picture) => this.textures.get(picture)!.adds);
    if (shown.length === 0) return;
    const data = new Float32Array(shown.reduce((sum, r) => sum + r.corners.length, 0));
    let to = 0;
    for (const { corners } of shown) {
      data.set(corners, to);
      to += corners.length;
    }
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.view, false, view);
    gl.uniform2f(gl.getUniformLocation(this.program, 'fogRange'), fog.start, fog.end);
    const colour = gl.getUniformLocation(this.program, 'fogColour');
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
    gl.enable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    if (depth === 'ground') {
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(-2, -2);
    }
    let first = 0;
    for (const { picture, corners } of shown) {
      const { texture, adds } = this.textures.get(picture)!, count = corners.length / CORNER;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      // Added light fades out: black fog (blend mode 3, 0x50200a0).
      gl.uniform3f(colour, ...(adds ? [0, 0, 0] as const : fog.colour));
      if (adds) gl.blendFunc(gl.ONE, gl.ONE);
      else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, first, count);
      first += count;
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    if (depth !== 'sky') {
      gl.depthMask(true);
      gl.enable(gl.CULL_FACE);
    }
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
  }
}

/** The effects of a view, with stars in its sky at night once setPictures has their pictures. */
export function effectsFor(view: BattleView, canvas: HTMLCanvasElement): EffectLayer {
  const layer = new EffectLayer(canvas), sky = starSky();
  view.drawSky = (matrix, hour, fog) => layer.draw(matrix, spriteRuns(starsAt(sky, hour), view.camera), 'sky', fog);
  return layer;
}
