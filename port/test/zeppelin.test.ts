import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, collide, type ShotRecord } from '../src/collision.js';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { SHAPE_ZEPPELIN, airTargets, enterAir } from '../src/sim/airTargets.js';
import { aimAtFlight } from '../src/sim/cpu.js';
import { applyImpact, strikeBuildings } from '../src/sim/impacts.js';
import { giveOrder, price } from '../src/sim/orders.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import {
  addCell, addWeapon, addZeppelin, cellCentre, isBall, noAutoRepair, type CastleSetup, type Sim, type SimCastle, type SimWeapon,
} from '../src/sim/state.js';
import { NO_GOAL, flightHeight, tickFlight } from '../src/sim/zeppelin.js';

// The original code run in an emulator (tools_src/zeppelin_vectors.py) against the port.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Triple = [number, number, number];
const read = (name: string): unknown => JSON.parse(readFileSync(`${root}tools_src/golden/${name}.json`, 'utf8'));
const { castles, layout, weapons } = read('impacts') as { castles: Triple[]; layout: Triple[]; weapons: Triple[] };
interface Scene { terrain: number; cells: [number, number][][] }
type FlightOrder = [tick: number, k: 'fire'] | [tick: number, k: 'steer', heading: number, go: number]
  | [tick: number, k: 'goal', enemy: number, cell: number];
const golden = read('zeppelin') as {
  flights: (Scene & { owner: number; level: number; ticks: number; orders: FlightOrder[]; last: number[]; shas: string[]; left: number[] })[];
  strikes: (Scene & { steps: [number, 0 | Triple, ...unknown[]][] })[];
  aims: (Scene & { aims: number[][] })[];
};
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);
const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = !existsSync(exe);
const START = 1000, SLOT = weapons.length, BALLISTA = weapons.findIndex(([type]) => type === 0x2c);

function scene(shots: ShotTables, { terrain: seed, cells }: Scene): Sim {
  const rng = new Lcg(seed);
  const terrain = {
    heights: Int16Array.from({ length: HEIGHT_COUNT }, () => rng.below(501) - 250),
    flags: Uint8Array.from({ length: FLAG_COUNT }, () => (rng.below(10) === 0 ? 0x80 : 0)),
  };
  const sim = createSim(castles.map(([col, row, type]): CastleSetup => ({
    start: { col, row, type }, pieces: [], level: 0, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 20,
  })), { terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 } }, 1);
  for (const [owner, castle] of sim.castles.entries()) {
    Object.assign(castle, { ground: 40, autoRepair: noAutoRepair() }); // the original's run has none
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

const zeppelin = (sim: Sim, owner: number): SimWeapon | undefined => sim.castles[owner]!.weapons[SLOT];

/** The record as the tool lists it. */
function record(sim: Sim, owner: number): number[] | null {
  const f = zeppelin(sim, owner)?.flight;
  if (f === undefined) return null;
  const flags = Number(f.loaded) | (Number(f.moving) << 1) | (Number(f.busy) << 2) | (Number(f.returning) << 3);
  return [...f.pos, ...f.prev, f.heading, f.wantHeading, flags, ...f.goal, f.damage];
}

for (const [n, run] of golden.flights.entries()) {
  test(`${run.level > 0 ? 'a computer' : 'a person'} flies, loads and bombs as in the original (${n})`, { skip }, () => {
    const { owner, level, ticks, orders, shas } = run;
    const sim = scene(readShotTables(readFileSync(exe)), run);
    const castle = sim.castles[owner]!;
    // Only while it gives an order: the computer's own decisions are not part of this.
    const order = (now: number, o: unknown): unknown => {
      sim.clock = now;
      Object.assign(castle, { level });
      const refusal = giveOrder(sim, owner, o);
      Object.assign(castle, { level: 0 });
      return refusal;
    };
    castle.wealth.gold = 5000;
    assert.equal(order(START, { k: 'build', type: 0x34, b: 5, c: 5 }), undefined);
    const todo = [...orders];
    let states: unknown[] = [];
    let last: number[] | null = null;
    for (let i = 1; i <= ticks; i++) {
      sim.clock = START + i;
      // The original's run starts with the zeppelin paid for: 5000 gold are left once it stands.
      if (i === 1) Object.assign(castle.wealth, { gold: 5000 + price(0x34)!, account: -price(0x34)! });
      tickSim(sim);
      sim.over = false;
      for (const c of sim.castles) c.lost = false;
      const now = START + i;
      last = record(sim, owner);
      states.push([last, sim.actions.flatMap((a) => (isBall(a) && a.start <= now ? [a.ball.pos] : [])), castle.wealth.gold]);
      if (states.length === 32) {
        const sha = shas[i / 32 - 1];
        assert.equal(digest([states, standing(sim)]), sha, `ticks ${i - 31} to ${i}: ${JSON.stringify(states.at(-1))}`);
        states = [];
      }
      while (todo[0]?.[0] === i) {
        const [, k, a, b] = todo.shift()!;
        if (k === 'goal') zeppelin(sim, owner)!.flight!.goal = cellCentre(sim.castles[a!]!.cells[b!]!);
        else order(now, k === 'fire' ? { k, slot: SLOT } : { k, slot: SLOT, heading: a, go: b });
      }
    }
    assert.equal(todo.length, 0);
    assert.deepEqual(last, run.last);
    assert.deepEqual(standing(sim), run.left);
  });
}

/** Puts a loaded zeppelin into the slot after the other weapons. */
function put(sim: Sim, owner: number, x: number, z: number, heading: number, moving = true): void {
  const castle = sim.castles[owner]!;
  if (castle.weapons[SLOT] === undefined) addZeppelin(castle, sim.inputs.terrain);
  const f = castle.weapons[SLOT]!.flight!;
  f.pos = f.prev = [x, flightHeight(sim.inputs.terrain, x, z), z];
  Object.assign(f, { heading, wantHeading: heading, turn: heading >> 10, loaded: true, moving, damage: 0, goal: [NO_GOAL, 0] });
  enterAir(castle, SHAPE_ZEPPELIN, x, z);
}

const fly = (sim: Sim): void => {
  for (const castle of sim.castles) for (const w of castle.weapons) if (w?.flight) tickFlight(sim, castle, w, w.flight);
};

test('only the bolts of the ballistas bring a zeppelin down, and its own bomb passes it', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  let hits = 0;
  for (const [n, run] of golden.strikes.entries()) {
    const sim = scene(shots, run);
    for (const [i, step] of run.steps.entries()) {
      const where = `run ${n}, step ${i}: ${JSON.stringify(step)}`;
      const [owner, start, ...rest] = step;
      const [x, y, z, type, own, x0, y0, z0, x1, y1, z1, hx, hy, hz, want, ...left] = rest as number[];
      const sha = rest.at(-1);
      if (start !== 0) put(sim, owner, ...start);
      fly(sim);
      assert.deepEqual([...airTargets(sim)].find((t) => t.owner === owner)?.at, [x, y, z], where);
      const rec: ShotRecord = { prev: [x0!, y0!, z0!], cur: [x1!, y1!, z1!], hit: [0, 0, 0], flag: 0 };
      sim.clock = 5000 + i;
      sim.attacker = sim.statuePlayer = owner;
      const flag = collide(rec, sim.inputs.terrain, 0, {
        onStep: (_, segment) => {
          if (segment) strikeBuildings(sim, rec, segment, own ? { owner, slot: SLOT } : { owner: -1 });
          if (rec.flag !== 0) hits += applyImpact(sim, rec.flag, rec.hit, type!, []).air ? 1 : 0;
        },
      });
      const point = flag === 0 || flag === 0x40000000 ? [0, 0, 0] : rec.hit;
      assert.deepEqual([...point, flag], [hx, hy, hz, want], where);
      assert.deepEqual(sim.castles.map((_, o) => zeppelin(sim, o)?.flight!.damage ?? -1), left.slice(0, 4), where);
      assert.equal(digest(standing(sim)), sha, where);
    }
  }
  assert.equal(hits, 308);
});

test('a computer aims its ballistas at a zeppelin as in the original', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  for (const run of golden.aims) {
    for (const aim of run.aims) {
      const [owner, type, enemy, x, z, heading, moving, level, fog, seed, drift, wx, wz, power, step, elevation] = aim as [
        number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number];
      const sim = scene(shots, run);
      const castle = sim.castles[owner]!;
      put(sim, enemy, x, z, heading, moving === 1);
      fly(sim);
      const w: SimWeapon = Object.assign(castle.weapons[BALLISTA]!, { type });
      Object.assign(castle, { level });
      Object.assign(sim.magic.weather, { fog: fog === 1, fogCount: fog, wind: [wx, wz] });
      sim.rng = new Lcg(seed);
      sim.clock = 0;
      sim.ranges.set(type, { power: 1, drift });
      aimAtFlight(sim, castle, w, zeppelin(sim, enemy)!.flight!);
      assert.deepEqual([w.power, w.wantHeading, w.wantElevation], [power, step, elevation], aim.join());
    }
  }
});

test("a zeppelin waits for its side's delay but not for the computers' peace, which its bomb ends", () => {
  const plain: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
  const sim = scene(plain, { terrain: 1, cells: castles.map(() => layout.map(() => [0, 200])) });
  const [me, cpu] = sim.castles as [SimCastle, SimCastle];
  addZeppelin(me, sim.inputs.terrain);
  addZeppelin(cpu, sim.inputs.terrain);
  Object.assign(cpu, { level: 5, kind: 1 });
  me.wealth.gold = cpu.wealth.gold = 5000;
  sim.magic.delay[0] = sim.magic.delay[1] = 2;
  sim.truce = 5;
  const load = (owner: number): unknown => giveOrder(sim, owner, { k: 'fire', slot: SLOT });
  assert.deepEqual([load(0), load(1)], ['too early', 'too early']);
  sim.clock = 32;
  assert.deepEqual([load(0), load(1)], [undefined, undefined]);
  for (let i = 0; i < 3; i++) tickSim(sim);
  assert.deepEqual([me, cpu].map((c) => c.weapons[SLOT]!.flight!.loaded), [true, true]);
  assert.equal(sim.truce, 5, 'loading is no attack');
  sim.magic.delay[0] = 100;
  assert.equal(load(0), 'too early', 'nor may the bomb fall before the time');
  sim.magic.delay[0] = 0;
  assert.equal(load(0), undefined);
  for (let i = 0; i < 3; i++) tickSim(sim);
  assert.equal(sim.truce, 0);
});
