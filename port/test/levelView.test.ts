import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GRID_CELLS, type HmmGrid } from '../src/levelFiles.js';
import { hslToRgb, levelToRgba, textureHue, VIEW_SIZE } from '../src/levelView.js';

// synthetic grid only, no game bytes
function syntheticGrid(): HmmGrid {
  const heights = new Int16Array(GRID_CELLS);
  const textureIds = new Uint8Array(GRID_CELLS);
  const orientations = new Uint8Array(GRID_CELLS);
  for (let i = 0; i < GRID_CELLS; i++) {
    heights[i] = i % 200;
    textureIds[i] = i % 5;
  }
  // the far row and column are fill cells
  for (let i = 0; i < GRID_CELLS; i++) {
    if (Math.floor(i / 128) === 127 || i % 128 === 127) {
      textureIds[i] = 0xcd;
      orientations[i] = 0xcd;
    }
  }
  return { count: GRID_CELLS, heights, textureIds, orientations };
}

test('one RGBA pixel per cell, opaque', () => {
  const px = levelToRgba(syntheticGrid());
  assert.equal(px.length, VIEW_SIZE * VIEW_SIZE * 4);
  for (let i = 3; i < px.length; i += 4) assert.equal(px[i], 255);
});

test('fill cells are black, other cells are not', () => {
  const px = levelToRgba(syntheticGrid());
  const fill = (127 * 128 + 5) * 4;
  assert.deepEqual([px[fill], px[fill + 1], px[fill + 2]], [0, 0, 0]);
  const plain = (3 * 128 + 5) * 4;
  assert.ok(px[plain]! + px[plain + 1]! + px[plain + 2]! > 0);
});

test('same texture id gives the same colour, different ids differ', () => {
  const grid = syntheticGrid();
  grid.heights.fill(0); // flat, so only the texture id changes the colour
  const px = levelToRgba(grid);
  const at = (c: number) => Array.from(px.subarray(c * 4, c * 4 + 3));
  assert.deepEqual(at(0), at(5)); // texture 0 at cells 0 and 5
  assert.notDeepEqual(at(0), at(1));
});

test('hue and hsl stay in range', () => {
  for (let id = 0; id < 256; id++) {
    const h = textureHue(id);
    assert.ok(h >= 0 && h < 360);
  }
  assert.deepEqual(hslToRgb(0, 1, 0.5), [255, 0, 0]);
  assert.deepEqual(hslToRgb(120, 1, 0.5), [0, 255, 0]);
});
