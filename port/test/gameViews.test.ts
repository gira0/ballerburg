import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { HUMAN, castleOf, newGame, type Game } from '../src/play.js';
import { OrbitCamera } from '../src/render/camera.js';
import { castleView, placingView, zeppelinView, type Pose } from '../src/render/gameCamera.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { GameViews } from '../src/ui/gameViews.js';

const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const RIVAL = 1;
const nothing = { placing: false, aim: undefined, part: 1 };

function scene(): { game: Game; camera: OrbitCamera; views: GameViews; slot: number } {
  const game = newGame({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) }, shots);
  const { castles } = game.match.sim;
  const camera = new OrbitCamera(() => 0);
  const views = new GameViews(camera, () => 1000, castles, HUMAN, [220, 160]);
  views.still = true;
  views.castle(HUMAN);
  return { game, camera, views, slot: castles[HUMAN]!.weapons.findIndex(Boolean) };
}
const near = (a: Pose | undefined, b: Pose | undefined): void => {
  assert.ok(a && b);
  [...a.at, a.pitch, a.yaw].forEach((v, k) => assert.ok(Math.abs(v - [...b.at, b.pitch, b.yaw][k]!) < 1e-9, `${k}: ${v} is not ${[...b.at, b.pitch, b.yaw][k]}`));
};

test('the castle view turns and zooms within the limits of the game, and keeps its place', () => {
  const { camera, views, slot } = scene();
  const first = camera.pose!;
  views.drag(100, 0, 768);
  views.update(0);
  const turned = camera.pose!;
  assert.ok(Math.abs(turned.yaw - first.yaw - 0.4) < 1e-9);
  views.weapon(slot);
  views.castle(HUMAN);
  near(camera.pose, turned);
  const steps = [...Array(60).keys()];
  const height = (): number => { views.update(0); return -camera.pose!.at[1]; };
  for (const _ of steps) views.zoom(1.1);
  const far = height();
  for (const _ of steps) views.zoom(0.9);
  assert.ok(far / height() > 3 && views.name === 'castle');
  views.castle(RIVAL);
  assert.notDeepEqual(camera.pose!.at, turned.at);
});

test('moving over the map leaves the view where it is and goes on from there', () => {
  const { camera, views } = scene();
  const { at } = camera.pose!;
  views.free();
  camera.eye().forEach((v, k) => assert.ok(Math.abs(v - at[k]!) < 3, `${k}: ${v} from ${at[k]}`));
  views.pan(0.5, 0);
  views.update(1);
  assert.equal(views.name, 'free');
  views.castle(HUMAN);
  camera.lookAt(100, 100, 300); // as the map does
  views.update(1);
  assert.equal(views.name, 'free');
  assert.deepEqual([camera.x, camera.z, camera.distance], [100, 100, 300]);
});

test('placing looks down on the castle and goes back, unless the player moved on', () => {
  const { game, camera, views } = scene();
  const before = camera.pose;
  views.update(0, { ...nothing, placing: true });
  near(camera.pose, placingView(castleOf(game, HUMAN)));
  views.update(0, nothing);
  near(camera.pose, before);
  views.update(0, { ...nothing, placing: true });
  views.pan(0.1, 0);
  views.update(0, nothing);
  assert.equal(views.name, 'free');
});

test('the weapon view follows the aim, looks around while held, and ends with the weapon', () => {
  const { game, camera, views, slot } = scene();
  views.weapon(slot);
  views.update(0, { ...nothing, aim: { slot, heading: 0x400, elevation: 20 } });
  const { pose } = camera;
  assert.ok(Math.abs(pose!.yaw - 1.5 * Math.PI) < 1e-9);
  views.drag(50, 0, 768);
  views.update(0);
  assert.ok(Math.abs(camera.pose!.yaw - pose!.yaw + 0.15) < 1e-9);
  views.letGo();
  views.update(0);
  near(camera.pose, pose);
  views.update(0, { ...nothing, aim: { slot: slot + 1, heading: 0, elevation: 20 } });
  assert.notEqual(camera.pose!.yaw, 0, 'the aim of another weapon');
  castleOf(game, HUMAN).weapons[slot] = undefined;
  views.update(0);
  assert.equal(views.name, 'castle');
});

test('the impact view lasts until the button is up', () => {
  const { camera, views, slot } = scene();
  views.weapon(slot);
  const before = camera.pose;
  views.impact(slot, [5120, 0, 5120]);
  assert.equal(camera.pose!.pitch, 0.35);
  views.back();
  near(camera.pose, before);
  views.back(); // nothing to go back from
  near(camera.pose, before);
});

test('behind a zeppelin there is a near and a wide view', () => {
  const { game, camera, views, slot } = scene();
  const w = castleOf(game, HUMAN).weapons[slot]!;
  w.flight = { pos: [512, -51200, 0], prev: [0, -51200, 0], heading: 0x400, wantHeading: 0x400, turn: 0, goal: [0, 0], home: [0, 0],
    loaded: false, moving: true, busy: false, returning: false, damage: 0 };
  views.weapon(slot);
  views.update(0, { ...nothing, part: 0.5 });
  near(camera.pose, zeppelinView([5, -1000, 0], 0x400, false));
  views.zoom(1.1);
  views.update(0);
  near(camera.pose, zeppelinView([5, -1000, 0], 0x400, true));
});

test('from view to view the camera glides for a second', () => {
  const { game, camera, views } = scene();
  const from = camera.pose!, to = castleView(castleOf(game, HUMAN), { pitch: 0.5, yaw: from.yaw, distance: 150 });
  views.update(0, { ...nothing, placing: true });
  views.still = false;
  const high = camera.pose!.at[1];
  views.castle(HUMAN);
  assert.equal(camera.pose!.at[1], high);
  views.update(0.1);
  assert.ok(camera.pose!.at[1] > high && camera.pose!.at[1] < to.at[1]);
  views.update(0.95);
  near(camera.pose, to);
});
