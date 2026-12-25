// Ground, light, sky and trees against the original's code, run in an emulator (tools_src/terrain_vectors.py, P8.4o).
// The input is made up here the way the tool makes it, so no game data is needed.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { loadCollisionTables } from '../src/collision.js';
import { parseHmm } from '../src/levelFiles.js';
import { HourColours } from '../src/render/hourColours.js';
import { burnTrees, plantTrees } from '../src/render/scenery.js';
import { skyColours } from '../src/render/sky.js';
import { buildTerrain, GRID, LIGHT_EDGE, terrainColours } from '../src/render/terrainMesh.js';
import { hourOfClock } from '../src/sim/daytime.js';
import { canonicalGround, canonicalTrees } from './terrainCanon.js';

interface Golden {
  ground: { seed: number; sha256: string }[];
  light: { setting: number; clock: number; corners: string; sky: string }[];
  trees: { seed: number; count: number; sha256: string; burns: { hit: [number, number, number, 1 | 2]; pictures: string; burnt: number }[] }[];
}
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/terrain.json', import.meta.url), 'utf8')) as Golden;

const digest = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex');

/** The top byte of each step of x = x * 1664525 + 1013904223. */
function noise(seed: number, length: number): Uint8Array {
  const out = new Uint8Array(length);
  for (let i = 0, x = seed; i < length; i++) {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    out[i] = x >>> 24;
  }
  return out;
}

function madeLevel(seed: number): Uint8Array {
  const raw = noise(seed, 4 * GRID * GRID), pln = new Uint8Array(4 + 4 * GRID * GRID);
  const view = new DataView(pln.buffer), from = new DataView(raw.buffer);
  view.setUint32(0, GRID * GRID, true);
  for (let i = 0; i < GRID * GRID; i++) {
    view.setInt16(4 + 2 * i, (from.getUint16(2 * i, true) % 4001) - 2000, true);
    pln[4 + 2 * GRID * GRID + 2 * i] = raw[2 * GRID * GRID + 2 * i]! % 93;
    pln[4 + 2 * GRID * GRID + 2 * i + 1] = raw[2 * GRID * GRID + 2 * i + 1]! % 8;
  }
  return pln;
}

/**
 * Made-up texture turns, as the tool writes them over the EXE's eight records. A record holds the corners (0,0), (1,0),
 * (1,1), (0,1); the port keeps them row by row (exeTables.ts).
 */
const turnBits = noise(9, 64);
const TURNS = Array.from({ length: 8 }, (_, o) => [0, 1, 2, 3, 6, 7, 4, 5].map((k) => turnBits[8 * o + k]! & 1));

test('corners, texture ids, texture turns and triangles of a made-up ground equal the emulated chunks', () => {
  for (const c of golden.ground) {
    const mesh = buildTerrain(parseHmm(madeLevel(c.seed)), TURNS);
    assert.equal(digest(canonicalGround(mesh)), c.sha256, `seed ${c.seed}`);
  }
});

test('ground colours and sky colours equal the emulated light at every hour', () => {
  const picture = new Uint8Array(4 * LIGHT_EDGE * LIGHT_EDGE), base = noise(3, 4 * 4099);
  for (let at = 0; at < picture.length; at += base.length) picture.set(base.subarray(0, picture.length - at), at);
  const alpha = noise(4, GRID * GRID), sky = noise(5, 256 * 24);
  const ground = new HourColours(), dome = new HourColours();
  assert.ok(golden.light.length >= 20);
  for (const c of golden.light) {
    const hour = hourOfClock(c.clock, c.setting);
    const corners = ground.at(hour, (tile) => terrainColours(picture, alpha, tile));
    assert.equal(digest(corners), c.corners, `setting ${c.setting}, clock ${c.clock}: ground`);
    // The dome has nine rings of 33 vertices; ring 0 has the colour of ring 1 (the horizon), ring r the colour 8 - r.
    const rings = dome.at(hour, (tile) => skyColours(sky, tile));
    const original = Buffer.from(c.sky, 'hex');
    for (let ring = 1; ring <= 8; ring++) {
      const want = [...original.subarray(4 * (8 - ring), 4 * (8 - ring) + 3)];
      assert.deepEqual([...rings.subarray(ring * 33 * 3, ring * 33 * 3 + 3)], want, `clock ${c.clock}: ring ${ring}`);
    }
  }
});

test('the trees stand where the emulated original sets them, and burn like its trees', () => {
  const pln = madeLevel(6), density = noise(7, 0x3000).map((v) => v & 0x3f);
  const tables = loadCollisionTables(pln, new Uint8Array(0x1000));
  for (const c of golden.trees) {
    let trees = plantTrees(density, tables, c.seed);
    assert.equal(trees.length, c.count);
    assert.equal(digest(canonicalTrees(trees)), c.sha256, `seed ${c.seed}`);
    for (const { hit, pictures } of c.burns) {
      trees = burnTrees(trees, ...hit);
      assert.equal(digest(Uint8Array.from(trees, (t) => t.picture)), pictures, `seed ${c.seed}, hit ${hit.join(',')}`);
    }
  }
});
