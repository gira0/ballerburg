// The models of a castle against the original's drawing code, run in an emulator (tools_src/castle_model_vectors.py, P8.4n).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { CastleStart } from '../src/castles.js';
import { FULL_DURABILITY } from '../src/damage.js';
import { castleModelNames, castleScene, multiply, type CastleItem, type CastleSurroundings, type Placement } from '../src/render/castleModels.js';
import { STILL, type MotionState } from '../src/render/motion.js';
import { reshapeWalls } from '../src/walls.js';
import type { Castle } from '../src/removal.js';

/** File, turn, x, y, z. */
type Row = [name: number, turn: number, x: number, y: number, z: number];
interface Golden {
  start: [number, number]; height: number; at: [number, number]; wind: [number, number]; seconds: number;
  sizes: number[]; stages: number[]; rise: number[]; wallHeights: number[];
  buildings: [type: number, castle: number, turn: number, alien: number, rows: Row[]][];
  damage: [type: number, full: number, steps: [durability: number, rows: [number, number, number, number][]][]][];
  construction: [type: number, castle: number, turn: number, left: number, whole: number, durability: number, rows: Row[]][];
  ruins: [type: number, castle: number, turn: number, rows: Row[]][];
  weapons: [type: number, castle: number, aim: number, elevation: number, wall: number, finished: number, rows: Row[]][];
  flights: [type: number, x: number, y: number, z: number, heading: number, rows: Row[]][];
  walls: [wall: number, mask: number, castle: number, centre: [number, number], cells: [number, number, number, number][], rows: Row[]][];
  names: string[]; turns: number[][];
}
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/castle_models.json', import.meta.url), 'utf8')) as Golden;
const [X, Y] = golden.at;
const UNIT = 51.2;
const GROUND = golden.height / UNIT;
const tables = { sizes: golden.sizes, wallHeights: golden.wallHeights, damageStages: golden.stages, riseHeights: golden.rise,
  reloads: new Array<number>(0x36).fill(288) };
/** One picture of half a second: sails 0.5 and gem 0.5 radians a second, the flag's second picture. */
const motion: MotionState = { ...STILL, wind: -Math.atan2(golden.wind[1], golden.wind[0]), sails: -0.5 * golden.seconds, gem: 0.5 * golden.seconds, flag: 1 };

interface Drawn { readonly name: string; readonly at: Placement }
const start = (type: number): CastleStart => ({ col: golden.start[0], row: golden.start[1], type });
const port = (type: number, items: CastleItem[], more: CastleSurroundings = {}): Drawn[] => castleScene({ player: 0, start: start(type), items }, GROUND, tables, { motion, ...more })
  .models.filter((m) => m.layer !== 'flash').map((m) => ({ name: m.model, at: m.at }));
/** The renderer flattens shadows when it draws them: along the light (1, 1, 1) onto the castle's ground. */
const FLAT: Placement = [1, -1, 0, GROUND, 0, 0, 0, GROUND, 0, -1, 1, GROUND];
const original = (rows: readonly Row[]): Drawn[] => rows.map(([name, turn, x, y, z]) => {
  const t = golden.turns[turn]!, file = golden.names[name]!;
  const at = [t[0]!, t[1]!, t[2]!, x, t[3]!, t[4]!, t[5]!, y, t[6]!, t[7]!, t[8]!, z];
  return { name: file, at: file.startsWith('objects\\shadows\\') ? multiply(FLAT, at) : at };
});

/** An aim order's half degrees in the game's turns of 4096 steps; the match hands them over that way (barrel). */
const steps = (half: number): number => (half * 91) >> 4;

const TURN_SLACK = 0.0002, PLACE_SLACK = 0.001;
const near = (a: Placement, b: Placement, turn: number, place: number): boolean =>
  a.every((v, i) => Math.abs(v - b[i]!) <= (i % 4 === 3 ? place : turn));

/** Every model of one list has its own match in the other: same file, same turn, same place. */
function same(got: readonly Drawn[], want: readonly Drawn[], what: string, turn = TURN_SLACK, place = PLACE_SLACK): void {
  const names = (list: readonly Drawn[]): string[] => list.map((d) => d.name).sort();
  assert.deepEqual(names(got), names(want), what);
  const left = [...got];
  for (const w of want) {
    const i = left.findIndex((g) => g.name === w.name && near(g.at, w.at, turn, place));
    assert.ok(i >= 0, `${what}: ${w.name} at ${w.at.map((v) => v.toFixed(3)).join(' ')}, port ${got.filter((g) => g.name === w.name).map((g) => g.at.map((v) => v.toFixed(3)).join(' ')).join(' | ')}`);
    left.splice(i, 1);
  }
}

test('whole buildings: model, shadow, ground, windows and moving parts in every turn and castle type', () => {
  for (const [type, castle, turn, alien, rows] of golden.buildings) {
    same(port(castle, [{ type, x: X, y: Y, turn }], { alien: alien === 1 }), original(rows), `type ${type}, castle ${castle}, turn ${turn}`);
  }
});

test('damaged buildings: the same models at every durability, on the way down and up', () => {
  for (const [type, full, steps] of golden.damage) {
    assert.equal(full, FULL_DURABILITY[type]);
    // Eleven pictures were drawn for each value, a full round of the flag.
    const seen = (durability: number): string[] => port(1, [{ type, x: X, y: Y, turn: 1, durability }], { motion: { ...motion, flag: 0 } }).map((d) => d.name).sort();
    const lowest = steps.findIndex(([d], i) => i > 0 && d > steps[i - 1]![0]);
    // Types that always look whole have one step.
    const down = lowest < 0 ? steps : steps.slice(0, lowest), up = lowest < 0 ? [] : steps.slice(lowest);
    const at = (list: typeof steps, durability: number, falling: boolean): string[] => {
      const step = list.filter(([d]) => (falling ? d >= durability : d <= durability)).at(-1)!;
      return step[1].map(([name]) => golden.names[name]!).sort();
    };
    for (let d = full; d >= 0; d--) assert.deepEqual(seen(d), at(down, d, true), `type ${type}, ${d} of ${full}, falling`);
    for (let d = 1; d <= full; d++) assert.deepEqual(seen(d), at([[0, down.at(-1)![1]], ...up], d, false), `type ${type}, ${d} of ${full}, rising`);
  }
});

test('buildings under construction: height, damage and the parts that are there from the start', () => {
  for (const [type, castle, turn, left, whole, durability, rows] of golden.construction) {
    same(port(castle, [{ type, x: X, y: Y, turn, durability, unbuilt: left / whole }]), original(rows), `type ${type}, ${left} of ${whole} ticks left, durability ${durability}`);
  }
});

test('ruins: rubble and ground picture; towers, walls and weapons leave theirs in any quarter turn', () => {
  for (const [type, castle, turn, rows] of golden.ruins) {
    const want = original(rows);
    if (type === 14 || type === 23) continue; // no buildings
    const got = port(castle, [{ type, x: X, y: Y, turn, destroyed: true }]);
    if (type >= 0x0f && type <= 0x1f) {
      same(got, want, `ruin of ${type}, turn ${turn}`);
      continue;
    }
    // The game draws lots for the quarter turn, the port takes it from the cell.
    const quarter = (d: Drawn): Drawn => ({ ...d, at: multiply(d.at, [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0]) });
    let turned = got;
    for (let i = 0; i < 4 && !turned.every((d) => want.some((w) => w.name === d.name && near(d.at, w.at, TURN_SLACK, PLACE_SLACK))); i++) turned = turned.map(quarter);
    same(turned, want, `ruin of ${type}`);
  }
});

test('weapons and their parts, on the ground, on walls and while they are built', () => {
  for (const [type, castle, aim, elevation, wall, finished, rows] of golden.weapons) {
    const items: CastleItem[] = [{ type, x: X, y: Y, turn: 0, aim: (steps(aim) * 360) / 4096, elevation, ...(finished === 0 && { unbuilt: 0.5 }) }];
    if (wall >= 0) items.unshift({ type: wall, x: X, y: Y, turn: 0 });
    const got = port(castle, items).filter((d) => wall < 0 || !/mauer|turm/.test(d.name));
    same(got, original(rows), `weapon 0x${type.toString(16)}, castle ${castle}, aim ${aim}, wall ${wall}, finished ${finished}`);
  }
});

test('zeppelin and treasure chest hang where the match says', () => {
  for (const [type, x, y, z, heading, rows] of golden.flights) {
    const flight = { x, y, z, heading: (heading * 360) / 4096, propellersOn: false };
    same(port(2, [{ type, x: X, y: Y, turn: 0, flight }]), original(rows), `type ${type}, heading ${heading}`);
  }
});

test('walls take shape and turn from their neighbours, and are drawn that way', () => {
  for (const [wall, mask, castle, [type, turn], cells, rows] of golden.walls) {
    const ids = new Array<number>(32 * 24).fill(255);
    cells.forEach(([, x, y], i) => { ids[x * 24 + y] = i; });
    const model = { cellGrid: ids, cells: cells.map(([t], i) => ({ type: i === 0 ? wall : t, flags: 0 })) } as unknown as Castle;
    reshapeWalls(model, X, Y);
    assert.deepEqual([model.cells[0]!.type, (model.cells[0]!.flags >> 12) & 3], [type, turn], `wall ${wall}, neighbours ${mask}`);
    same(port(castle, cells.map(([t, x, y, q]) => ({ type: t, x, y, turn: q }))), original(rows), `wall ${wall}, neighbours ${mask}`);
  }
});

test('the list to load ahead holds every model that the original draws', () => {
  const names = new Set(castleModelNames(golden.stages));
  assert.deepEqual(golden.names.filter((n) => !names.has(n)), []);
});
