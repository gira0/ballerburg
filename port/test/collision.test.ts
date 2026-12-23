import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CELL, FLAG_COUNT, FLAG_HIT, FLAG_HIT_BIT, FLAG_OUT_OF_WORLD, HEIGHT_COUNT,
  type CollisionTables, type ShotRecord, cellIndex, clampToWorld, collide, flagIndex,
  loadCollisionTables, nextEvent, surfaceHeight,
} from '../src/collision.js';

// Synthetic tables only: no game bytes. Heights are in the game's sign (y grows downwards).
function flatTables(height: number, flagBit = false): CollisionTables {
  return {
    heights: new Int16Array(HEIGHT_COUNT).fill(height),
    flags: new Uint8Array(FLAG_COUNT).fill(flagBit ? 0x80 : 0),
  };
}

function rec(prev: [number, number, number], cur: [number, number, number]): ShotRecord {
  return { prev, cur, hit: [0, 0, 0], flag: 0 };
}

test('loader skips the 4-byte header and negates the heights; flags are copied', () => {
  const pln = new Uint8Array(4 + 2 * HEIGHT_COUNT);
  const view = new DataView(pln.buffer);
  view.setInt16(4, 100, true);
  view.setInt16(4 + 2 * 5, -7, true);
  const hmm = new Uint8Array(FLAG_COUNT).fill(0x80);
  const t = loadCollisionTables(pln, hmm);
  assert.equal(t.heights[0], -100);
  assert.equal(t.heights[5], 7);
  assert.equal(t.flags[0], 0x80);
  assert.throws(() => loadCollisionTables(pln.subarray(0, 100), hmm), RangeError);
});

test('cell and flag indices follow the game formulas', () => {
  assert.equal(cellIndex(0, 0), 64 * 128 + 64 + 0);
  assert.equal(cellIndex(-0x8000, -0x8000), 0x1020);
  assert.equal(flagIndex(0, 0), 32 * 64 + 32);
  assert.equal(flagIndex(1023, 1023), 32 * 64 + 32);
  assert.equal(flagIndex(1024, 0), 32 * 64 + 33);
});

test('flat ground: a shot that comes down crosses at the right place', () => {
  const t = flatTables(0);
  const r = rec([0, -100, 0], [500, 100, 0]);
  assert.equal(collide(r, t, 1), FLAG_HIT);
  assert.deepEqual(r.hit, [250, 0, 0]);
});

test('flat ground: the same shot across a cell edge hits on the far side', () => {
  const t = flatTables(0);
  const r = rec([900, -100, 0], [1300, 100, 0]);
  assert.equal(collide(r, t, 1), FLAG_HIT);
  assert.equal(r.hit[0], 1100);
  assert.ok(Math.abs(r.hit[1]) <= 1, `y ${r.hit[1]}`);
});

test('a hit on a cell with the flag bit reports FLAG_HIT_BIT', () => {
  const r = rec([0, -100, 0], [500, 100, 0]);
  assert.equal(collide(r, flatTables(0, true), 1), FLAG_HIT_BIT);
});

test('a shot that stays above the ground does not hit', () => {
  const r = rec([0, -500, 0], [500, -100, 0]);
  assert.equal(collide(r, flatTables(0), 1), 0);
  assert.equal(r.flag, 0);
});

test('a start point inside the hit band returns at once, with no hooks', () => {
  let calls = 0;
  const r = rec([0, 10, 0], [500, 100, 0]);
  const flag = collide(r, flatTables(0), 0, { scan: () => { calls++; return 0; }, onStep: () => { calls++; } });
  assert.equal(flag, FLAG_HIT);
  assert.deepEqual(r.hit, [0, 10, 0]);
  assert.equal(calls, 0);
});

test('a vertical step outside -0x7fff..0x7ffe is not tested', () => {
  assert.equal(collide(rec([0, -100, 0], [0, -100 + 0x7fff, 0]), flatTables(0), 1), 0);
  assert.equal(collide(rec([0, 100, 0], [0, 100 - 0x8000, 0]), flatTables(0), 1), 0);
  // -0x7fff is inside the window: the start point is 100 above ground, in the band, so it hits at once.
  assert.equal(collide(rec([0, 100, 0], [0, 100 - 0x7fff, 0]), flatTables(0), 1), FLAG_HIT);
});

test('out of the world: flag 0x40000000 and the end is clamped to the world', () => {
  const r = rec([0, -100, 0], [0x7c00, -100, 0]);
  assert.equal(collide(r, flatTables(0), 1), FLAG_OUT_OF_WORLD);
  assert.deepEqual(clampToWorld([0, -100, 0], [0x7c00, -100, 0]), [0x7bff, -100, 0]);
  // Steps of -0x9000 wrap to +0x7000 first (the game wraps before it clamps).
  assert.deepEqual(clampToWorld([0, -100, 0], [-0x9000, -100, 0]), [0x7000, -100, 0]);
  assert.deepEqual(clampToWorld([-0x7000, 0, 0], [-0x8800, 0, 0]), [-0x8000, 0, 0]);
  // A step of 0x8000 or more wraps: from x = 0x7000 to x = -0x7000 is a step of -0xe000, so x wraps to 0x9000 and clamps.
  assert.deepEqual(clampToWorld([0x7000, 0, 0], [-0x7000, 0, 0]), [0x7bff, 0, 0]);
});

test('mode 0 runs the scan first and can abort; mode 1 runs no hooks', () => {
  const t = flatTables(0);
  let scans = 0, steps = 0;
  const abort = rec([900, -100, 0], [1300, 100, 0]);
  // Crossing a cell edge first makes a non-hit step, so the scan runs before the hit.
  const flag = collide(abort, t, 0, { scan: () => { scans++; return -1; }, onStep: () => { steps++; } });
  assert.equal(flag, -1);
  assert.equal(scans, 1);
  assert.equal(steps, 0);

  let calls = 0;
  const ok = rec([900, -100, 0], [1300, 100, 0]);
  assert.equal(collide(ok, t, 1, { onStep: () => { calls++; } }), FLAG_HIT);
  assert.equal(calls, 0);
});

test('mode 2 runs the step hooks at each step end', () => {
  const t = flatTables(0);
  const seen: number[] = [];
  const r = rec([900, -100, 0], [1300, 100, 0]);
  const flag = collide(r, t, 2, { onStep: (f) => seen.push(f) });
  assert.equal(flag, FLAG_HIT);
  assert.equal(seen.length >= 2, true);
  assert.equal(seen[seen.length - 1], FLAG_HIT);
  assert.equal(seen.slice(0, -1).every((f) => f === 0), true);
});

test('nextEvent: no event inside one triangle, edge and diagonal events otherwise', () => {
  // Both points on the u > v side, C too: no diagonal, and no edge is reached before C.
  assert.equal(nextEvent(600, 100, 700, 200), null);
  // Crossing the diagonal from u > v to u <= v.
  const d = nextEvent(600, 100, 300, 800);
  assert.ok(d !== null);
  assert.equal(d.along === d.ev - 100 || d.along === d.eu - 600, true);
  assert.equal(d.eu, d.ev);
  // Crossing the u = 1024 edge.
  const e = nextEvent(900, 100, 1300, 100);
  assert.ok(e !== null);
  assert.equal(e.total, 400);
  assert.equal(e.eu, CELL);
});

test('surface interpolation: the two triangles agree on the diagonal', () => {
  const heights = new Int16Array(HEIGHT_COUNT);
  const idx = cellIndex(0, 0);
  heights[idx] = 0; heights[idx + 1] = 100; heights[idx + 128] = 0; heights[idx + 129] = 200;
  const t: CollisionTables = { heights, flags: new Uint8Array(FLAG_COUNT) };
  // On the diagonal (u = v) both triangles give the same height.
  for (const k of [0, 300, 600, 1023]) {
    assert.equal(surfaceHeight(t, idx, k, k, 0), surfaceHeight(t, idx, k, k, 1));
  }
  assert.equal(surfaceHeight(t, idx, 1023, 1023, 0) >= 199, true);
});

test('random terrain: hit points lie on the surface (interpolation check)', () => {
  let seed = 12345;
  const rnd = (): number => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = seed;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const heights = new Int16Array(HEIGHT_COUNT);
  for (let r = 0; r < 128; r++) {
    for (let c = 0; c < 128; c++) {
      heights[r * 128 + c] = Math.round(-120 + 240 * rnd());
    }
  }
  // Smooth the grid a little so the walk is not dominated by spikes.
  const smooth = new Int16Array(heights);
  for (let r = 1; r < 127; r++) {
    for (let c = 1; c < 127; c++) {
      const i = r * 128 + c;
      smooth[i] = Math.round(((heights[i] ?? 0) * 2 + (heights[i - 1] ?? 0) + (heights[i + 1] ?? 0)
        + (heights[i - 128] ?? 0) + (heights[i + 128] ?? 0)) / 6);
    }
  }
  const t: CollisionTables = { heights: smooth, flags: new Uint8Array(FLAG_COUNT) };
  let hits = 0, checked = 0;
  for (let n = 0; n < 400; n++) {
    const px = Math.round(-6000 + 12000 * rnd()), pz = Math.round(-6000 + 12000 * rnd());
    const dx = Math.round(-1800 + 3600 * rnd()), dz = Math.round(-1800 + 3600 * rnd());
    const cx = px + dx, cz = pz + dz;
    if (cx >= 0x7b00 || cx < -0x7b00 || cz >= 0x7b00 || cz < -0x7b00) continue;
    const h0 = surfaceHeight(t, cellIndex(px, pz), mod(px), mod(pz), (mod(px) <= mod(pz) ? 1 : 0));
    const hEnd = surfaceHeight(t, cellIndex(cx, cz), mod(cx), mod(cz), (mod(cx) <= mod(cz) ? 1 : 0));
    // Start clearly above the ground, end clearly inside the hit band below it.
    const py = h0 - 500 - Math.round(200 * rnd());
    const cy = hEnd + 20 + Math.round(400 * rnd());
    if (cy - py >= 0x7000 || cy - py <= -0x7000) continue;
    checked++;
    const r = rec([px, py, pz], [cx, cy, cz]);
    const flag = collide(r, t, 1);
    if (flag === 0) continue;
    hits++;
    const [hx, hy, hz] = r.hit;
    const surf = surfaceHeight(t, cellIndex(hx, hz), mod(hx), mod(hz), (mod(hx) <= mod(hz) ? 1 : 0));
    assert.ok(Math.abs(hy - surf) <= 96, `hit ${hx},${hy},${hz} surface ${surf} flag ${flag}`);
  }
  assert.ok(checked > 200, `checked ${checked}`);
  assert.ok(hits > 150, `hits ${hits} of ${checked}`);
});

function mod(v: number): number {
  return v - Math.floor(v / CELL) * CELL;
}
