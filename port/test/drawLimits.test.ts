// Limits on what a frame may cost, as counts (P8.7d; scripts/speed-report.mjs measures whole frames on the user's own
// game files).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EffectLayer, type Depth } from '../src/render/effectLayer.js';
import { mergeAdding, spriteRuns } from '../src/render/effectMesh.js';
import { FIRST_STAR, MOON, starSky, starsAt } from '../src/render/stars.js';

const camera = { axes: () => ({ right: [1, 0, 0] as const, down: [0, 1, 0] as const }) };

test('pictures that add light are one draw call each, between those that do not', () => {
  const night = spriteRuns(starsAt(starSky(), 0xc0), camera as never);
  assert.ok(night.length > 500, `${night.length} runs from far to near`);
  const merged = mergeAdding(night, () => true);
  assert.deepEqual(merged.map((r) => r.picture).sort(), [MOON, FIRST_STAR, FIRST_STAR + 1, FIRST_STAR + 2, FIRST_STAR + 3]);
  const floats = (runs: typeof night) => runs.reduce((sum, r) => sum + r.corners.length, 0);
  assert.equal(floats(merged), floats(night));
  // Picture 2 lies over what is behind it by its alpha: nothing moves across it.
  const run = (picture: number, v: number) => ({ picture, corners: [v] });
  const mixed = [run(1, 0), run(3, 1), run(1, 2), run(2, 3), run(1, 4), run(2, 5), run(2, 6)];
  assert.deepEqual(mergeAdding(mixed, (p) => p !== 2).map((r) => [r.picture, ...r.corners]),
    [[1, 0, 2], [3, 1], [2, 3], [1, 4], [2, 5], [2, 6]]);
});

/** A WebGL context that only notes which calls were made. */
function recorder(): { canvas: HTMLCanvasElement; calls: [string, unknown[]][] } {
  const calls: [string, unknown[]][] = [];
  const gl = new Proxy({}, {
    get: (_, name: string) => (name === name.toUpperCase() ? name : (...args: unknown[]) => {
      calls.push([name, args]);
      return {};
    }),
  });
  return { canvas: { getContext: () => gl } as unknown as HTMLCanvasElement, calls };
}

test('effects are drawn without asking WebGL for its state, and leave it as BattleView does', () => {
  const { canvas, calls } = recorder();
  const layer = new EffectLayer(canvas);
  layer.setPictures(new Map([[MOON, { id: MOON, width: 1, height: 1, rgba: new Uint8Array(4), alpha: false }]]));
  const runs = spriteRuns(starsAt(starSky(), 0x40).concat(starSky()[0]!), camera as never);
  // BattleView draws the sky with all three off, and ends a frame with culling and depth writes on.
  const wanted: Record<Depth, boolean> = { sky: false, ground: true, air: true };
  for (const depth of ['sky', 'ground', 'air'] as const) {
    calls.length = 0;
    layer.draw(new Float32Array(16), runs, depth);
    assert.ok(calls.some(([name]) => name === 'drawArrays'), depth);
    assert.deepEqual(calls.filter(([name]) => name === 'getParameter' || name === 'isEnabled'), [], depth);
    const last = (match: (name: string, args: unknown[]) => boolean) => calls.filter(([n, a]) => match(n, a)).at(-1);
    const isOn = (cap: string): boolean => last((n, a) => (n === 'enable' || n === 'disable') && a[0] === cap)![0] === 'enable';
    assert.equal(isOn('BLEND'), false, depth);
    assert.equal(isOn('CULL_FACE'), wanted[depth], depth);
    assert.equal(last((n) => n === 'depthMask')![1][0], wanted[depth], depth);
  }
});
