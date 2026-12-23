import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { startHeight } from '../src/aim.js';
import { cdiv, fly, newWeaponElevation, readShotTables, s16, step } from '../src/shotPhysics.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

interface Golden {
  type: number; speed: number; power: number; drag_num: number; drag_den: number; gravity: number;
  wind: [number, number]; start: [number, number, number]; head: number; elev: number; ticks: number;
  end_velocity: [number, number, number]; last_position: [number, number, number]; in_match: boolean;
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

test('a new weapon gets step 38 (70 for rockets) held inside its range', () => {
  assert.equal(newWeaponElevation(0x24, 38, 38), 418);
  assert.equal(newWeaponElevation(0x2f, 22, 22), 242);
  assert.equal(newWeaponElevation(0x27, 20, 40), 418);
  assert.equal(newWeaponElevation(0x30, 68, 68), 748);
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('golden tables match the local EXE', { skip: !existsSync(exe) && 'no game media' }, () => {
  const t = readShotTables(readFileSync(exe));
  for (const g of golden) {
    assert.deepEqual([t.speed(g.type), t.drag(g.type)], [g.speed, { num: g.drag_num, den: g.drag_den }]);
  }
});

test('elevation and start height from the local EXE equal the shots measured in matches', { skip: !existsSync(exe) && 'no game media' }, () => {
  const t = readShotTables(readFileSync(exe));
  const inMatch = golden.filter((g) => g.in_match);
  assert.equal(inMatch.length, 16);
  for (const g of inMatch) assert.equal(t.elevation(g.type), g.elev, `type ${g.type}`);
  // heights above the terrain table of map 0, notes/P8.3mb-castle-cell-band.md
  assert.deepEqual([36, 37, 38, 47].map((type) => startHeight(t, type)), [330, 281, 600, 1005]);
});
