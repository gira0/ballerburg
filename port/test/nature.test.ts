// Time of day, wind, burnt trees, ruins and camera shake of a match in 3D (P8.4fm, P8.4ea). Synthetic data only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ShotShocks } from '../src/cameraShake.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { DAY_TICKS, DAY_TIME, DayClock } from '../src/dayTime.js';
import { CPU, HUMAN, castleOf, cellsOf, newGame, tickGame, type Game } from '../src/play.js';
import { FOOTPRINT, removeCell } from '../src/removal.js';
import { OrbitCamera } from '../src/render/camera.js';
import { HourColours } from '../src/render/hourColours.js';
import { MatchEffects } from '../src/render/matchEffects.js';
import { MatchNature } from '../src/render/matchNature.js';
import { CastlePainter } from '../src/render/matchScene.js';
import { MatchShake } from '../src/render/matchShake.js';
import { STILL } from '../src/render/motion.js';
import type { Tree } from '../src/render/scenery.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { SPELL, type ActiveSpell } from '../src/spells.js';
import { shieldCentre, type SpellRecord } from '../src/sim/magic.js';
import { STATE } from '../src/sim/queue.js';
import { cellCentre, enqueue } from '../src/sim/state.js';

const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = () => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const tables = { sizes: FOOTPRINT, wallHeights: new Array<number>(15).fill(512), damageStages: new Array<number>(48).fill(3),
  riseHeights: new Array<number>(48).fill(20), reloads: new Array<number>(64).fill(100) };
const strengths: ShotShocks = { flight: () => 6, impact: (_, left) => (left ? 0 : 40) };
const FARM = 18, PALACE = 29, POWDER_MILL = 0x15;
const painterOf = (g: Game) => new CastlePainter(g.match.sim, new Map(), tables, () => 0);
/** Gives the match level records that differ in the time of day only. */
function withDays(g: Game, ...kinds: number[]): Game {
  const records = kinds.map((dayTime) => ({ dayTime }));
  return { ...g, match: { ...g.match, sim: { ...g.match.sim, inputs: { ...g.match.sim.inputs, rules: { goals: { chapter: 1, level: 1, records } } as never } } } };
}

test('the day runs from dawn over noon to midnight in 8192 ticks', () => {
  const day = new DayClock(DAY_TIME.passes);
  const at: Record<number, number> = {};
  for (let t = 0; t <= DAY_TICKS; t++, day.tick(DAY_TIME.passes)) at[t] = day.hour(DAY_TIME.passes);
  assert.deepEqual([at[0], at[16], at[0x800], at[0x1800], at[DAY_TICKS]], [0, 0.5, 0x40, 0xc0, 0]);
  assert.equal(new DayClock(DAY_TIME.passes, 100).hour(DAY_TIME.passes), 100 / 32);
  assert.equal(new DayClock(DAY_TIME.fast, 0x100).hour(DAY_TIME.fast), 0x40);
});

test('dawn, noon and night stand still, and a new stage keeps the clock', () => {
  for (const [kind, hour] of [[DAY_TIME.dawn, 0xf0], [DAY_TIME.noon, 0x40], [DAY_TIME.night, 0xc0]] as const) {
    const day = new DayClock(kind, 500);
    day.tick(kind);
    assert.equal(day.hour(kind), hour);
  }
  const day = new DayClock(DAY_TIME.passes, 0x1500);
  day.tick(DAY_TIME.dawn);
  assert.deepEqual([day.clock, day.hour(DAY_TIME.dawn)], [0x1500, 0xf0]);
});

test('colours between two hours are mixed, and read once per hour', () => {
  const colours = new HourColours();
  let reads = 0;
  const read = (hour: number) => (reads++, Uint8Array.of(hour === 0 ? 100 : 10 * (hour & 7)));
  assert.deepEqual([1, 1.5, 1.75, 255.5].map((h) => colours.at(h, read)[0]), [10, 15, 17, 85]);
  assert.equal(reads, 4);
});

test('the hour follows the level record; without one it is noon', () => {
  const g = newGame(flat(), shots);
  assert.equal(new MatchNature(g.match.sim, []).hour, 0x40);
  const { sim } = withDays(g, DAY_TIME.passes, DAY_TIME.night).match;
  const nature = new MatchNature(sim, []);
  for (let i = 0; i < 64; i++) nature.tick();
  assert.equal(nature.hour, 2);
  sim.stage = 1;
  assert.equal(nature.hour, 0xc0);
});

test('flags and sails follow the wind of the match, also while a storm blows', () => {
  const g = newGame(flat(), shots);
  const { sim } = g.match, nature = new MatchNature(sim, []);
  sim.magic.weather.wind = [0, 100];
  sim.magic.weather.sky = 7;
  nature.step(0.1);
  assert.equal(nature.motion.wind, -Math.PI / 2);
  assert.ok(Math.abs(nature.motion.sails + 0.1 * (0.8 * 7 + 0.5)) < 1e-9);
  assert.ok(nature.motion.clouds[0] > 0);
  nature.step(1000);
  assert.ok(nature.motion.clouds[0] < 0.01, 'a hidden page does not make the clouds jump');
  const painter = painterOf(g);
  const isFlag = (p: { model: string }) => /flagge_/.test(p.model);
  assert.ok(!painter.update()!.placed.some(isFlag));
  const [still, blown] = [STILL, nature.motion].map((m) => painter.swaying(m).filter(isFlag));
  assert.equal(still!.length, 2, 'one per palace');
  assert.notDeepEqual(blown![0]!.at.slice(0, 3), still![0]!.at.slice(0, 3));
});

test('a hit burns the trees where it leaves a crater, and none under a shield or in water', () => {
  const g = newGame(flat(), shots);
  const { sim } = g.match;
  const tree = (x: number): Tree => ({ x, y: 0, z: 0, halfWidth: 1, halfHeight: 1, picture: 0, corner: 0 });
  const nature = new MatchNature(sim, [tree(0), tree(8), tree(100)]);
  const effects = new MatchEffects(sim, { level: 0, recorded: [], damageStages: [], weaponModels: () => [], sinceShot: () => undefined,
    scorch: (...hit) => nature.scorch(...hit) });
  const land = (type: number, end: 'ground' | 'shield', flagged = false) =>
    effects.event({ kind: 'landed', side: 0, type, shot: 1, trail: [], ticks: 1, end, flagged, at: [0, 0, 0], blast: [] });
  const pictures = () => nature.trees.map((t) => t.picture);
  land(0x22, 'shield');
  land(0x22, 'ground', true);
  assert.deepEqual(pictures(), [0, 0, 0]);
  land(0x22, 'ground'); // 450 world units are 8.8 render units
  assert.deepEqual(pictures(), [3, 3, 0]);
  land(0x23, 'ground'); // fire
  assert.deepEqual(pictures(), [6, 6, 0]);
});

test('a fallen building leaves its ruin in the picture until something new stands there', () => {
  const g = newGame(flat(), shots);
  const { sim } = g.match, painter = painterOf(g);
  const ruins = () => painter.update()?.placed.filter((p) => /ruine/i.test(p.model) && p.layer === 'solid').length ?? 0;
  assert.equal(ruins(), 0);
  const shown = painter.shown.length;
  const { cells } = castleOf(g, HUMAN);
  removeCell(sim, HUMAN, cells.findIndex((c) => c?.type === FARM), true);
  assert.equal(ruins(), 1);
  assert.deepEqual([painter.ruins, painter.shown.length], [1, shown - 1]);
  removeCell(sim, HUMAN, cells.findIndex((c) => c?.type === PALACE), true);
  painter.update();
  assert.equal(painter.swaying(STILL).filter((p) => /flagge_/.test(p.model)).length, 1, 'no flag over the ruin of a palace');
});

test('shots in the air, launches, impacts and explosions shake the ground', () => {
  const g = newGame(flat(), shots);
  castleOf(g, CPU).rules = { ...castleOf(g, CPU).rules, weapons: 0 };
  const { sim } = g.match, shake = new MatchShake(sim, strengths);
  const slot = castleOf(g, HUMAN).weapons.findIndex((w) => w);
  shake.event({ kind: 'launch', side: HUMAN, type: 0x2f, slot, shot: 1 });
  shake.event({ kind: 'landed', side: 0, type: 0x2f, shot: 1, trail: [], ticks: 1, end: 'ground', flagged: false, at: [20000, 0, 20000], blast: [] });
  shake.event({ kind: 'landed', side: 0, type: 0x2f, shot: 1, trail: [], ticks: 1, end: 'left', flagged: false, at: [-20000, 0, 20000], blast: [] });
  shake.event({ kind: 'removal', by: 0, what: { kind: 'effect', owner: CPU, cell: 0, type: POWDER_MILL, b: 4, c: 4 } });
  shake.tick();
  assert.equal(shake.map.at(20000, 20000), 40, 'at full strength in its own tick');
  assert.equal(shake.map.at(-20000, 20000), 0);
  const strongest = [...shake.map.snapshot().now].sort((a, b) => b - a);
  assert.deepEqual(strongest.slice(0, 4), [212, 40, 6, 0]);
});

test('a ball shakes the ground on every tick of its flight, the last one included', () => {
  const g = newGame(flat(), shots);
  const { sim } = g.match, shake = new MatchShake(sim, strengths);
  const added: number[] = [];
  shake.map.add = (_x, _z, strength) => { added.push(strength); };
  const ball = { type: 0x2f, pos: [100, -500, 100], vel: [0, 0, 0], drag: { num: 0, den: 1 } };
  const start = sim.clock + 1;
  enqueue(sim, { state: STATE.ball, owner: 0, key: 0, index: 0xff, type: 0x2f, start, end: start + 1, ball, shot: 1, under: 0, trail: [] } as never);
  const heard = g.onEvent;
  let landed = 0;
  g.onEvent = (e) => { heard?.(e); if (e.kind === 'landed') landed = e.ticks; };
  for (let i = 0; i < 80; i++) {
    tickGame(g);
    shake.tick();
  }
  assert.ok(landed > 0);
  assert.deepEqual(added, new Array(landed).fill(6));
});

test('an Erdbeben shakes all castles, its target the most', () => {
  const g = newGame(flat(), shots);
  const { sim } = g.match, shake = new MatchShake(sim, strengths);
  const at = () => sim.castles.map((c) => { const [x, , z] = shieldCentre(c); return shake.map.at(x, z); });
  const start = sim.clock + 1;
  const spell = { id: SPELL.EARTHQUAKE, caster: HUMAN, target: CPU, start, end: start + 2, word: 0, bytes: new Uint8Array(24) } as ActiveSpell;
  enqueue(sim, { state: STATE.spell, owner: HUMAN, key: 0, index: 0xff, type: spell.id, start, end: spell.end, spell } as SpellRecord);
  tickGame(g); shake.tick();
  tickGame(g); shake.tick();
  assert.deepEqual(at(), [0, 0], 'not on its first tick');
  tickGame(g); shake.tick();
  assert.deepEqual(at(), [48, 96]);
});

test('the camera shakes over a moving cell only, turns nowhere, and comes back', () => {
  const g = newGame(flat(), shots);
  const shake = new MatchShake(g.match.sim, strengths);
  const camera = new OrbitCamera(() => 0);
  camera.lookAt(0, 0, 200);
  const rest = camera.eye(), matrix = [...camera.matrix(1)], axes = camera.axes();
  assert.deepEqual(shake.shift(rest), [0, 0, 0]);
  shake.map.add(rest[0] * 51.2, rest[2] * 51.2, 60);
  camera.shift = shake.shift(rest);
  assert.ok(camera.shift.some((v) => v !== 0) && camera.shift.every((v) => Math.abs(v) <= 6.001));
  const moved = camera.eye();
  camera.shift.forEach((v, k) => assert.ok(Math.abs(moved[k]! - rest[k]! - v) < 1e-9));
  camera.axes().right.forEach((v, k) => assert.ok(Math.abs(v - axes.right[k]!) < 1e-9));
  camera.axes().down.forEach((v, k) => assert.ok(Math.abs(v - axes.down[k]!) < 1e-9));
  camera.shift = [0, 0, 0];
  assert.deepEqual([...camera.matrix(1)], matrix);
  assert.deepEqual(shake.shift([1500, 0, 0]), [0, 0, 0]);
  shake.map.add(32000, 0, 60);
  assert.notDeepEqual(shake.shift([1500, 0, 0]), [0, 0, 0], 'outside the field its rim counts');
  assert.deepEqual(shake.shift([-1500, 0, 0]), [0, 0, 0], 'and not the other side');
  assert.ok(cellsOf(g, HUMAN).every((c) => cellCentre(c).every(Number.isFinite)));
});
