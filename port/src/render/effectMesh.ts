// Turns effects into triangles for EffectLayer: sprites that face the viewer, flash models and craters. No DOM.
import type { OrbitCamera } from './camera.js';
import { craterAlpha, type Crater } from './craters.js';
import { CRATER_PICTURE, type EffectFiles } from './effectFiles.js';
import type { PlacedFlash } from './matchEffects.js';
import type { Sprite } from './particles.js';
import { CELL_UNITS, GRID, HALF } from './terrainMesh.js';

/** Numbers per corner: x, y, z, u, v, r, g, b, a (colours 0..1). */
export const CORNER = 9;

/** Triangles with one picture. */
export interface Run { readonly picture: number; readonly corners: number[] }

/** Adds to the last run while the picture stays the same, so that the order of drawing is kept. */
function runFor(runs: Run[], picture: number): number[] {
  const last = runs.at(-1);
  if (last?.picture === picture) return last.corners;
  const corners: number[] = [];
  runs.push({ picture, corners });
  return corners;
}

const QUAD = [[-1, -1], [1, -1], [-1, 1], [-1, 1], [1, -1], [1, 1]] as const;

/** Far sprites first, so that near smoke lies over them. */
export function spriteRuns(sprites: readonly Sprite[], camera: OrbitCamera): Run[] {
  const { right: r, down: d } = camera.axes();
  const forward = [r[1] * d[2] - r[2] * d[1], r[2] * d[0] - r[0] * d[2], r[0] * d[1] - r[1] * d[0]] as const;
  const far = sprites.map((s) => s.x * forward[0] + s.y * forward[1] + s.z * forward[2]);
  const runs: Run[] = [];
  for (const i of [...sprites.keys()].sort((a, b) => far[b]! - far[a]!)) {
    const s = sprites[i]!, corners = runFor(runs, s.kind);
    for (const [u, v] of QUAD) {
      const a = u * s.w, b = v * s.h;
      corners.push(s.x + a * r[0] + b * d[0], s.y + a * r[1] + b * d[1], s.z + a * r[2] + b * d[2], (u + 1) / 2, (v + 1) / 2,
        s.r / 255, s.g / 255, s.b / 255, s.a / 255);
    }
  }
  return runs;
}

export function flashRuns(flashes: readonly PlacedFlash[], models: EffectFiles['flashes']): Run[] {
  const runs: Run[] = [];
  for (const { model, at: m, light, alpha } of flashes) {
    for (const { texture, positions: p, uvs } of models.get(model) ?? []) {
      if (texture === null) continue;
      const corners = runFor(runs, texture);
      for (let i = 0, t = 0; i < p.length; i += 3, t += 2) {
        const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
        corners.push(m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, m[4]! * x + m[5]! * y + m[6]! * z + m[7]!,
          m[8]! * x + m[9]! * y + m[10]! * z + m[11]!, uvs[t]!, uvs[t + 1]!, light, light, light, alpha);
      }
    }
  }
  return runs;
}

/** `light` has four bytes of ground light per grid corner. */
export function craterRuns(craters: readonly Crater[], clock: number, light: Uint8Array): Run[] {
  const runs: Run[] = [];
  for (const crater of craters) {
    const { corners: c } = crater, alpha = craterAlpha(crater, clock), corners = runFor(runs, CRATER_PICTURE);
    for (let i = 0; i < c.length; i += 5) {
      const x = c[i]!, z = c[i + 2]!, col = (x + HALF) / CELL_UNITS, row = (z + HALF) / CELL_UNITS;
      const c0 = Math.min(GRID - 2, Math.max(0, Math.floor(col))), r0 = Math.min(GRID - 2, Math.max(0, Math.floor(row)));
      const s = col - c0, t = row - r0, at = 4 * (r0 * GRID + c0);
      const mix = (k: number): number => ((1 - t) * ((1 - s) * light[at + k]! + s * light[at + 4 + k]!)
        + t * ((1 - s) * light[at + 4 * GRID + k]! + s * light[at + 4 * GRID + 4 + k]!)) / 255;
      corners.push(x, c[i + 1]!, z, c[i + 3]!, c[i + 4]!, mix(0), mix(1), mix(2), alpha);
    }
  }
  return runs;
}

/**
 * Fewer draw calls for the same picture (P8.7d): pictures that add their light show the same in any order, as long as
 * none of them writes depth, so the runs of each one between two others are joined. The night sky's stars mix four
 * pictures from far to near, which is about 770 runs without this.
 */
export function mergeAdding(runs: readonly Run[], adds: (picture: number) => boolean): Run[] {
  const out: Run[] = [];
  const stretch = new Map<number, number[][]>();
  const close = (): void => {
    for (const [picture, parts] of stretch) out.push({ picture, corners: parts.flat() });
    stretch.clear();
  };
  for (const run of runs) {
    if (!adds(run.picture)) {
      close();
      out.push(run);
      continue;
    }
    const parts = stretch.get(run.picture);
    if (parts) parts.push(run.corners);
    else stretch.set(run.picture, [run.corners]);
  }
  close();
  return out;
}
