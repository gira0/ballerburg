import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  aimError, aimShot, direction, drawError, impactCorrection, newTrack, rangeEntry, rememberShot, stepHeading,
} from '../src/cpuAim.js';
import { Lcg } from '../src/computerOpponent.js';
import { UNMODELLED_TYPES, readShotTables, type Vec3, type Wind } from '../src/shotPhysics.js';

// Results of the original functions, run in an emulator on made-up inputs (tools_src/cpu_aim_vectors.py).
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
interface AimVector {
  kind: 'first' | 'next' | 'retarget';
  type: number; gravity: number; level: number; night: number; fog: number; mode: number; seed: number;
  from: Vec3; target: Vec3; last?: Vec3; ground: [number, number]; wind: Wind; lastWind: Wind;
  corr: [number, number]; power: number; step: number;
  want: [power: number, step: number, turn: number, range: number];
}
interface CorrectionVector { from: Vec3; target: Vec3; ground: [number, number]; left: 0 | 1; prev: Vec3; hit: Vec3; want: [number, number] }
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/cpu_aim.json`, 'utf8')) as {
  types: number[]; ranges: Record<string, [number[], number[]]>; direction: [number, number, number][];
  aim: AimVector[]; correction: CorrectionVector[];
};
const flat = (p: Vec3): [number, number] => [p[0], p[2]];

test('direction equals the original on 400 vectors', () => {
  for (const [dx, dz, want] of golden.direction) assert.equal(direction(dx, dz), want, `${dx}, ${dz}`);
});

for (const kind of ['first', 'next', 'retarget'] as const) {
  test(`power, heading and correction equal the original: ${kind}`, () => {
    const vectors = golden.aim.filter((v) => v.kind === kind);
    assert.equal(vectors.length, 150);
    for (const v of vectors) {
      const track = newTrack();
      rememberShot(track, { power: v.power, step: v.step }, flat(v.last ?? v.target), v.lastWind);
      [track.turn, track.range] = v.corr;
      const [powers, drifts] = golden.ranges[v.gravity]!;
      const rng = new Lcg(v.seed);
      const i = v.type - 0x22;
      const got = aimShot(track, {
        from: flat(v.from), target: flat(v.target), rise: v.ground[1] - v.ground[0],
        range: { power: powers[i]!, drift: drifts[i]! },
        error: drawError(aimError(v.level, v.night + (v.fog > 0 ? 1 : 0)), () => rng.next()),
        wind: v.wind, mode: v.mode, sameCastle: kind !== 'first',
      });
      assert.deepEqual([got.power, got.step, track.turn, track.range], v.want, JSON.stringify(v));
    }
  });
}

test('the correction after an impact equals the original on 300 impacts', () => {
  assert.equal(golden.correction.length, 300);
  for (const v of golden.correction) {
    const got = impactCorrection(flat(v.from), flat(v.target), v.ground[1], { point: v.left ? v.prev : v.hit, left: v.left === 1 });
    assert.deepEqual([got.turn, got.range], v.want, JSON.stringify(v));
  }
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('the range tables equal the original for every gravity', { skip: !existsSync(exe) && 'no game media' }, () => {
  const tables = readShotTables(new Uint8Array(readFileSync(exe)));
  let checked = 0;
  for (const [gravity, [powers, drifts]] of Object.entries(golden.ranges)) {
    golden.types.forEach((type, i) => {
      if (UNMODELLED_TYPES.has(type)) return;
      assert.deepEqual(rangeEntry(tables, type, Number(gravity)), { power: powers[i], drift: drifts[i] }, `type ${type}, gravity ${gravity}`);
      checked++;
    });
  }
  assert.equal(checked, 8 * 16);
});

test('the error shrinks with the level and grows at night and in fog', () => {
  assert.deepEqual([1, 5, 9, 10].map((l) => aimError(l)), [36, 9, 0, 0]);
  assert.deepEqual([aimError(10, 1), aimError(10, 2), aimError(1, 2)], [1, 4, 64]);
  assert.deepEqual(drawError(0, () => assert.fail('no draw without an error')), { along: 100, across: 100, turn: 0 });
});

test('a heading step is half a degree, clockwise from the side of the castle', () => {
  assert.equal(stepHeading(0), 0);
  assert.equal(stepHeading(0, 1), 1024);
  assert.equal(stepHeading(180), 4096 - 1023);
});
