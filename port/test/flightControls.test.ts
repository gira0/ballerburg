// The player's zeppelin on the pages (P8.3qd): orders, texts, map and 3D picture. Synthetic terrain, shots and models only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { Helm, aimAtZeppelin, flightAction, flightText, stepCourse } from '../src/flightControls.js';
import { LanPlayer } from '../src/net/lanPlayer.js';
import { LanSim } from '../src/net/lanSim.js';
import { loadMatch, saveMatch } from '../src/net/snapshot.js';
import {
  CPU, HUMAN, buildChoices, buy, castleOf, currentAim, fireWeapon, newGame, palaceOf, preview, steerZeppelin, tickGame, weaponsOf,
  type FiredShot, type Game,
} from '../src/play.js';
import { FOOTPRINT } from '../src/removal.js';
import { OrbitCamera } from '../src/render/camera.js';
import { castleScene } from '../src/render/castleModels.js';
import { CastlePainter, MATCH_TYPES, modelHeights, pick, pointerRay } from '../src/render/matchScene.js';
import type { MeshPart } from '../src/render/models.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { hashSim } from '../src/sim/hash.js';
import { cellCentre, type SimEvent } from '../src/sim/state.js';
import { TYPE_ZEPPELIN, type Flight } from '../src/sim/zeppelin.js';
import { MatchControls, buyMenu } from '../src/ui/matchControls.js';
import { testData } from './lanData.js';
import { World } from './netWorld.js';

const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = () => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const AIM = { heading: 0, elevation: 0, power: 1 };

/** A match in which the player has a zeppelin and the computer cannot act. */
function withZeppelin(): { g: Game; slot: number; flight: Flight } {
  const g = newGame(flat(), shots);
  const cpu = castleOf(g, CPU);
  cpu.weapons.fill(undefined);
  cpu.weaponOrder.length = 0;
  cpu.rules = { ...cpu.rules, buildings: 0, weapons: 0 };
  assert.deepEqual(buy(g, TYPE_ZEPPELIN), { ok: true });
  tickGame(g, 3);
  const { slot } = weaponsOf(g).find((w) => w.type === TYPE_ZEPPELIN)!;
  return { g, slot, flight: castleOf(g, HUMAN).weapons[slot]!.flight! };
}

function load(g: Game, slot: number): void {
  assert.deepEqual(fireWeapon(g, slot, AIM), { ok: true });
  tickGame(g, 3);
}

test('the player buys a zeppelin without a place, loads it, flies it to the enemy palace and bombs it', () => {
  assert.ok(buyMenu().some((b) => b.name === 'Zeppelin' && b.cost === 700));
  assert.ok(buildChoices().some((b) => b.type === TYPE_ZEPPELIN));
  const { g, slot, flight } = withZeppelin();
  const me = castleOf(g, HUMAN);
  const heard: FiredShot[] = [], events: SimEvent[] = [];
  g.onShot = (s) => heard.push(s);
  g.onEvent = (e) => events.push(e);
  assert.equal(preview(g, HUMAN, slot), undefined, 'no bomb, no way of a bomb');
  assert.equal(flightAction(flight), 'Load bomb');
  assert.equal(flightText(me, flight), 'needs a bomb (225 gold)');
  const helm = new Helm();
  assert.equal(steerZeppelin(g, helm.order(me, slot, 'up')!).ok, false, 'it takes no course without a bomb');

  const { gold } = me.wealth;
  load(g, slot);
  assert.equal(me.wealth.gold, gold - 225);
  assert.equal(heard.length, 0, 'loading is no shot');
  assert.deepEqual([flightAction(flight), flightText(me, flight)], ['Drop bomb', 'bomb on board, hovering']);
  const palace = palaceOf(g, CPU)!, goal = cellCentre(palace), before = palace.durability;
  const steer = (): void => {
    assert.equal(steerZeppelin(g, helm.order(me, slot, goal)!).ok, true);
    tickGame(g, 2);
    helm.settle(me);
  };
  steer();
  assert.equal(flightText(me, flight), 'bomb on board, flying');
  const away = (): number => Math.hypot(flight.pos[0] - goal[0], flight.pos[2] - goal[1]);
  for (let i = 0; i < 4000 && away() > 100; i++) steer();
  assert.ok(away() <= 100);
  const { track, end } = preview(g, HUMAN, slot)!;
  assert.equal(end, 'hit');
  assert.ok(Math.hypot(track.at(-1)![0] - goal[0], track.at(-1)![2] - goal[1]) <= 100, 'the bomb falls straight down');
  assert.deepEqual(fireWeapon(g, slot, AIM), { ok: true });
  tickGame(g, 200);
  assert.ok((palaceOf(g, CPU)?.durability ?? 0) < before);
  assert.deepEqual(heard.map((s) => [s.stage, s.weapon]), [['launch', TYPE_ZEPPELIN], ['impact', 0x39]]);
  assert.equal(events.filter((e) => e.kind === 'landed' && e.blast.some((h) => h.target === CPU && h.type === palace.type)).length, 1);
  assert.equal(flightText(me, flight), 'on its way home');
  tickGame(g, 4000);
  assert.equal(flightText(me, flight), 'needs a bomb (225 gold)');
});

test('a zeppelin turns for every press of its turn key, and keeps the way it points without them', () => {
  const { g, slot, flight } = withZeppelin();
  const me = castleOf(g, HUMAN), helm = new Helm();
  load(g, slot);
  const start = flight.heading, page = currentAim(g, slot)!.heading;
  // Presses that come before the next tick count once: the turn starts from the way it points now.
  for (let i = 0; i < 4; i++) assert.equal(steerZeppelin(g, helm.order(me, slot, 'right')!).ok, true);
  assert.equal(flight.moving, false);
  tickGame(g, 8);
  helm.settle(me);
  assert.equal(flight.heading, (start - 64) & 0xfff);
  assert.equal(currentAim(g, slot)!.heading, (page + 64) & 0xfff, 'right is right on the page');
  // Held: a press every few ticks keeps it turning.
  for (let i = 0; i < 8; i++) {
    steerZeppelin(g, helm.order(me, slot, 'right')!);
    tickGame(g, 8);
    helm.settle(me);
  }
  assert.equal(flight.heading, (start - 64 * 9) & 0xfff);
  // Let go: no more presses, so it keeps the way it points.
  tickGame(g, 40);
  helm.settle(me);
  const stopped = flight.heading;
  assert.equal(stopped, (start - 64 * 9) & 0xfff);
  tickGame(g, 40);
  assert.equal(flight.heading, stopped, 'without presses the turn does not go on');
  assert.equal(flight.moving, false, 'turning does not start it');
  steerZeppelin(g, helm.order(me, slot, 'up')!);
  steerZeppelin(g, helm.order(me, slot, 'left')!);
  tickGame(g, 20);
  helm.settle(me);
  assert.deepEqual([flight.moving, flight.heading], [true, (stopped + 64) & 0xfff]);
  steerZeppelin(g, helm.order(me, slot, 'down')!);
  tickGame(g, 2);
  assert.equal(flight.moving, false);
  assert.equal(stepCourse(slot, flight, 'stronger'), undefined);
});

const post: MeshPart = { texture: null, shiny: false, normals: new Float32Array(9), uvs: new Float32Array(6),
  positions: Float32Array.of(0, 0, 0, 0, -10, 0, 1, 0, 0) };
const tables = { sizes: FOOTPRINT, wallHeights: new Array<number>(15).fill(512),
  damageStages: new Array<number>(48).fill(3), riseHeights: new Array<number>(48).fill(20), reloads: new Array<number>(64).fill(100) };
const items = MATCH_TYPES.map((type) => ({ type, x: 0, y: 0, turn: 0 }));
const models = new Map(castleScene({ player: 0, start: { col: 0, row: 0, type: 0 }, items }, 0, tables).models
  .map((m): [string, MeshPart[]] => [m.model, [post]]));

test('the 3D picture shows the zeppelin where it is, nose ahead, and moves it between two ticks', () => {
  const { g, slot, flight } = withZeppelin();
  const painter = new CastlePainter(g.match.sim, models, tables, () => 0);
  const body = (part?: number) => painter.update(part)?.placed.find((p) => p.model.includes('zeppelin_gondel'));
  const place = () => flight.pos.map((v) => v / 51.2);
  const near = (at: ArrayLike<number>, want: readonly number[]): void =>
    [3, 7, 11].forEach((k, i) => assert.ok(Math.abs(at[k]! - want[i]!) < 1e-6, `${at[k]} is not ${want[i]}`));
  near(body()!.at, place());
  assert.ok(painter.shown.some((s) => s.startsWith(`w${HUMAN} ${TYPE_ZEPPELIN} `)));
  assert.equal(painter.update(0.5), null, 'it hovers');
  load(g, slot);
  const helm = new Helm(), me = castleOf(g, HUMAN);
  steerZeppelin(g, helm.order(me, slot, [flight.pos[0] + 5000, flight.pos[2] + 9000])!);
  tickGame(g, 200);
  const before = flight.pos.map((v) => v / 51.2);
  tickGame(g);
  const now = place();
  assert.notDeepEqual(before, now);
  near(body(0)!.at, before);
  near(body(0.5)!.at, now.map((v, i) => (v + before[i]!) / 2));
  const { at } = body(1)!;
  near(at, now);
  // The model looks along its own z axis: the third column. It flies that way.
  const way = [now[0]! - before[0]!, now[2]! - before[2]!], far = Math.hypot(...way);
  assert.ok(Math.hypot(at[2]! - way[0]! / far, at[10]! - way[1]! / far) < 0.03);
});

test('a click chooses a zeppelin in the air, sends it on its way, or aims a ballista ahead of it', () => {
  const { g, slot, flight } = withZeppelin();
  const controls = new MatchControls(g), heights = modelHeights(models, tables);
  const camera = new OrbitCamera(() => 0);
  camera.lookAt(flight.pos[0] / 51.2, flight.pos[2] / 51.2, 260);
  camera.pitch = 0.5;
  // The point of the picture where the middle of the balloon shows.
  const m = camera.matrix(1), p = [flight.pos[0] / 51.2, flight.pos[1] / 51.2 - 4, flight.pos[2] / 51.2];
  const row = (r: number): number => m[r]! * p[0]! + m[4 + r]! * p[1]! + m[8 + r]! * p[2]! + m[12 + r]!;
  const hit = pick(g.match.sim, heights, pointerRay(camera, 1, row(0) / row(3), row(1) / row(3)))!;
  assert.deepEqual([hit.side, hit.zeppelin], [HUMAN, slot]);
  assert.deepEqual(controls.tap(hit, 0), { kind: 'weapon', slot });
  assert.deepEqual(controls.tap({ at: [0, 0] }, slot), { kind: 'course' });

  const me = castleOf(g, HUMAN), ballista = weaponsOf(g).find((w) => w.type !== TYPE_ZEPPELIN)!.slot;
  Object.assign(me.weapons[ballista]!, { type: 0x2c });
  const enemy = castleOf(g, CPU);
  enemy.weapons[3] = { ...me.weapons[slot]!, flight: { ...flight, pos: [flight.pos[0] + 9000, -3000, flight.pos[2]], prev: [flight.pos[0] + 9000, -3000, flight.pos[2]] } };
  const tap = controls.tap({ at: [0, 0], side: CPU, zeppelin: 3 }, ballista);
  assert.equal(tap.kind, 'target');
  const aim = aimAtZeppelin(g.terrain, me, me.weapons[ballista]!, enemy.weapons[3]!.flight!);
  assert.deepEqual(tap, { kind: 'target', aim });
  assert.equal(aim.power, 0x7f);
  assert.ok(Math.abs(aim.heading - 1024) < 200 && aim.elevation > 0, JSON.stringify(aim));
});

test('two players on the LAN fly and bomb with the same hash', () => {
  const w = new World((seed, seats) => new LanSim(testData(), seed, seats));
  for (let i = 0; i < 2; i++) w.add(2);
  const pilots = new Map(w.players.map((p) => [p, new LanPlayer(p.client)]));
  let dropped = 0;
  w.run(() => w.players.every((p) => p.client.ticks >= 3000), (p) => {
    const pilot = pilots.get(p)!, lan = p.client.sim;
    pilot.update();
    if (!lan || p.client.seat !== 0) return;
    const castle = lan.sim.castles[0]!, enemy = lan.sim.castles[1]!;
    const slot = castle.weapons.findIndex((x) => x?.flight);
    if (slot < 0) {
      if (p.client.ticks % 50 === 1) pilot.buy(TYPE_ZEPPELIN);
      return;
    }
    const flight = castle.weapons[slot]!.flight!;
    const palace = enemy.cells.find((c) => c?.type === 0x1d);
    if (!palace) return; // bombed away
    const goal = cellCentre(palace);
    if (!flight.loaded) {
      if (p.client.ticks % 50 === 1) pilot.fire(slot, AIM);
    } else if (Math.hypot(flight.pos[0] - goal[0], flight.pos[2] - goal[1]) < 200) {
      if (!flight.busy && pilot.fire(slot, AIM) === undefined) dropped += 1;
    } else if (p.client.ticks % 20 === 0) assert.equal(pilot.steer(slot, goal), undefined);
  });
  assert.ok(dropped > 0);
  const [a, b] = w.players.map((p) => p.hashes.slice(0, 90));
  assert.deepEqual(a, b);
  for (const p of w.players) assert.equal(p.client.desync, undefined);
});

test('a match saved at any point of a flight goes on as the one that was not', () => {
  const { g, slot, flight } = withZeppelin();
  const me = castleOf(g, HUMAN), helm = new Helm(), palace = cellCentre(palaceOf(g, CPU)!);
  const other = withZeppelin().g;
  const orders = new Map([[2, 'fire'], [6, 'course'], [300, 'fire'], [302, 'none'], [600, 'none']]);
  for (let tick = 0; tick <= 600; tick++) {
    const what = orders.get(tick);
    if (what === 'fire') assert.equal(fireWeapon(g, slot, AIM).ok, true);
    if (what === 'course') assert.equal(steerZeppelin(g, helm.order(me, slot, palace)!).ok, true);
    if (what) {
      loadMatch(other.match, saveMatch(g.match));
      const { flight: copy } = castleOf(other, HUMAN).weapons[slot]!;
      assert.deepEqual(copy, flight);
    }
    tickGame(g);
    tickGame(other);
    if (tick >= 2) assert.equal(hashSim(other.match.sim), hashSim(g.match.sim), `tick ${tick}`);
  }
  assert.equal(flight.loaded, false);
});
