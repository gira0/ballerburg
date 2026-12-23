// Draws one parsed level as a plain picture (P8.5a). No game art: each cell is a placeholder colour that
// comes from its table B texture id, and its brightness comes from its table A height (P2.4f, P2.4k).
// The texture ids do not name the game's textures yet (needs the running game, P7), so the colours carry
// no meaning beyond "same id, same colour".
import { GRID_CELLS, type HmmGrid } from './levelFiles.js';

export const VIEW_SIZE = 128;

/** Placeholder hue for a texture id: a fixed integer hash mapped to 0..359 degrees. */
export function textureHue(textureId: number): number {
  return (Math.imul(textureId + 1, 2654435761) >>> 0) % 360;
}

/** HSL to RGB, each channel 0..255. */
export function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = h / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [Math.round((r1 + m) * 255), Math.round((g1 + m) * 255), Math.round((b1 + m) * 255)];
}

/**
 * RGBA pixels, one per cell, row-major 128 x 128 (ImageData-compatible).
 * Height is mapped linearly from the grid's own min..max to brightness, so the picture shows relief only.
 * Cells with the fill value 0xCDCD (the far row and column, P2.4k) are drawn black.
 */
export function levelToRgba(grid: HmmGrid): Uint8ClampedArray {
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < GRID_CELLS; i++) {
    const h = grid.heights[i]!;
    if (h < lo) lo = h;
    if (h > hi) hi = h;
  }
  const span = hi > lo ? hi - lo : 1;
  const out = new Uint8ClampedArray(GRID_CELLS * 4);
  for (let i = 0; i < GRID_CELLS; i++) {
    const o = i * 4;
    if (grid.textureIds[i] === 0xcd && grid.orientations[i] === 0xcd) {
      out[o + 3] = 255;
      continue;
    }
    const t = (grid.heights[i]! - lo) / span;
    const [r, g, b] = hslToRgb(textureHue(grid.textureIds[i]!), 0.45, 0.2 + 0.6 * t);
    out[o] = r;
    out[o + 1] = g;
    out[o + 2] = b;
    out[o + 3] = 255;
  }
  return out;
}
