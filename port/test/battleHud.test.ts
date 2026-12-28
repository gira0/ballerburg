// The numbers of the game's battle screen (P8.4fh, P8.4fi). The golden values come from the original painters in an emulator
// (tools_src/battle_hud_vectors.py) with made-up castles and colours; no game files.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parsePhrases } from '../src/ui/hudArt.js';
import { MIN_SCALE, hudScale } from '../src/ui/hudLayout.js';
import { castleMarker, letterSpot, windArrow, LETTERS_AT } from '../src/ui/hudCompass.js';
import { greyCounters } from '../src/ui/hudModel.js';
import { BAR_WIDTH, READY_COLOUR, RELOADING_COLOUR, TEAM_COLOURS, TRACK_COLOUR, conditionBar, progressBar, shownCountdown, type Bar } from '../src/ui/hudGauges.js';
import { colourTables, condition, facedCastle, gridToMap, hiddenCells, mapToGrid, mapTurn, otherSquares, ownSquares, weaponCondition,
  weaponSpot, type Square } from '../src/ui/hudMaps.js';
import { MessageLog, MessageWatch, expand, fading, refusalPhrase } from '../src/ui/messages.js';
import { counters, digits, ownMapCell, stepWeapon } from '../src/ui/hudModel.js';
import { stepHeading } from '../src/cpuAim.js';
import type { CastleStart } from '../src/castles.js';
import { fullDurability } from '../src/damage.js';
import { castleOf, newGame, reasonText } from '../src/play.js';
import { COUNTER_GROUP, GRID_COLS, GRID_EMPTY, GRID_ROWS, footprint } from '../src/removal.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { TYPE_FARM, type SimCastle, type SimEvent } from '../src/sim/state.js';

const BALLISTA = 0x2b, CATAPULT = 0x22;

test('the arrows step half a degree and the power, or a ballista\'s elevation', () => {
  const aim = { heading: stepHeading(100, 1), elevation: 22 * 11, power: 30 };
  assert.deepEqual(counters(aim, CATAPULT, 1), { heading: 50, roll: 0, value: 30 });
  assert.deepEqual(counters(aim, BALLISTA, 1), { heading: 50, roll: 0, value: 22 });
  // A half degree: the direction reads the next whole degree and the last digit has turned half a digit.
  const half = counters({ ...aim, heading: stepHeading(101, 1) }, CATAPULT, 1);
  assert.deepEqual(half, { heading: 51, roll: 0.5, value: 30 });
  assert.equal(stepWeapon(aim, CATAPULT, 1, 2, 0).heading, stepHeading(102, 1));
  assert.equal(stepWeapon(aim, CATAPULT, 1, 0, 1).power, 31);
  assert.equal(stepWeapon(aim, BALLISTA, 1, 0, -1).elevation, 21 * 11);
  // Direction wraps round.
  assert.equal(stepWeapon({ ...aim, heading: stepHeading(0, 0) }, CATAPULT, 0, -1, 0).heading, stepHeading(719, 0));
});

test('counters', () => {
  assert.deepEqual(digits(7), [0, 0, 7]);
  assert.deepEqual(digits(1234), [9, 9, 9]);
});

type Made = { start: CastleStart; cells: [number, number, number, number][]; weapons: [number, number, number][] };
type Draw = ['stretch' | 'fill', number, number, number];
const golden = JSON.parse(readFileSync(fileURLToPath(new URL('../../../tools_src/golden/battle_hud.json', import.meta.url)), 'utf8')) as {
  colours: { raw: [number, number]; building: number[]; weapon: number[] };
  maps: { me: Made; other: Made; way: number; weaponTable: boolean; own: number[][]; enemy: number[][] }[];
  facing: { starts: [number, number, number][]; heading?: number; step?: number; at?: [number, number]; size?: number; target?: [number, number]; faces: number }[];
  gauges: { building: [number, number, Draw[]][]; weapon: [number, number, Draw[]][]; reload: [number, number, Draw[]][] };
  compass: { yaw: number; castles: [number, number][]; wind: [number, number]; markers: number[][]; arrow: number[][]; letters: number[][] }[];
  badge: [number[], number | null][];
};
/** Tables that hold their own index, as in the tool. */
const tables = { building: Array.from({ length: 256 }, (_, i) => i), weapon: Array.from({ length: 256 }, (_, i) => 0x10000 | i) };

function castle({ start, cells, weapons }: Made): SimCastle {
  const cellGrid = new Uint8Array(GRID_ROWS * GRID_COLS).fill(GRID_EMPTY);
  cells.forEach(([type, b, c], i) => {
    for (let x = 0; x < footprint(type); x++) for (let y = 0; y < footprint(type); y++) cellGrid[(b + x) * GRID_COLS + c + y] = i;
  });
  return {
    start, cellGrid, cells: cells.map(([type, b, c, durability]) => ({ type, b, c, durability })),
    weapons: weapons.map(([type, b, c]) => ({ type, b, c })),
  } as unknown as SimCastle;
}
const flat = (all: Square[]): number[][] => all.map((s) => [s.x, s.y, s.side, s.colour]);

test('the colour tables equal those of the original loop', () => {
  const { raw: [step, first], building, weapon } = golden.colours;
  const made = colourTables(Uint8Array.from({ length: 1536 }, (_, i) => (i * step + first) & 255));
  assert.deepEqual(made.building.map((c) => c + 0xff000000), building);
  assert.deepEqual(made.weapon.map((c) => c + 0xff000000), weapon);
  assert.throws(() => colourTables(new Uint8Array(10)), RangeError);
});

test('both maps paint the squares and colours of the original, without the hidden buildings', () => {
  for (const [n, { me, other, way, weaponTable, own, enemy }] of golden.maps.entries()) {
    assert.deepEqual(flat(ownSquares(castle(me), tables)), own, `own map ${n}`);
    const turn = mapTurn(me.start, other.start);
    const hidden = hiddenCells(castle(other), (way - 2 * other.start.type) & 7);
    assert.deepEqual(flat(otherSquares(castle(other), tables, { turn, hidden, weaponTable })), enemy, `second map ${n}`);
  }
});

test('the second map shows the castle that the view meets', () => {
  for (const [n, { starts, heading, step, at, size, target, faces }] of golden.facing.entries()) {
    const all = starts.map(([type, col, row]): CastleStart => ({ type, col, row }));
    const mine = all[0]!;
    const view = heading !== undefined ? { heading } : {
      heading: (mine.type * 1024 - ((step! * 91) >> 4)) & 0xfff,
      from: weaponSpot(castle({ start: mine, cells: [[0x0c, ...at!, 9]], weapons: [] }), { b: at![0], c: at![1] }),
      ...(target && { target }),
    };
    assert.equal(footprint(0x0c), size ?? footprint(0x0c));
    assert.equal(facedCastle(all, 0, view) ?? 0, faces, `view ${n}`);
  }
});

test('a point of a map leads to the castle\'s grid and back', () => {
  assert.deepEqual(ownMapCell(1, 21), [0, 0]);
  assert.deepEqual(ownMapCell(160, 140), [31, 23]);
  assert.equal(ownMapCell(80, 10), undefined);
  for (const turn of [0, 1, 2, 3]) {
    const [b, c] = mapToGrid(turn, 37, 122);
    assert.deepEqual(gridToMap(turn, b, c).map((v) => Math.round(v * 1e6) / 1e6), [37, 122]);
  }
});

test('the gauges have the bars and colours of the original', () => {
  const drawn = ({ width, end, colour }: Bar): Draw[] => [
    ['stretch', 0, BAR_WIDTH, 0xff000000 + TRACK_COLOUR], ['stretch', 0, width, 0xff000000 + colour],
    ...(end === undefined ? [] : [['fill', end, 2, 0xff000000] as Draw]), ['stretch', 0, BAR_WIDTH, 0xffffffff],
  ];
  for (const [type, hp, calls] of golden.gauges.building) {
    assert.deepEqual(drawn(conditionBar(condition(hp, fullDurability(type)), tables.building)), calls, `building ${type} ${hp}`);
  }
  for (const [type, hp, calls] of golden.gauges.weapon) {
    assert.deepEqual(drawn(conditionBar(weaponCondition(condition(hp, fullDurability(type))), tables.weapon)), calls, `weapon ${hp}`);
  }
  for (const [left, full, calls] of golden.gauges.reload) {
    assert.deepEqual(drawn(progressBar(left, full, RELOADING_COLOUR)), calls, `reload ${left} of ${full}`);
  }
  assert.deepEqual(progressBar(0, 100, READY_COLOUR), { width: BAR_WIDTH, colour: READY_COLOUR });
});

test('the compass turns like the original', () => {
  const near = (got: readonly number[], want: readonly number[], what: string): void =>
    got.forEach((v, i) => assert.ok(Math.abs(v - want[i]!) <= 1.01, `${what}: ${got} instead of ${want}`));
  for (const [n, { yaw: turned, castles, wind, markers, arrow, letters }] of golden.compass.entries()) {
    // The original's camera looks north at 0 and turns the other way round.
    const yaw = Math.PI - turned;
    markers.forEach(([x, y, colour], i) => {
      const [dx, dz] = [castles[i + 1]![0] - castles[0]![0], castles[i + 1]![1] - castles[0]![1]];
      near(castleMarker(dx, dz, yaw), [x!, y!], `castle ${n}`);
      assert.equal(0xff000000 + TEAM_COLOURS[i + 1]!, colour);
    });
    const byLetter = Object.fromEntries(LETTERS_AT.map(({ letter, way }) => [letter, letterSpot(way, yaw)]));
    ['O', 'N', 'W', 'S'].forEach((letter, i) => near(byLetter[letter]!, letters[i]!, `letter ${letter} ${n}`));
    const [tip, right, notch, left] = windArrow(wind, yaw);
    const corners = arrow.flatMap((box) => [0, 2, 4].map((i) => [box[i]!, box[i + 1]!]));
    for (const corner of [tip!, right!, notch!, left!]) {
      assert.ok(corners.some(([x, y]) => Math.hypot(x! - corner[0], y! - corner[1]) < 0.3), `arrow ${n}: ${corner} not in ${corners.join(' ')}`);
    }
  }
});

test('the badge counts the shortest Superwaffe', () => {
  for (const [counts, colour] of golden.badge) {
    const shown = shownCountdown(counts);
    assert.equal(shown ? 0xff000000 + TEAM_COLOURS[shown.side]! : null, colour, `${counts}`);
  }
  assert.deepEqual(shownCountdown([30, 7, 0, 9]), { side: 1, count: 7 });
});

test('the message log keeps ten lines, fades and fills in the texts', () => {
  const log = new MessageLog();
  for (let i = 0; i < 12; i++) log.add(`line ${i}`, i);
  log.add('', 12);
  assert.deepEqual([log.messages.length, log.messages[0]!.text, log.latest!.text], [10, 'line 2', 'line 11']);
  assert.equal(fading({ text: '', tick: 100 }, 100), 1);
  assert.equal(fading({ text: '', tick: 100 }, 100 + 512), 0);
  const words = { phrase: (i: number) => `<${i}>`, castle: (i: number) => `castle ${i}` };
  assert.equal(expand('$s beat $o: $b, $e, $v, $k', 1, 2, words), 'castle 1 beat castle 2: <10>, <102>, 1, 2');
  assert.equal(refusalPhrase(reasonText('rain')), 214);
  assert.equal(refusalPhrase(reasonText('missing')), undefined);
});

test('the messages for a castle', () => {
  const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
  const game = newGame({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) }, shots);
  const { sim } = game.match;
  const me = castleOf(game, 0), other = castleOf(game, 1);
  me.wealth.gold = 100;
  const said: number[][] = [];
  const watch = new MessageWatch(sim, 0, (id, a = 0, b = 0) => said.push([id, a, b]));
  const heard = (...events: object[]): number[][] => {
    for (const e of events) watch.event(e as SimEvent);
    watch.tick();
    return said.splice(0);
  };
  const lost = (owner: number, type: number, more: object = {}) =>
    ({ kind: 'removal', by: 1, what: { kind: 'cell', owner, cell: 0, type, ...more } });

  assert.deepEqual(heard({ kind: 'built', side: 0, type: 0x12 }), [], 'nothing in the first ticks');
  sim.clock = 100;
  assert.deepEqual(heard({ kind: 'built', side: 0, type: 0x12 }, { kind: 'built', side: 1, type: 0x12 }), [[172, 0, 0x12]]);
  assert.deepEqual(heard(lost(0, 0x12), lost(0, 0x12, { demolished: true }), lost(0, 0x18), lost(1, 0x12)), [[174, 0, 0x12]]);
  assert.deepEqual(heard(lost(1, 0x1d)), [[186, 1, 1]]);
  assert.deepEqual(heard({ kind: 'removal', by: 1, what: { kind: 'gold', owner: 0, lost: 300, reshare: false } }), [[175, 300, 0]]);

  // What the others do is heard in the Schaenke only.
  other.researching = 0x5a;
  assert.deepEqual(heard({ kind: 'researched', side: 1, id: 0x5b }), []);
  me.finished[COUNTER_GROUP[0x13]!] = 1;
  other.researching = 0x5c;
  assert.deepEqual(heard({ kind: 'researched', side: 1, id: 0x5b }), [[177, 1, 0x5b], [176, 1, 0x5c]]);

  const index = me.cells.findIndex((c) => c?.type === TYPE_FARM), farm = me.cells[index]!;
  sim.fires.push({ x: farm.x + 10, z: farm.z + 10, kind: 0, left: 600 });
  assert.deepEqual([heard(), heard()], [[[173, 0, TYPE_FARM]], []]);

  const palace = me.cells.find((c) => c?.type === 0x1d)!;
  palace.durability = 60;
  assert.deepEqual(heard(), []);
  palace.durability = 40;
  assert.deepEqual([heard(), heard()], [[[182, 0, 0]], []]);

  // A purse that is full says so every 240 ticks.
  me.wealth.gold = 2000;
  assert.deepEqual([heard(), heard()], [[[183, 0, 0]], []]);
  sim.clock += 240;
  assert.deepEqual(heard(), [[183, 0, 0]]);
  me.wealth.gold = 0;

  const gift = { to: 0, x: 0, z: 0, goalX: 50, goalZ: 0, damage: 0 };
  other.gift = gift;
  assert.deepEqual(heard(), []);
  delete other.gift;
  assert.deepEqual(heard(), [[185, 1, 1000]]);
  other.gift = { ...gift, goalX: 5000 };
  heard();
  delete other.gift;
  assert.deepEqual(heard(), [], 'shot down on the way');
});

test('the screen scales down to a least size, and the words come from their offsets', () => {
  assert.equal(hudScale(1024, 768), 1);
  assert.ok(hudScale(560, 700) < MIN_SCALE);
  const text = new Uint8Array([65, 0, 0xfc, 0]);
  const pointers = new Uint8Array(new Uint32Array([0, 2, 9]).buffer);
  assert.deepEqual(parsePhrases(text, pointers), ['A', 'ü', '']);
});

test('a counter is grey while it shows the aim of the last shot (0x452813, 0x4529e1)', () => {
  const aim = (step: number, elevation: number, power: number) => ({ heading: stepHeading(step), elevation: elevation * 11, power });
  const last = { heading: 100, elevation: 0, power: 40 };
  // A catapult: powder is the second counter. A last angle of 0 counts as equal.
  assert.deepEqual(greyCounters(aim(100, 20, 40), last, 0x22, 0), { direction: true, value: true });
  assert.deepEqual(greyCounters(aim(101, 20, 41), last, 0x22, 0), { direction: false, value: false });
  assert.deepEqual(greyCounters(aim(100, 20, 40), { ...last, elevation: 21 }, 0x22, 0), { direction: false, value: true });
  // A gun: the angle is the second counter.
  assert.equal(greyCounters(aim(5, 12, 90), { ...last, elevation: 12 }, 0x2b, 0).value, true);
  assert.equal(greyCounters(aim(5, 13, 90), { ...last, elevation: 12 }, 0x2b, 0).value, false);
});
