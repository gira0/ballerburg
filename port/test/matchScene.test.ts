// The 3D match without a browser (P8.4fa, P8.3pd). Synthetic terrain, shots and models only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castleGridToWorld } from '../src/castles.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { fullDurability } from '../src/damage.js';
import {
  CPU, HUMAN, castleOf, cellsOf, fireWeapon, isOver, newGame, palaceOf, status, tickGame, weaponsOf, type Game,
} from '../src/play.js';
import { FOOTPRINT } from '../src/removal.js';
import { OrbitCamera } from '../src/render/camera.js';
import type { MeshPart } from '../src/render/models.js';
import { CastlePainter, MATCH_TYPES, Marks, builtShare, damageMarks, modelHeights, pick, pointerRay } from '../src/render/matchScene.js';
import { MatchEffects } from '../src/render/matchEffects.js';
import { castleScene, type PlacedModel } from '../src/render/castleModels.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { WEAPON_STATE, barrel, weaponCentre } from '../src/sim/state.js';
import { RELOAD } from '../src/sim/tables.js';
import { MatchControls, buyMenu, worldToGrid } from '../src/ui/matchControls.js';

const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = () => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const tables = { sizes: FOOTPRINT, wallHeights: new Array<number>(15).fill(512),
  damageStages: new Array<number>(48).fill(3), riseHeights: new Array<number>(48).fill(20), reloads: new Array<number>(64).fill(100) };
const BARN = 18, CATAPULT = 0x22, TOWER = 12, CANNON = 0x2e, TREBUCHET = 0x26;

/** One post, 10 units high, for every model. */
const post: MeshPart = { texture: null, shiny: false, normals: new Float32Array(9), uvs: new Float32Array(6),
  positions: Float32Array.of(0, 0, 0, 0, -10, 0, 1, 0, 0) };
const items = MATCH_TYPES.map((type) => ({ type, x: 0, y: 0, turn: 0 }));
const models = new Map(castleScene({ player: 0, start: { col: 0, row: 0, type: 0 }, items }, 0, tables).models
  .map((m): [string, MeshPart[]] => [m.model, [post]]));
const painterOf = (g: Game): CastlePainter => new CastlePainter(g.match.sim, models, tables, () => 0);
const gridPoint = (g: Game, side: number, b: number, c: number) => ({ at: castleGridToWorld(castleOf(g, side).start, b, c) });
/** What the pointer gives for the middle of a standing cell. */
function cellPoint(g: Game, side: number, type: number) {
  const { cells } = castleOf(g, side);
  const cell = cells.findIndex((c) => c?.type === type), { b, c } = cells[cell]!, half = FOOTPRINT[type]! / 2;
  return { ...gridPoint(g, side, b + half, c + half), side, cell };
}

test('the picture follows the match: buildings, building sites, weapons and what falls', () => {
  const g = newGame(flat(), shots);
  castleOf(g, CPU).rules = { ...castleOf(g, CPU).rules, buildings: 0 }; // only the player builds here
  const painter = painterOf(g);
  const count = () => painter.shown.filter((k) => k.startsWith('c0')).length;
  assert.ok(painter.update()!.placed.length > 10);
  assert.equal(painter.update(), null, 'nothing changed');
  const before = count();
  const controls = new MatchControls(g);
  controls.startPlacing(BARN);
  controls.tap(gridPoint(g, HUMAN, 9, 5), 0);
  assert.deepEqual(controls.confirm(true), { ok: true }); // with Shift
  tickGame(g, 3);
  const barn = cellsOf(g, HUMAN).at(-1)!;
  assert.deepEqual([barn.type, barn.b, barn.c], [BARN, 8, 4]);
  assert.ok(builtShare(barn) < 0.2);
  const farms = () => painter.update()!.placed.filter((p) => p.layer === 'solid' && /bauernhaus_/.test(p.model));
  const low = (p: PlacedModel): boolean => p.at[7]! > 10; // y grows downwards
  const site = farms();
  assert.equal(count(), before + 1);
  assert.equal(site.filter(low).length, 1, 'one building site still in the ground among the farms');
  tickGame(g, 9 * 16);
  assert.equal(builtShare(barn), 1);
  const whole = farms();
  assert.ok(whole.length === site.length && !whole.some(low) && whole.every((p) => p.model.includes('bauernhaus_z0')));
  barn.durability = 1;
  assert.equal(farms().filter((p) => !p.model.includes('bauernhaus_z0')).length, 1, 'a hit building looks damaged');
});

test('a weapon shows its shot until it is loaded again', () => {
  const g = newGame(flat(), shots);
  const painter = painterOf(g);
  const flashes = () => painter.update()?.placed.filter((p) => p.layer === 'flash').length ?? 0;
  assert.equal(flashes(), 0);
  const w = castleOf(g, HUMAN).weapons.find((x) => x?.type === 0x2f)!;
  w.state = WEAPON_STATE.reloading;
  w.countdown = RELOAD[0x2f - 0x22]! * 16;
  assert.ok(flashes() > 0);
  tickGame(g, 40);
  assert.equal(flashes(), 0);
});

test('a drawn weapon points where its shot goes', () => {
  const g = newGame(flat(), shots);
  const castle = castleOf(g, HUMAN);
  const w = castle.weapons.find((x) => x?.type === TREBUCHET)!;
  w.heading = 123;
  const body = painterOf(g).update()!.placed.find((p) => p.model.includes('trebuchet_gestell'))!;
  // The model looks along its own z axis: the third column.
  const angle = (barrel(castle, w).heading * Math.PI) / 2048;
  assert.ok(Math.abs(body.at[2]! - Math.sin(angle)) < 1e-6 && Math.abs(body.at[10]! - Math.cos(angle)) < 1e-6);
  const [x, z] = weaponCentre(castle, w);
  assert.ok(Math.abs(body.at[3]! - x / 51.2) < 1e-6 && Math.abs(body.at[11]! - z / 51.2) < 1e-6);
});

test('the pointer finds the ground, a building by its height, and nothing in the sky', () => {
  const g = newGame(flat(), shots);
  const { sim } = g.match;
  const heights = modelHeights(models, tables);
  assert.equal(heights.get(BARN), 10);
  const camera = new OrbitCamera(() => 0);
  const palace = palaceOf(g, HUMAN)!;
  const x = (palace.x + palace.size / 2) / 51.2, z = (palace.z + palace.size / 2) / 51.2;
  camera.lookAt(x, z, 200);
  camera.pitch = 0.5;
  const middle = pick(sim, heights, pointerRay(camera, 1, 0, 0))!;
  assert.equal(castleOf(g, HUMAN).cells[middle.cell!], palace);
  camera.lookAt(x, z + 300, 200);
  const ground = pick(sim, heights, pointerRay(camera, 1, 0, 0))!;
  assert.equal(ground.cell, undefined);
  assert.ok(Math.hypot(ground.at[0] / 51.2 - x, ground.at[1] / 51.2 - z - 300) < 2);
  camera.pitch = 0.05;
  assert.equal(pick(sim, heights, pointerRay(camera, 1, 0, 1)), undefined);
});

test('grid points and world points match for every castle type', () => {
  for (const type of [0, 1, 2, 3]) {
    const start = { col: -3, row: 5, type };
    const castle = { ...castleOf(newGame(flat(), shots), HUMAN), start };
    const [b, c] = worldToGrid(castle, ...castleGridToWorld(start, 7.5, 3.25));
    assert.deepEqual([b, c], [7.5, 3.25]);
  }
});

test('a purchase goes where the player puts it, or says why not', () => {
  const g = newGame(flat(), shots);
  const controls = new MatchControls(g);
  assert.equal(controls.confirm().ok, false);
  controls.startPlacing(CATAPULT);
  assert.equal(controls.confirm().reason, 'Choose a place in your castle first.');
  controls.tap(cellPoint(g, HUMAN, 29), 0);
  assert.equal(controls.confirm().reason, 'No free place in the castle.');
  controls.point(gridPoint(g, HUMAN, -4, 2).at);
  assert.equal(controls.placing!.at, undefined, 'outside the castle');
  controls.turnPlacing();
  controls.point(gridPoint(g, HUMAN, 0.2, 0.2).at);
  assert.deepEqual(controls.placing, { type: CATAPULT, turn: 1, at: [0, 0] });
  assert.ok(controls.marks().some((m) => m.size === 3 && m.colour[1] === 1));
  assert.equal(controls.confirm().ok, true);
  controls.stopPlacing();
  tickGame(g, 2);
  assert.ok(castleOf(g, HUMAN).weapons.some((w) => w?.type === CATAPULT && w.b === 0 && w.c === 0));
  // A small weapon needs a wall or tower without a weapon.
  controls.startPlacing(CANNON);
  const free = controls.marks();
  assert.deepEqual(free.map((m) => [m.b, m.c]).sort(), [[17, 12], [17, 7]]);
  assert.equal(new Set(buyMenu().map((b) => b.name)).size, buyMenu().length, 'no name twice');
});

test('a chosen building can be repaired and torn down, a chosen weapon only itself', () => {
  const g = newGame(flat(), shots);
  const controls = new MatchControls(g);
  assert.deepEqual(controls.tap(cellPoint(g, HUMAN, BARN), 0), { kind: 'building' });
  const barn = cellsOf(g, HUMAN).find((c) => c.type === BARN)!;
  assert.equal(controls.selection()!.repair, undefined, 'nothing to repair');
  assert.equal(damageMarks(g.match.sim, HUMAN).length, 0);
  barn.durability -= 4;
  assert.equal(damageMarks(g.match.sim, HUMAN).length, 1);
  assert.ok(controls.selection()!.repair! > 0);
  assert.equal(controls.repair().ok, true);
  assert.equal(controls.selection()!.repair, undefined, 'already under repair');
  tickGame(g, 5 * 16);
  assert.equal(barn.durability, fullDurability(BARN));
  assert.equal(controls.tearDown().ok, true);
  tickGame(g, 2);
  assert.ok(!cellsOf(g, HUMAN).includes(barn));
  assert.equal(controls.selection(), undefined);

  const tap = controls.tap(cellPoint(g, HUMAN, TOWER), 0);
  assert.equal(tap.kind, 'weapon');
  assert.equal(controls.selection()!.name, 'Doppelkanone');
  assert.equal(controls.tearDown().ok, true);
  tickGame(g, 2);
  assert.equal(castleOf(g, HUMAN).weapons[(tap as { slot: number }).slot], undefined);
  assert.equal(controls.selection()!.name, 'Turm', 'the tower stays');
});

test('a whole match by pointer: choose a weapon, choose the palace, fire, until a castle falls', () => {
  const g = newGame(flat(), shots);
  const controls = new MatchControls(g), painter = painterOf(g);
  const effects = new MatchEffects(g.match.sim, { level: 0, recorded: Array.from({ length: 11 }, () => [Float32Array.of(0, 1, 0, 1, 1, 255, 0)]),
    sizes: new Array<number>(64).fill(1), boltHeights: new Array<number>(48).fill(14), damageStages: tables.damageStages, weaponModels: (side, w) => painter.weaponModels(side, w), sinceShot: (side, w) => painter.sinceShot(side, w) });
  let flying = 0, impacts = 0, shown = 0, smoke = 0;
  g.onEvent = (e) => {
    effects.event(e);
    if (e.kind === 'landed') impacts++;
  };
  while (!isOver(g) && status(g).tick < 100_000) {
    for (const { slot, refusal } of weaponsOf(g)) {
      if (refusal !== undefined) continue;
      const tap = controls.tap(cellPoint(g, CPU, 29), slot);
      assert.equal(tap.kind, 'target');
      if (tap.kind === 'target') assert.equal(fireWeapon(g, slot, tap.aim).ok, true);
    }
    tickGame(g);
    effects.tick();
    flying = Math.max(flying, effects.balls);
    shown = Math.max(shown, effects.impacts);
    smoke = Math.max(smoke, effects.smoke);
    assert.equal(effects.ballModels(0.5).length, effects.balls);
    if (status(g).tick % 64 > 0) continue;
    painter.update();
    const standing = [HUMAN, CPU].map((s) => cellsOf(g, s).filter((c) => c.type < 0x1f).length);
    assert.deepEqual([0, 1].map((s) => painter.shown.filter((k) => k.startsWith(`c${s}`)).length), standing);
  }
  assert.equal(status(g).result, 'Your castle is standing: you win.');
  assert.ok(flying > 0 && impacts > 0 && shown > 0 && smoke > 0 && effects.craters.list.length > 0);
  assert.deepEqual(controls.tap(cellPoint(g, HUMAN, 29), 0), { kind: 'none' }, 'no orders after the end');
  const out = new Marks(new OrbitCamera(() => 0), g.match.sim);
  out.square({ side: HUMAN, b: 3, c: 4, size: 2, colour: [1, 0, 0, 1] });
  assert.equal(out.corners.length, 6 * 7, 'a square is two triangles of seven numbers a corner');
  assert.ok(out.corners.every(Number.isFinite));
});
