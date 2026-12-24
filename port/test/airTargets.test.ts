import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, collide, type ShotRecord } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS, type RemovalEvent } from '../src/removal.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { airTargets, enterGift } from '../src/sim/airTargets.js';
import { tickGift } from '../src/sim/economy.js';
import { FLAG_BUILDING, applyImpact, strikeBuildings, struckAir } from '../src/sim/impacts.js';
import { giveOrder } from '../src/sim/orders.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { airText } from '../src/play.js';
import { TYPE_PALACE, TYPE_TREASURY, addCell, addWeapon, type CastleSetup, type Sim } from '../src/sim/state.js';

// The original walk and hit code run in an emulator (tools_src/air_hit_vectors.py) against the port.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Triple = [number, number, number];
const read = (name: string): unknown => JSON.parse(readFileSync(`${root}tools_src/golden/${name}.json`, 'utf8'));
const { castles, layout, weapons } = read('impacts') as { castles: Triple[]; layout: Triple[]; weapons: Triple[] };
type Step = [
  owner: number, start: 0 | [number, number, number, number], x: number, y: number, z: number, type: number, attacker: number,
  x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, hx: number, hy: number, hz: number, flag: number,
  damage: number, gone: number, sha: string,
];
const { runs } = read('air_hits') as { runs: { terrain: number; cells: [number, number][][]; steps: Step[] }[] };
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = !existsSync(exe);

function scene(shots: ShotTables, seed: number, cells: [number, number][][]): Sim {
  const rng = new Lcg(seed);
  const terrain = {
    heights: Int16Array.from({ length: HEIGHT_COUNT }, () => rng.below(501) - 250),
    flags: Uint8Array.from({ length: FLAG_COUNT }, () => (rng.below(10) === 0 ? 0x80 : 0)),
  };
  const sim = createSim(castles.map(([col, row, type]): CastleSetup => ({
    start: { col, row, type }, pieces: [], level: 0, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 20,
  })), { terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 } }, 1);
  for (const [owner, castle] of sim.castles.entries()) {
    Object.assign(castle, { ground: 40 });
    for (const [i, [type, b, c]] of layout.entries()) {
      const [turn, durability] = cells[owner]![i]!;
      castle.cells[addCell(castle, type, b, c, turn)]!.durability = durability;
    }
    for (const [type, b, c] of weapons) addWeapon(castle, type, b, c, () => 0);
  }
  return sim;
}

const standing = (sim: Sim): number[] => sim.castles.flatMap((castle) => [
  ...layout.map(([, b, c], i) => (castle.cellGrid[b * GRID_COLS + c] === i ? castle.cells[i]!.durability : -1)),
  weapons.reduce((bits, [, b, c], i) => bits | (castle.weaponGrid[b * GRID_COLS + c] === i ? 1 << i : 0), 0),
]);

test('transporters fly and are hit as in the original, and the hits are counted as there', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  let hits = 0;
  for (const [n, { terrain, cells, steps }] of runs.entries()) {
    const sim = scene(shots, terrain, cells);
    for (const [i, step] of steps.entries()) {
      const [owner, start, x, y, z, type, attacker, x0, y0, z0, x1, y1, z1, hx, hy, hz, want, damage, gone, sha] = step;
      const where = `run ${n}, step ${i}: ${step.join()}`;
      if (start !== 0) {
        const castle = sim.castles[owner]!;
        castle.gift = { to: (owner + 1) % 4, x: start[0], z: start[1], goalX: start[2], goalZ: start[3], damage: 0 };
        enterGift(castle);
      }
      for (const castle of sim.castles) tickGift(sim, castle);
      assert.deepEqual([...airTargets(sim)].find((t) => t.owner === owner)?.at, [x, y, z], where);
      const rec: ShotRecord = { prev: [x0, y0, z0], cur: [x1, y1, z1], hit: [0, 0, 0], flag: 0 };
      sim.clock = 5000 + i;
      sim.attacker = sim.statuePlayer = attacker;
      let air;
      const flag = collide(rec, sim.inputs.terrain, 0, {
        onStep: (_, segment) => {
          if (segment) strikeBuildings(sim, rec, segment, { owner: -1 });
          if (rec.flag !== 0) ({ air } = applyImpact(sim, rec.flag, rec.hit, type, []));
        },
      });
      const point = flag === 0 || flag === 0x40000000 ? [0, 0, 0] : rec.hit;
      // The port has no weapon slot for a transporter: slot 12 there is 255 here.
      const flying = struckAir(want);
      assert.deepEqual([...point, flying ? (flag & ~0xffff) >>> 0 : flag], [hx, hy, hz, flying ? (want & ~0xffff) >>> 0 : want], where);
      assert.equal(air !== undefined, flying !== undefined, where);
      if (flying) {
        hits += 1;
        const { gift } = sim.castles[flying.owner]!;
        assert.deepEqual([gift?.damage ?? 12, gift === undefined], [damage, gone === 1], where);
      }
      const counted = sim.tally.castles.map((t) => [t.hits, t.damage]);
      assert.equal(digest([standing(sim), counted]), sha, `damage or statistics in ${where}`);
    }
  }
  assert.ok(hits > 100, `${hits} hits`);
});

// The rules once more on hand-made castles, without game files.
const flat = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const still: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const BALLISTA = 9, FIRE_BALLISTA = 10, STONE = 0;

function withTransporter(): Sim {
  const sim = createSim([-10, 10].map((col): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8], [TYPE_TREASURY, 0, 20]],
    level: 0, kind: 0, gold: 3000, income: 0, tax: 0, people: 0, weaponCap: 8,
  })), { terrain: flat, shots: still, gravity: 34, rules: { action: false, buildingLimit: 200 } }, 1);
  assert.equal(giveOrder(sim, 0, { k: 'give', to: 1 }), undefined);
  return sim;
}

/** What a ball does that has met the transporter of castle 0. */
function shoot(sim: Sim, type: number): ReturnType<typeof applyImpact> & { removals: RemovalEvent[] } {
  const { owner, slot, at } = [...airTargets(sim)][0]!;
  const removals: RemovalEvent[] = [];
  return { ...applyImpact(sim, FLAG_BUILDING | owner << 16 | slot, at, type, removals), removals };
}

test('three hits of a Ballista or one of a Feuerballista shoot a transporter down; other shots end there without harm', () => {
  for (const [type, damage, needed] of [[BALLISTA, 4, 3], [FIRE_BALLISTA, 12, 1]] as const) {
    const sim = withTransporter();
    for (let n = 1; n <= needed; n++) {
      const { air, blast, removals } = shoot(sim, type);
      assert.deepEqual([air?.owner, air?.damage, air?.removed, blast], [0, damage, n === needed, []], `type ${type}, hit ${n}`);
      assert.deepEqual(removals.map((r) => r.kind === 'weapon' && r.type), n === needed ? [0x35] : []);
    }
    assert.equal(sim.castles[0]!.gift, undefined);
    assert.equal(sim.tally.castles.reduce((sum, t) => sum + t.hits, 0), 0, 'not counted as a hit');
  }
  const sim = withTransporter();
  const { air } = shoot(sim, STONE);
  assert.deepEqual([air?.damage, air?.removed, sim.castles[0]!.gift?.damage], [0, false, 0]);
});

test('the gold of a lost transporter reaches nobody, and the next one can go', () => {
  const sim = withTransporter();
  const gold = (): number[] => sim.castles.map((c) => c.wealth.gold);
  const before = gold();
  assert.equal(giveOrder(sim, 0, { k: 'give', to: 1 }), 'busy');
  shoot(sim, FIRE_BALLISTA);
  for (let i = 0; i < 50; i++) tickSim(sim);
  assert.deepEqual(gold(), before);
  assert.equal(giveOrder(sim, 0, { k: 'give', to: 1 }), undefined);
});

test('the log says what a shot did to a transporter', () => {
  const who = (side: number): string => ['You', 'CPU'][side]!;
  const hit = { owner: 1, slot: 255, shape: 0x1e, damage: 4, removed: false };
  assert.equal(airText(hit, 0, who), "hit CPU's gold transporter for 4");
  assert.equal(airText({ ...hit, owner: 0, damage: 12, removed: true }, 0, who), 'hit your gold transporter and shot it down');
  assert.equal(airText({ ...hit, damage: 0 }, 0, who), "hit CPU's gold transporter without effect");
});
