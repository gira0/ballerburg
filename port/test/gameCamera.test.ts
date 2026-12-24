import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { castleGridToWorld } from '../src/castles.js';
import {
  Glide, Orbit, aboveGround, castleView, firstYaw, impactView, lookAround, placingView, towerView, weaponView, zeppelinView, type CastleSpot, type Pose,
} from '../src/render/gameCamera.js';
import { footprint } from '../src/removal.js';

// Results of the original camera code, run in an emulator on made-up castles (tools_src/camera_view_vectors.py).
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Six = [number, number, number, pitch: number, yaw: number, roll: number];
type Castle = [col: number, row: number, ground: number, type: number];
type Three = [number, number, number];
interface Golden {
  castle: [Castle, Three, Six][];
  placing: [Castle, Six][];
  weapon: [Castle, [type: number, b: number, c: number, below: number], [heading: number, elevation: number, now: number], Six][];
  impact: [Castle, Three, Three, Six][];
  zeppelin: [Three, number, number, Six][];
  tower: [Castle, [number, number], [number, number, number, number], Six][];
  glide: { ground: number; steps: [start: boolean, target: number[], seconds: number, want: number[]][] }[];
  drag: [dx: number, dy: number, zoom: number, want: Three][];
  aimDrag: [type: number, dx: number, dy: number, want: [number, number]][];
  keys: [down: number[], seconds: number, want: Three][];
  first: [box: [number, number, number, number], ghost: number, want: Three][];
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/camera_views.json`, 'utf8')) as Golden;

const spot = ([col, row, ground, type]: Castle): CastleSpot => ({ start: { col, row, type }, ground });
const angle = (a: number): number => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
/** The game counts in 32-bit floats: places within a thousandth of a unit, angles within 1/20000. */
function same(pose: Pose | undefined, want: readonly number[], what: string, places = 1e-3): void {
  assert.ok(pose, what);
  pose.at.forEach((v, k) => assert.ok(Math.abs(v - want[k]!) < places, `${what}: axis ${k} is ${v}, not ${want[k]}`));
  for (const [a, b] of [[pose.pitch, want[3]!], [pose.yaw, want[4]!]] as const) {
    const off = Math.abs(angle(a) - angle(b));
    assert.ok(Math.min(off, 2 * Math.PI - off) < 5e-5, `${what}: angle ${a}, not ${b}`);
  }
}
const near = (got: readonly number[], want: readonly number[], what: string): void =>
  got.forEach((v, k) => assert.ok(Math.abs(v - want[k]!) < 1e-3, `${what}: ${got} is not ${want}`));

test('the golden file has every view', () => {
  assert.deepEqual(Object.values(golden).map((v) => v.length), [48, 8, 168, 56, 16, 16, 6, 80, 80, 120, 24]);
});

test('castle view and ghost mode', () => {
  golden.castle.forEach(([c, [pitch, yaw, distance], want], i) => same(castleView(spot(c), { pitch, yaw, distance }), want, `castle ${i}`));
});

test('placing looks straight down', () => {
  golden.placing.forEach(([c, want], i) => same(placingView(spot(c)), want, `placing ${i}`));
});

test('weapon view of all 14 weapons, on the ground and on walls', () => {
  assert.equal(new Set(golden.weapon.map(([, [type]]) => type)).size, 14);
  golden.weapon.forEach(([c, [type, b, cc, below], [step, elevation, now], want], i) => {
    const heading = 1024 * c[3] - ((step * 91) >> 4);
    same(weaponView(spot(c), { type, b, c: cc, below: below < 0 ? undefined : below }, heading, elevation, now), want, `weapon ${i}, type ${type}`);
  });
});

test('impact view', () => {
  golden.impact.forEach(([c, [type, b, cc], hit, want], i) => {
    const n = footprint(type) / 2;
    same(impactView(castleGridToWorld(spot(c).start, b + n, cc + n), hit), want, `impact ${i}`, 0.02);
  });
});

test('zeppelin, near and far', () => {
  golden.zeppelin.forEach(([at, heading, far, want], i) => same(zeppelinView(at, heading, far === 1), want, `zeppelin ${i}`));
});

test('magic tower', () => {
  golden.tower.forEach(([c, [b, cc], [x0, x1, z0, z1], want], i) =>
    same(towerView(spot(c), b, cc, [(x0 + x1) >> 1, (z0 + z1) >> 1]), want, `tower ${i}`));
});

test('glides, also when the goal or the start changes on the way, and the ground', () => {
  for (const [i, { ground, steps }] of golden.glide.entries()) {
    const glide = new Glide();
    for (const [n, [start, [x, y, z, pitch, yaw], seconds, want]] of steps.entries()) {
      if (start) glide.start();
      const pose = glide.follow({ at: [x!, y!, z!], pitch: pitch!, yaw: yaw! }, seconds);
      same(aboveGround(pose, () => ground / 51.2), want, `glide ${i}, step ${n}`, 0.02);
    }
  }
});

test('drag in the castle view', () => {
  const orbit = new Orbit(1, 180);
  golden.drag.forEach(([dx, dy, zoom, want], i) => {
    orbit.drag(dx, dy, zoom === 1);
    near([orbit.pitch, orbit.yaw, orbit.distance], want, `drag ${i}`);
  });
});

test('drag in the weapon view', () => {
  let pose: Pose = { at: [0, 0, 0], pitch: 0, yaw: 1 };
  golden.aimDrag.forEach(([type, dx, dy, [pitch, yaw]], i) => {
    pose = lookAround(type, pose, dx, dy);
    same(pose, [0, 0, 0, pitch, yaw], `look ${i}`);
  });
});

test('camera keys', () => {
  const orbit = new Orbit(1, 180);
  golden.keys.forEach(([[lower, raise, left, right, away, nearer], seconds, want], i) => {
    // The game takes one key after the other, which only shows at the limits.
    orbit.keys(-lower!, 0, 0, seconds);
    orbit.keys(raise!, -left!, 0, seconds);
    orbit.keys(0, right!, away!, seconds);
    orbit.keys(0, 0, -nearer!, seconds);
    near([orbit.pitch, orbit.yaw, orbit.distance], want, `keys ${i}`);
  });
});

test('first look at a castle', () => {
  golden.first.forEach(([[x0, x1, z0, z1], ghost, [pitch, yaw, distance]], i) => {
    const orbit = new Orbit(firstYaw([(x0 + x1) >> 1, (z0 + z1) >> 1], ghost === 1), 220);
    near([orbit.pitch, orbit.yaw, orbit.distance], [pitch, yaw, distance], `first ${i}`);
  });
  // At z = -20000 the own castle is first seen from +x, a ghost's from outside, with the map's middle behind it.
  const looks = (ghost: boolean): number[] => { const y = firstYaw([0, -20000], ghost); return [-Math.sin(y), Math.cos(y)].map((v) => Math.round(v)); };
  assert.deepEqual([looks(false), looks(true)], [[-1, 0], [0, 1]]);
});
