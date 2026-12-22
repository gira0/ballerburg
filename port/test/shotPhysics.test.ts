import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { cdiv, fly, readShotTables, s16, step } from '../src/shotPhysics.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

interface Golden {
  type: number; speed: number; power: number; drag_num: number; drag_den: number; gravity: number;
  wind: [number, number]; start: [number, number, number]; head: number; elev: number; ticks: number;
  end_velocity: [number, number, number]; last_position: [number, number, number];
}
const golden: Golden[] = JSON.parse(readFileSync(`${root}tools_src/golden/shots.json`, 'utf8'));

test('replays every golden shot vector bit for bit', () => {
  assert.equal(golden.length, 144);
  for (const g of golden) {
    const shot = { speed: g.speed, power: g.power, drag: { num: g.drag_num, den: g.drag_den },
      gravity: g.gravity, start: g.start, head: g.head, elev: g.elev };
    const got = fly(shot, g.ticks, () => g.wind);
    assert.deepEqual([got.vel, got.prev], [g.end_velocity, g.last_position], JSON.stringify(g));
  }
});

test('integer helpers follow C', () => {
  assert.deepEqual([cdiv(-7, 2), s16(0x8000), s16(-0x8001)], [-3, -0x8000, 0x7fff]);
});

test('free fall without drag gains gravity per tick', () => {
  let s = { pos: [0, 0, 0] as const, vel: [0, 0, 0] as const } as ReturnType<typeof step>;
  for (let i = 0; i < 3; i++) s = step(s.pos, s.vel, { num: 0, den: 1 }, [0, 0], -10);
  assert.deepEqual(s, { pos: [0, -60, 0], vel: [0, -30, 0] });
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('golden tables match the local EXE', { skip: !existsSync(exe) && 'no game media' }, () => {
  const t = readShotTables(readFileSync(exe));
  for (const g of golden) {
    assert.deepEqual([t.speed(g.type), t.drag(g.type)], [g.speed, { num: g.drag_num, den: g.drag_den }]);
  }
});
