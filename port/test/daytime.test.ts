// Night and fog (P8.3qc). The vectors come from the original code in an emulator (tools_src/night_fog_vectors.py); the
// castles and records here are made up.
import { ownerOf } from '../src/cpuTargets.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RECORD_BYTES, parseLevelRecord, type LevelRecord } from '../src/campaign/levelRecord.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { aimError, aimShot, drawError, newTrack, rememberShot } from '../src/cpuAim.js';
import type { ShotTables, Vec3, Wind } from '../src/shotPhysics.js';
import { DAY_TICKS, isNight } from '../src/sim/daytime.js';
import { hashSim } from '../src/sim/hash.js';
import { fireRefusal, giveOrder } from '../src/sim/orders.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { WEAPON_STATE, type CastleSetup, type Sim, type SimEvent } from '../src/sim/state.js';

interface Aim {
  kind: 'first' | 'next' | 'retarget'; level: number; night: number; fog: number; mode: number; seed: number;
  from: Vec3; target: Vec3; last?: Vec3; ground: [number, number]; wind: Wind; lastWind: Wind; corr: [number, number];
  power: number; step: number; range: [power: number, drift: number]; want: [power: number, step: number, turn: number, range: number];
}
const golden = JSON.parse(readFileSync(fileURLToPath(
  new URL('../../../tools_src/golden/night_fog.json', import.meta.url)), 'utf8')) as {
  start: [setting: number, clock: number][]; step: [setting: number, ticks: number][];
  night: [setting: number, stage: number, clock: number, night: number][];
  fire: [cpu: number, night: number, ban: number, fired: number][];
  remember: [fog: number, table: [number, number], storm: [number, number], kept: [number, number]][];
  aim: Aim[];
};

const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const PALACE = 0x1d, MASON = 0x14, FARM = 0x12, CANNON = 0x2f;
const NOON = 2, NIGHT = 3;

function castle(col: number, level: number): CastleSetup {
  return {
    start: { col, row: 0, type: 0 }, level, kind: 0, gold: 50_000, income: 60, tax: 40, people: 30, weaponCap: 8,
    pieces: [[PALACE, 12, 8], [0x18, 0, 20], [MASON, 4, 4], [FARM, 4, 9], [FARM, 4, 12], [FARM, 4, 15], [12, 20, 10], [CANNON, 20, 10]],
  };
}
interface Bytes { day?: number; peace?: boolean; work?: boolean }
function record({ day = 0, peace = false, work = false }: Bytes): LevelRecord {
  const v = new DataView(new ArrayBuffer(RECORD_BYTES));
  v.setUint8(0xf5, day);
  v.setUint8(0xf6, Number(peace));
  v.setUint8(0xf7, Number(work));
  v.setUint8(0xf8, 150); // most buildings
  v.setUint8(0xfb, 12); // most farms
  for (const o of [0xfc, 0xfd, 0xfe, 0xff]) v.setUint8(o, 240); // minutes to build, repair and lose
  for (const side of [0, 1]) {
    v.setUint32(0x134 + 4 * side, 0x1f7c3041, true);
    v.setUint32(0xcc + 4 * side, 0xe760f, true);
    v.setUint8(0xb0 + side, 60);
  }
  v.setUint8(0xc7, 0b0100); // two teams, each attacks the other
  v.setUint8(0x44, 0b10);
  v.setUint8(0x45, 0b01);
  v.setUint8(0x48, 0b10);
  v.setUint8(0x49, 0b01);
  v.setUint16(0x11c, 0x800, true);
  return parseLevelRecord(new Uint8Array(v.buffer));
}
const match = (records: LevelRecord[], level = 0, wind: Wind = [0, 0]): Sim => createSim([castle(-30, 0), castle(10, level)], {
  terrain, shots, gravity: 34, wind: new Array<Wind>(256).fill(wind),
  rules: { action: false, buildingLimit: 150, ...(records.length > 0 && { goals: { chapter: 2, level: 1, records } }) },
}, 1);
function run(sim: Sim, ticks: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    tickSim(sim);
    events.push(...sim.events.splice(0));
  }
  return events;
}

test('the clock of the day starts and runs as in the original', () => {
  for (const [setting, clock] of golden.start.filter(([s]) => s < 5)) {
    const s = match([record({ day: setting })]);
    assert.equal(s.day.clock, clock, `setting ${setting}`);
    tickSim(s);
    assert.equal(s.day.clock - clock, golden.step[setting]![1], `setting ${setting}`);
  }
});

test('night falls and ends as in the original', () => {
  assert.equal(golden.night.length, 300);
  for (const [setting, stage, clock, night] of golden.night) {
    assert.equal(isNight(clock, setting), night === 1, JSON.stringify([setting, stage, clock]));
  }
  const s = match([record({})]);
  const dark: number[] = [];
  for (let t = 0; t < DAY_TICKS; t++) {
    tickSim(s);
    if (s.day.night) dark.push(t);
  }
  assert.deepEqual([dark[0], dark.at(-1), dark.length], [0x1401, 0x1bff, 0x7ff]);
});

test('a match without a level record stands at noon; the day is part of the state hash', () => {
  const s = match([]);
  run(s, 100);
  assert.deepEqual(s.day, { clock: 0x800, night: false });
  const before = hashSim(s);
  s.day.clock += 1;
  assert.notEqual(hashSim(s), before);
});

test('a new stage goes on with the clock, by its own setting', () => {
  const s = match([record({}), record({ day: 1 })]);
  s.day.clock = 0x1500;
  s.castles[1]!.finished.fill(0);
  tickSim(s); // the round check at tick 0 goes on to the second stage, whose clock stands
  assert.equal(s.stage, 1);
  run(s, 50);
  assert.deepEqual(s.day, { clock: 0x1500, night: true });
});

test('a weapon fires at night only where the level lets it, as in the original', () => {
  assert.equal(golden.fire.length, 120);
  for (const [cpu, night, ban, fired] of golden.fire) {
    const s = match([record({ day: night ? NIGHT : NOON, peace: ban === 1 })], 5);
    const { wealth, weapons } = s.castles[cpu]!;
    wealth.gold = 50_000; // a computer castle shares its gold out on tick 0
    const w = weapons[0]!;
    Object.assign(w, { wantHeading: w.heading, wantElevation: w.elevation, power: 100 }); // a new weapon of a computer has no power yet
    s.tally.castles[ownerOf(w.target)]!.samples.push({ strength: 1, buildings: 0, weapons: 0, research: 0, magic: 0, people: 0 }); // else a computer does not shoot (0x424eed)
    assert.equal(giveOrder(s, cpu, { k: 'fire', slot: 0 }), fired ? undefined : 'night', JSON.stringify([cpu, night, ban]));
  }
});

for (const kind of ['first', 'next', 'retarget'] as const) {
  test(`in fog power, heading and correction equal the original: ${kind}`, () => {
    const vectors = golden.aim.filter((v) => v.kind === kind);
    assert.equal(vectors.length, 100);
    for (const v of vectors) {
      const track = newTrack();
      const flat = (p: Vec3): [number, number] => [p[0], p[2]];
      rememberShot(track, { power: v.power, step: v.step }, flat(v.last ?? v.target), v.lastWind);
      [track.turn, track.range] = v.corr;
      const rng = new Lcg(v.seed);
      const got = aimShot(track, {
        from: flat(v.from), target: flat(v.target), rise: v.ground[1] - v.ground[0], range: { power: v.range[0], drift: v.range[1] },
        error: drawError(aimError(v.level, v.night + 1), () => rng.next()), wind: v.wind, fog: true, mode: v.mode,
        sameCastle: kind !== 'first',
      });
      assert.deepEqual([got.power, got.step, track.turn, track.range], v.want, JSON.stringify(v));
    }
  });
}

test('the computer remembers the wind of its shot, and none in fog, as in the original', () => {
  for (const [fog, table, storm, kept] of golden.remember) {
    const s = match([record({ day: NOON })], 10, table);
    Object.assign(s.magic.weather, { fog: fog === 1, fogCount: fog, wind: storm });
    const w = s.castles[1]!.weapons[0]!;
    w.track.wind = [7, 7];
    for (let t = 0; t < 1500 && w.state !== WEAPON_STATE.reloading; t++) tickSim(s);
    assert.equal(w.state, WEAPON_STATE.reloading);
    assert.deepEqual([...w.track.wind].map((v) => v + 0), kept);
  }
});

test('night and fog each make the aim of the computer worse in the match', () => {
  // The spread of the wanted headings over many aims at one target; a weapon that never points there never fires.
  const spread = (day: number, fog: boolean): number => {
    const s = match([record({ day })], 1);
    Object.assign(s.magic.weather, { fog, fogCount: Number(fog) });
    const w = s.castles[1]!.weapons[0]!;
    const seen: number[] = [], palace = 0x100; // cell 0 of castle 0
    for (let t = 0; t < 3200; t++) {
      w.target = palace;
      w.countdown = 0;
      w.state = WEAPON_STATE.ready;
      w.elevation = w.wantElevation - 9; // never there, so it never fires
      tickSim(s);
      if ((s.clock & 15) === 1 && w.target === palace) seen.push(w.wantHeading);
    }
    return Math.max(...seen) - Math.min(...seen);
  };
  const [plain, night, fog, both] = [spread(NOON, false), spread(NIGHT, false), spread(NOON, true), spread(NIGHT, true)];
  assert.ok(plain < night && plain < fog && night < both && fog < both, JSON.stringify([plain, night, fog, both]));
});

test('without night work a computer castle builds, buys and repairs nothing at night', () => {
  const busy = (bytes: Bytes): Set<string> => {
    const s = match([record(bytes)], 8);
    s.castles[1]!.cells[0]!.durability -= 30;
    const done = run(s, 3000).filter((e) => (e.kind === 'built' || e.kind === 'repaired') && e.side === 1);
    return new Set(done.map((e) => e.kind));
  };
  assert.deepEqual(busy({ day: NIGHT }), new Set());
  assert.deepEqual(busy({ day: NIGHT, work: true }), new Set(['built', 'repaired']));
  assert.deepEqual(busy({ day: NOON }), new Set(['built', 'repaired']));
});

test('the builders of a person sleep too', () => {
  for (const [bytes, want] of [[{ day: NIGHT }, 'night'], [{ day: NIGHT, work: true }, undefined], [{ day: NOON }, undefined]] as const) {
    const s = match([record(bytes)]);
    const mine = s.castles[0]!;
    mine.cells[1]!.durability -= 20;
    const label = JSON.stringify(bytes);
    assert.equal(giveOrder(s, 0, { k: 'build', type: FARM, b: 0, c: 0 }), want, label);
    assert.equal(giveOrder(s, 0, { k: 'repair', cell: 1 }), want, label);
    assert.equal(giveOrder(s, 0, { k: 'demolish', cell: 3 }), want, label);
    assert.equal(giveOrder(s, 0, { k: 'dismiss', slot: 0 }), undefined, label);
    assert.notEqual(fireRefusal(s, 0, 0), 'night');
    // The mason's own repair.
    mine.cells[0]!.durability = 20;
    run(s, 70);
    assert.equal(mine.cells[0]!.durability > 20, want === undefined, label);
  }
});
