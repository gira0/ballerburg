// The lightning bolt against the original's drawing code, run in an emulator (tools_src/bolt_vectors.py, P8.4na).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { BOLT_TICKS, boltAlive, boltAlpha, boltPlacement, boltShape, type BoltCastle, type BoltCell } from '../src/render/bolts.js';

interface Frame { t: number; alpha: number; world: number[] }
interface Case {
  seed: number; castle: BoltCastle; cell: BoltCell; endHeight: number; size: number;
  scale: number; yaw: number; pitch: number; place: number[]; ticks: number; alphaStep: number; frames: Frame[];
}
interface Golden { ticks: number; cases: Case[] }
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/bolts.json', import.meta.url), 'utf8')) as Golden;

test('the golden file has three seeds of bolts and the game\'s tick count', () => {
  assert.equal(golden.ticks, BOLT_TICKS);
  assert.deepEqual([...new Set(golden.cases.map((c) => c.seed))].sort(), [1, 2, 3]);
  assert.ok(golden.cases.length >= 24);
});

test('start, length and both angles equal the emulated bolts', () => {
  for (const c of golden.cases) {
    const shape = boltShape(c.castle, c.cell, { size: c.size, endHeight: c.endHeight });
    assert.ok(Math.abs(shape.scale - c.scale) <= 1e-5 * Math.max(1, c.scale), `scale ${shape.scale} vs ${c.scale}`);
    assert.ok(Math.abs(shape.yaw - c.yaw) <= 2e-5, `yaw ${shape.yaw} vs ${c.yaw}`);
    assert.ok(Math.abs(shape.pitch - c.pitch) <= 2e-5, `pitch ${shape.pitch} vs ${c.pitch}`);
    shape.start.forEach((v, i) => assert.ok(Math.abs(v - c.place[i]!) <= 1e-4, `start ${i}`));
  }
});

test('each frame of the bolt\'s node equals the emulated world matrix, and the opacity byte', () => {
  for (const c of golden.cases) {
    const shape = boltShape(c.castle, c.cell, { size: c.size, endHeight: c.endHeight })!;
    const placement = boltPlacement(shape);
    for (const f of c.frames) {
      assert.equal(boltAlpha(f.t), f.alpha, `seed ${c.seed}, tick ${f.t}: opacity`);
      assert.ok(boltAlive(f.t));
      placement.forEach((v, i) => assert.ok(Math.abs(v - f.world[i]!) <= 2e-4, `seed ${c.seed}, tick ${f.t}, entry ${i}: ${v} vs ${f.world[i]}`));
    }
  }
});

test('the bolt is gone from its twelfth tick, and a castle type outside 0 to 3 has a bolt too', () => {
  assert.equal(boltAlive(BOLT_TICKS - 1), true);
  assert.equal(boltAlive(BOLT_TICKS), false);
  assert.ok(golden.cases.some((c) => c.castle.type === 4), 'the golden file has such a castle');
});
