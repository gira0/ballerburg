// What a level record says about wind, spells and the first attack (P8.3pi, P8.3rh, P8.5fg). The vectors come from the
// original code in an emulator (tools_src/level_gate_vectors.py); the castles and records here are made up.
import { ownerOf } from '../src/cpuTargets.js';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RECORD_BYTES, parseLevelRecord, type LevelRecord } from '../src/campaign/levelRecord.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { hashSim } from '../src/sim/hash.js';
import { fireRefusal, giveOrder } from '../src/sim/orders.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import type { CastleSetup, Sim } from '../src/sim/state.js';
import { tooEarlyToFire } from '../src/sim/truce.js';
import { windTable } from '../src/sim/wind.js';
import { SPELL } from '../src/spells.js';

type Fire = [stage: number, cpu: number, delays: number[], minutes: number, clock: number, fired: number, left: number];
type Wind = [seed: number, angle: number, strength: number, change: number, x0: number, z0: number, x1: number, z1: number, sha: string];
const golden = JSON.parse(readFileSync(fileURLToPath(
  new URL('../../../tools_src/golden/level_gates.json', import.meta.url)), 'utf8')) as { fire: Fire[]; wind: Wind[] };

const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const MAGIC_TOWER = 0x1b;

function castle(col: number, level: number): CastleSetup {
  return {
    start: { col, row: 0, type: 0 }, level, kind: 0, gold: 100_000, income: 0, tax: 40, people: 30, weaponCap: 8,
    pieces: [[0x1d, 12, 8], [0x18, 0, 20], [MAGIC_TOWER, 4, 4], [0x12, 4, 9], [0x12, 4, 12], [0x12, 4, 15], [12, 20, 10], [0x2f, 20, 10]],
  };
}

interface Bytes { delays?: readonly number[]; minutes?: number; spells?: readonly number[]; wind?: readonly [number, number, number] }
function record({ delays = [], minutes = 0, spells = [], wind = [0, 0, 0] }: Bytes): LevelRecord {
  const v = new DataView(new ArrayBuffer(RECORD_BYTES));
  delays.forEach((d, i) => v.setUint8(0x100 + i, d));
  v.setUint8(0x104, minutes);
  spells.forEach((s, i) => v.setUint32(0xdc + 4 * i, s, true));
  v.setInt16(0xee, wind[0], true);
  v.setUint8(0xf0, wind[1]);
  v.setUint8(0xf1, wind[2]);
  v.setUint8(0xc7, 0b0100); // two teams, each attacks the other
  v.setUint8(0x44, 0b10);
  v.setUint8(0x45, 0b01);
  v.setUint8(0xff, 240);
  v.setUint16(0x11c, 0x800, true);
  return parseLevelRecord(new Uint8Array(v.buffer));
}
const match = (records: LevelRecord[], level = 0, other = 0): Sim => createSim([castle(-30, level), castle(10, other)], {
  terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 150, goals: { chapter: 2, level: 1, records } },
}, 1);

test('a weapon fires no earlier than in the original, and the first shot ends the peace', () => {
  assert.equal(golden.fire.length, 400);
  for (const [stage, cpu, delays, minutes, clock, fired, left] of golden.fire) {
    const here = record({ delays, minutes });
    const s = match(stage === 0 ? [here] : [record({}), here], 5 * cpu);
    if (stage === 1) {
      s.castles[1]!.finished.fill(0);
      tickSim(s); // the round check at tick 0 goes on to the second stage
      assert.equal(s.stage, 1);
      s.actions.length = 0;
      s.truce = minutes; // whatever the computer did in that tick
    }
    s.clock = clock;
    const w = s.castles[0]!.weapons[0]!;
    Object.assign(w, { state: 0, countdown: 0, wantHeading: w.heading, wantElevation: w.elevation, power: 100 }); // a computer's new weapon has no power yet
    s.tally.castles[ownerOf(w.target)]!.samples.push({ strength: 1, buildings: 0, weapons: 0, research: 0, magic: 0, people: 0 }); // else a computer does not shoot (0x424eed)
    s.castles[0]!.wealth.gold = 100_000;
    s.over = false;
    s.castles[0]!.lost = false;
    const label = JSON.stringify([stage, cpu, delays, minutes, clock]);
    assert.equal(tooEarlyToFire(s, 0), fired === 0, label);
    assert.equal(giveOrder(s, 0, { k: 'fire', slot: 0 }), fired ? undefined : 'too early', label);
    assert.equal(s.truce, left, label);
  }
});

test('the wind table equals the original for start angles other than 0', () => {
  assert.equal(golden.wind.length, 24);
  for (const [seed, angle, strength, change, x0, z0, x1, z1, sha] of golden.wind) {
    const table = windTable(seed, { angle, strength, change });
    assert.deepEqual([...table[0]!, ...table[255]!], [x0, z0, x1, z1]);
    assert.equal(createHash('sha256').update(JSON.stringify(table.flat())).digest('hex').slice(0, 16), sha);
  }
});

test('a computer castle keeps the peace until the time is over, or until a person fires', () => {
  const firstShot = (provoke: boolean): number => {
    const s = match([record({ minutes: 1 })], 0, 10);
    if (provoke) assert.equal(giveOrder(s, 0, { k: 'fire', slot: 0 }), undefined);
    for (; s.clock < 4000; tickSim(s)) if (s.events.splice(0).some((e) => e.kind === 'launch' && e.side === 1)) return s.clock;
    return Infinity;
  };
  const [calm, provoked] = [firstShot(false), firstShot(true)];
  assert.ok(calm >= 60 * 16 && calm < 4000, `unprovoked at tick ${calm}`);
  assert.ok(provoked < 60 * 16, `provoked at tick ${provoked}`);
});

test('a spell ends the peace when it starts, and the peace is part of the state hash', () => {
  const s = match([record({ minutes: 200 })]);
  s.clock = 16;
  assert.equal(giveOrder(s, 0, { k: 'cast', spell: SPELL.RAIN, target: 0 }), undefined);
  assert.equal(s.truce, 200);
  const before = hashSim(s);
  s.truce = 199;
  assert.notEqual(hashSim(s), before);
  s.truce = 200;
  while (!s.events.some((e) => e.kind === 'magic' && e.what === 'start')) tickSim(s);
  assert.equal(s.truce, 0);
});

test('spells, their delay and the wind strength come from the record of each stage; Regen is always allowed', () => {
  const s = match([
    record({ delays: [3, 48], minutes: 2, spells: [0x2203, 0x4137], wind: [0, 3, 2] }),
    record({ delays: [0, 1], spells: [0, 0x8036] }),
  ]);
  assert.deepEqual([s.magic.allowed, s.magic.delay, s.truce, s.magic.weather.sky], [[0x2207, 0x4137], [30, 480], 2, 3]);
  assert.equal(fireRefusal(s, 0, 0), 'too early');
  assert.equal(giveOrder(s, 0, { k: 'cast', spell: SPELL.RAIN, target: 0 }), 'too early');
  assert.equal(giveOrder(s, 0, { k: 'learn', spell: SPELL.STORM }), 'not offered');
  s.castles[1]!.finished.fill(0);
  tickSim(s);
  assert.equal(s.stage, 1);
  assert.deepEqual([s.magic.allowed, s.magic.delay, s.truce, s.magic.weather.sky], [[4, 0x8036], [0, 10], 0, 0]);
});
