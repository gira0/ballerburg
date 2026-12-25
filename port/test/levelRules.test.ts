// People, tax, gifts, stages and teams in the match core (P8.5fa) on hand-made castles; no game files are needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLevelRecord, RECORD_BYTES, type LevelRecord } from '../src/campaign/levelRecord.js';
import { CPU_LEVELS, choiceQuery, kindOf, parseChoice, weaponCapOf, type Choice } from '../src/campaign/setup.js';
import { choiceName, keepWin } from '../src/campaign/page.js';
import { addProfile, loadProfiles, saveProfiles } from '../src/campaign/profiles.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { growthOf, peopleStep } from '../src/sim/economy.js';
import { hashSim } from '../src/sim/hash.js';
import { giveOrder } from '../src/sim/orders.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { TYPE_FARM, TYPE_PALACE, TYPE_SUPERWEAPON, TYPE_TREASURY, addCell, type CastleSetup, type Sim, type SimRules } from '../src/sim/state.js';

const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const WINDMILL = 0x19;
const FARMS: CastleSetup['pieces'] = [[TYPE_FARM, 4, 4], [TYPE_FARM, 4, 9]];

const castle = (col: number, over: Partial<CastleSetup> = {}): CastleSetup => ({
  start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8], [12, 20, 10], [0x2f, 20, 10], ...FARMS],
  level: 0, kind: 0, gold: 1000, income: 12, tax: 40, people: 10, weaponCap: 8, ...over,
});

/** Human on side 0 with side 1 as ally, side 2 as enemy, unless `edit` changes it. */
function record(edit: (v: DataView) => void = () => {}): LevelRecord {
  const v = new DataView(new ArrayBuffer(RECORD_BYTES));
  for (const i of [0, 1, 2]) {
    v.setUint8(0xb0 + i, 12);
    v.setUint32(0x134 + 4 * i, 0xffffffff, true);
    v.setUint32(0xcc + 4 * i, 0xffffffff, true);
  }
  v.setUint8(0xaf, 0xff);
  v.setUint8(0xc7, 0b010000); // teams 0, 0, 1
  v.setUint8(0x109, 1);
  v.setUint8(0xf9, 5);
  v.setUint8(0xff, 240);
  v.setUint16(0x11e, 0x800, true);
  edit(v);
  return parseLevelRecord(new Uint8Array(v.buffer));
}
const level = (records: LevelRecord[], over: Partial<SimRules> = {}): SimRules =>
  ({ action: false, buildingLimit: 150, goals: { chapter: 2, level: 1, records }, ...over });
const free: SimRules = { action: false, buildingLimit: 150 };
const sim = (rules: SimRules, castles = [castle(-30), castle(0), castle(30)]): Sim =>
  createSim(castles, { terrain, shots, gravity: 34, rules }, 1);
const run = (s: Sim, ticks: number): void => { for (let i = 0; i < ticks; i++) tickSim(s); };
const seen = (s: Sim) => s.events.map((e) => e.kind);

test('people: 40 percent tax is steady, less brings some, a windmill four times as many, more drives them away twice as fast', () => {
  const s = sim(free);
  const c = s.castles[0]!;
  const growth = (tax: number): number => { c.tax = tax; return growthOf(c); };
  assert.deepEqual([40, 30, 0, 45, 80].map(growth), [0, 80, 320, -80, -640]);
  addCell(c, WINDMILL, 0, 20, 0);
  assert.deepEqual([40, 30, 45].map(growth), [0, 320, -80]);
  for (const g of [80, 320, -80, -640]) {
    assert.equal(Array.from({ length: 64 }, (_, n) => peopleStep(g, n)).reduce((a, b) => a + b, 0), g >> 3, `growth ${g}`);
  }
});

test('people grow in a match until the farms are full, and leave when the tax is high', () => {
  const s = sim(free);
  const { wealth } = s.castles[0]!;
  assert.equal(giveOrder(s, 0, { k: 'tax', tax: 0 }), undefined);
  // 40 people in 64 rounds of 32 ticks.
  run(s, 16 * 32);
  assert.equal(wealth.people, 20);
  run(s, 64 * 32);
  assert.equal(wealth.people, 20, 'two farms hold twenty');
  giveOrder(s, 0, { k: 'tax', tax: 80 });
  run(s, 64 * 32);
  assert.equal(wealth.people, 0);
  for (const tax of [-5, 85, 33, 1.5]) assert.equal(giveOrder(s, 0, { k: 'tax', tax }), 'malformed');
});

test('a new farm brings the people of the level record, up to the most farms of the level', () => {
  // +0xfb is the most Bauernhaeuser; the order is refused once the farms and the one under construction reach it (0x485aa6).
  const full = sim(level([record((v) => { v.setUint8(0xfb, 0); })]));
  assert.equal(giveOrder(full, 0, { k: 'build', type: TYPE_FARM, b: 4, c: 14 }), 'limit');
  const s = sim(level([record((v) => { v.setUint8(0xf9, 7); v.setUint8(0xfb, 5); })]));
  assert.equal(giveOrder(s, 0, { k: 'build', type: TYPE_FARM, b: 4, c: 14 }), undefined);
  while (!seen(s).includes('built')) run(s, 1);
  assert.equal(s.castles[0]!.wealth.people, 17);
  assert.equal(s.castles[0]!.wealth.peopleRoom, 30);
});

test('the computer taxes 30 percent until its farms are full, then 40', () => {
  // At 40 percent nobody comes, so the farms stay as they are.
  for (const [people, tax] of [[10, 30], [20, 40]] as const) {
    const s = sim(free, [castle(-30, { tax: 35 }), castle(30, { level: 5, tax: 40, people })]);
    s.castles[1]!.rules = { ...s.castles[1]!.rules, buildings: 0, weapons: 0 };
    run(s, 300);
    assert.deepEqual(s.castles.map((k) => k.tax), [35, tax], 'only the computer sets its own tax');
  }
});

test('a gift walks to the other castle and pays the debt of the level', () => {
  const rec = record((v) => v.setInt16(0x24 + 2, -10, true));
  const s = sim(level([rec, record()]), [castle(-30, { pieces: [...castle(0).pieces, [TYPE_TREASURY, 0, 20]] }), castle(0), castle(30)]);
  assert.equal(giveOrder(s, 1, { k: 'give', to: 0 }), 'missing', 'no Schatzkammer');
  assert.equal(giveOrder(s, 0, { k: 'give', to: 0 }), 'malformed');
  assert.equal(giveOrder(s, 0, { k: 'give', to: 1 }), undefined);
  assert.equal(giveOrder(s, 0, { k: 'give', to: 2 }), 'busy');
  assert.equal(s.castles[0]!.wealth.gold, 0);
  let ticks = 0;
  for (; s.castles[0]!.gift && ticks < 5000; ticks++) run(s, 1);
  // 30 terrain cells at 40 units a tick.
  assert.ok(ticks > 700 && ticks < 900, `${ticks} ticks`);
  assert.equal(s.owed[0]![1], 0);
  assert.equal(s.owed[1]![0], -10);
  assert.ok(s.castles[1]!.wealth.gold >= 2000);
});

test('winning a stage puts the next record in force and leaves clock, castles and gold alone', () => {
  const first = record((v) => v.setUint8(0x110, 5)); // five people are enough
  first.keep[2] = 0; // and nothing is asked of the enemy
  const second = record((v) => {
    v.setUint8(0xb0, 30);
    v.setUint8(0xc7, 0b010100); // the ally becomes an enemy
    v.setUint32(0x134, 0, true);
    v.setUint16(0x11c, 0x800, true);
  });
  const s = sim(level([first, second]));
  const gold = s.castles[0]!.wealth.gold;
  run(s, 1);
  assert.equal(s.stage, 1);
  assert.deepEqual([s.over, s.clock, s.castles.some((c) => c.lost)], [false, 1, false]);
  assert.ok(s.castles[0]!.wealth.gold >= gold);
  assert.deepEqual(s.castles.map((c) => c.team), [0, 1, 1]);
  assert.equal(s.castles[0]!.income, 30);
  assert.equal(giveOrder(s, 0, { k: 'build', type: TYPE_FARM, b: 4, c: 14 }), 'mode', 'the second record forbids it');
  assert.ok(seen(s).includes('stage'));
  for (const c of s.castles.slice(1)) c.finished.fill(0);
  run(s, 32);
  assert.deepEqual([s.over, s.castles.map((c) => c.lost)], [true, [false, true, true]]);
});

test('an ally who loses the palace is out, but the match goes on; the human losing it ends the match', () => {
  const s = sim(level([record()]), [castle(-30), castle(0, { level: 3 }), castle(30, { level: 3 })]);
  s.castles[1]!.finished.fill(0);
  run(s, 33);
  assert.deepEqual([s.over, s.castles.map((c) => c.lost)], [false, [false, true, false]]);
  s.castles[0]!.finished.fill(0);
  run(s, 32);
  assert.deepEqual([s.over, s.castles.map((c) => c.lost)], [true, [true, true, false]]);
});

test('the Superwaffe wins for the team of its builder', () => {
  const s = sim(level([record()]));
  s.castles[1]!.wealth.gold = 100_000;
  addCell(s.castles[1]!, TYPE_TREASURY, 0, 20, 0);
  assert.equal(giveOrder(s, 1, { k: 'build', type: TYPE_SUPERWEAPON, b: 0, c: 0 }), undefined);
  for (let i = 0; !s.over && i < 60_000; i++) run(s, 1);
  assert.deepEqual(s.castles.map((c) => c.lost), [false, false, true]);
});

test('Action: whoever destroys a palace loses, and the last weapon decides', () => {
  const rules = level([record()], { action: true, goals: { chapter: 8, level: 1, records: [record()] } });
  const s = sim(rules);
  s.attacker = 0;
  assert.equal(giveOrder(s, 0, { k: 'demolish', cell: 0 }), undefined);
  run(s, 2);
  assert.deepEqual([s.over, s.castles[0]!.lost], [true, true]);
  const t = sim(rules);
  run(t, 1);
  assert.equal(t.over, false);
  t.castles[2]!.liveWeapons = 0;
  run(t, 32);
  assert.deepEqual([t.over, t.castles.map((c) => c.lost)], [true, [false, false, true]]);
});

test('new state is part of the hash', () => {
  const base = hashSim(sim(level([record()])));
  const changes: ((s: Sim) => void)[] = [
    (s) => { s.stage = 1; }, (s) => { s.owed[0]![1] = 3; }, (s) => { s.castles[0]!.growth = 8; }, (s) => { s.castles[0]!.team = 2; },
    (s) => { s.castles[0]!.tax = 45; }, (s) => { s.castles[0]!.gift = { to: 1, x: 0, z: 0, goalX: 0, goalZ: 0, damage: 0 }; }, (s) => { s.castles[0]!.rules.buildings = 7; },
  ];
  for (const change of changes) {
    const s = sim(level([record()]));
    change(s);
    assert.notEqual(hashSim(s), base);
  }
});

test('kinds and weapon limits of a level record', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map(kindOf), [0, 2, 0, 0, 1, 0, 0, 0]);
  assert.deepEqual([0x4, 0x10004, 0x30000, 0x70000, 0xf000a].map(weaponCapOf), [2, 3, 4, 6, 8]);
});

test('a choice survives its link; broken links choose nothing', () => {
  const choices: Choice[] = [
    { kind: 'mission', mission: { chapter: 4, level: 8 } },
    { kind: 'free', mode: 0, enemies: 1, cpuLevel: 1 },
    { kind: 'free', mode: 3, enemies: 3, cpuLevel: CPU_LEVELS, map: 27, queen: 3 },
  ];
  for (const c of choices) assert.deepEqual(parseChoice(`?${choiceQuery(c)}`), c);
  for (const bad of ['', '?mission=5_1', '?mission=1_9', '?mode=4&enemies=1&cpu=1', '?mode=1&enemies=0&cpu=1', '?mode=&enemies=1&cpu=1']) {
    assert.equal(parseChoice(bad), undefined, bad);
  }
  assert.equal(choiceName(choices[0]!), 'Vulkan, mission 8');
});

test('a won mission opens the next one for the selected player', () => {
  const kept = new Map<string, string>();
  const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const mission = (n: number): Choice => ({ kind: 'mission', mission: { chapter: 1, level: n } });
  assert.match(keepWin(store, mission(1), 9), /Add a player/);
  saveProfiles(store, addProfile(loadProfiles(store), 'Anna'));
  assert.match(keepWin(store, mission(2), 9), /locked/);
  assert.equal(keepWin(store, mission(1), 9), 'Mission 2 is open now.');
  assert.equal(loadProfiles(store).list[0]!.mask, 1);
  assert.equal(keepWin(store, { kind: 'free', mode: 0, enemies: 1, cpuLevel: 1 }, 9), '');
});
