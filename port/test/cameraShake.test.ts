import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { crc32 } from 'node:zlib';
import {
  LAUNCH_SHOCK, ShakeMap, earthquakeShock, readShotShocks, removalShock, shakeCamera, type CameraPosition, type ShakeView,
} from '../src/cameraShake.js';
import { Lcg } from '../src/computerOpponent.js';

// Results of the original functions, run in an emulator on made-up shocks (tools_src/camera_shake_vectors.py).
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
interface Run {
  name: string;
  shocks: [tick: number, x: number, z: number, strength: number][];
  want: [crc: number, highest: number][];
  camera: [tick: number, at: CameraPosition, screen: number, seed: number, want: [number, number, number, seed: number]][];
}
const { runs } = JSON.parse(readFileSync(`${root}tools_src/golden/camera_shake.json`, 'utf8')) as { runs: Run[] };
const viewOf = (screen: number): ShakeView => (screen === 3 ? 'still' : screen === 4 ? 'weapon' : 'normal');

/** Lcg does not show its state, so the draw after the shake stands for it. */
const nextDraw = (seed: number): number => new Lcg(seed).next();

test('the golden file holds 5 runs, 500 ticks and 334 camera updates', () => {
  const sum = (f: (r: Run) => number): number => runs.reduce((n, r) => n + f(r), 0);
  assert.deepEqual([runs.length, sum((r) => r.want.length), sum((r) => r.camera.length)], [5, 500, 334]);
});

for (const run of runs) {
  test(`map and camera equal the original on every tick: ${run.name}`, () => {
    const map = new ShakeMap();
    run.want.forEach(([crc, highest], t) => {
      for (const [tick, x, z, strength] of run.shocks) if (tick === t) map.add(x, z, strength);
      map.step();
      const { now, before } = map.snapshot();
      assert.equal(Math.max(...now), highest, `tick ${t}`);
      assert.equal(crc32(before, crc32(now)), crc, `tick ${t}`);
      for (const [tick, at, screen, seed, want] of run.camera) {
        if (tick !== t) continue;
        const rng = new Lcg(seed);
        const got = shakeCamera(map, at, viewOf(screen), () => rng.next());
        assert.deepEqual([...got, rng.next()], [want[0], want[1], want[2], nextDraw(want[3])], `tick ${t}, screen ${screen}`);
      }
    });
  });
}

test('a shock spreads as a ring and dies out', () => {
  const map = new ShakeMap();
  map.add(0, 0, 212);
  assert.equal(map.at(1023, 1023), 212);
  assert.equal(map.at(1024, 0), 0);
  map.step();
  assert.deepEqual([map.at(0, 0), map.at(1024, 1024), map.at(2048, 0)], [0, 53, 0]);
  let ticks = 1;
  for (; map.snapshot().now.some((v) => v > 0) || map.snapshot().before.some((v) => v > 0); ticks++) map.step();
  assert.ok(ticks < 100, `${ticks} ticks`);
});

test('clear removes both buffers', () => {
  const map = new ShakeMap();
  map.add(0, 0, 255);
  map.step();
  map.clear();
  map.step();
  assert.ok(map.snapshot().now.every((v) => v === 0));
});

test('a resting map and the still view draw no random number', () => {
  const none = (): number => assert.fail('no draw expected');
  const map = new ShakeMap();
  assert.deepEqual(shakeCamera(map, [1, 2, 3], 'normal', none), [1, 2, 3]);
  map.add(0, 0, 255);
  assert.deepEqual(shakeCamera(map, [1, 2, 3], 'still', none), [1, 2, 3]);
});

test('shocks of launch, removed buildings and Erdbeben', () => {
  assert.equal(LAUNCH_SHOCK, 6);
  assert.deepEqual([0x15, 0x10, 0x0f, 0x1c].map(removalShock), [212, 100, 0, 0]);
  assert.deepEqual([0, 1, 2, 3].map((c) => earthquakeShock(c, 2)), [48, 48, 96, 48]);
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('shocks per shot type from the EXE', { skip: !existsSync(exe) && 'no game media' }, () => {
  const bytes = readFileSync(exe);
  const shocks = readShotShocks(bytes);
  for (let type = 0; type <= 0x18; type++) {
    assert.equal(shocks.flight(type), Math.floor(13 / (1 + bytes[0x135210 + type]!)));
    assert.equal(shocks.impact(type), type === 0x12 ? 0 : bytes[0x135290 + type]);
    assert.equal(shocks.impact(type, true), 0);
  }
  assert.throws(() => shocks.impact(0x19), RangeError);
});
