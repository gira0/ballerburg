import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables } from '../src/shotPhysics.js';
import { giveOrder } from '../src/sim/orders.js';
import { tickSim } from '../src/sim/sim.js';
import { isBall, startAutoRepair, type Sim, type SimCastle } from '../src/sim/state.js';
import { digest, scene, standing, type Cells, type Layout } from './castleScene.js';

// Whole ticks of a match: the original queue pump 0x4079a0 and frame pass 0x414010 run in an emulator
// (tools_src/whole_tick_vectors.py) against tickSim, with the same orders.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Changes = [tick: number, value: number][];
interface Golden extends Layout {
  matches: {
    setup: { seed: number; gold: number[]; tax: number[]; income: number[]; people: number[]; auto: boolean; wind?: [number, number, number] };
    terrain: number; cells: Cells;
    orders: [tick: number, kind: string, owner: number, ...args: number[]][];
    /** Gold, reserved gold and people of both castles, then the random numbers: the ticks on which they change. */
    money: Changes[];
    states: string[]; left: number[];
  }[];
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/whole_tick.json`, 'utf8')) as Golden;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const NAMES = ['gold 0', 'reserved 0', 'people 0', 'gold 1', 'reserved 1', 'people 1', 'random numbers'];

const FIELDS: Record<string, readonly string[]> = {
  fire: ['slot'], aim: ['slot', 'heading', 'elevation', 'power'], build: ['type', 'b', 'c', 'turn'], repair: ['cell'],
  demolish: ['cell'], dismiss: ['slot'], research: ['id'], tax: ['tax'],
};
const orderOf = (kind: string, args: number[]): unknown =>
  ({ k: kind, ...Object.fromEntries(FIELDS[kind]!.map((name, i) => [name, args[i]])) });

const castleState = (c: SimCastle): unknown => [
  c.cellOrder.map((i) => {
    const cell = c.cells[i]!;
    return [i, cell.b * GRID_COLS + cell.c, cell.type, cell.flags >> 14 & 3, cell.construction?.ticksLeft ?? 0, cell.durability];
  }),
  c.weaponOrder.map((i) => {
    const w = c.weapons[i]!;
    return [i, w.b * GRID_COLS + w.c, w.type, w.state, w.countdown, w.heading, w.elevation, w.power];
  }),
  [...c.finished], [...c.building], [c.liveBuildings, c.liveWeapons, c.research, c.researching],
];
const stateOf = (sim: Sim, tick: number): unknown => [
  ...sim.castles.map(castleState),
  sim.actions.filter((a) => isBall(a) && a.start <= tick).map((a) => isBall(a) && a.ball.pos),
  sim.fires.map((f) => [f.kind, f.left, f.x, f.z]),
];
const moneyOf = (sim: Sim): number[] => [
  ...sim.castles.flatMap(({ wealth }) => [wealth.gold, wealth.account, wealth.people]), sim.rng.word,
];

for (const [n, g] of golden.matches.entries()) {
  test(`match ${n}: every tick equals the original`, { skip: !existsSync(exe) }, () => {
    const sim = scene(golden, readShotTables(readFileSync(exe)), g.terrain, g.cells, g.setup.wind);
    sim.rng = new Lcg(g.setup.seed);
    sim.clock = 0;
    // The emulator has the same range table entry for every weapon.
    for (let type = 0x22; type < 0x36; type++) sim.ranges.set(type, { power: 99, drift: 0 });
    for (const [i, castle] of sim.castles.entries()) {
      Object.assign(castle, { income: g.setup.income[i], tax: g.setup.tax[i], weaponCap: 12 });
      Object.assign(castle.wealth, { gold: g.setup.gold[i], people: g.setup.people[i], peopleRoom: 10 });
      for (const w of castle.weapons) if (w) Object.assign(w, { heading: 0, wantHeading: 0, elevation: 5, wantElevation: 5, power: 0 });
      if (g.setup.auto) castle.autoRepair = startAutoRepair(false);
    }
    const money = g.money.map((changes) => ({ value: NaN, todo: [...changes] }));
    const orders = [...g.orders];
    for (const [tick, want] of g.states.entries()) {
      if (orders[0]?.[0] === tick) {
        const [, kind, owner, ...args] = orders.shift()!;
        const want = kind === 'repair' && args[1] === 0 ? 'gold' : undefined;
        assert.equal(giveOrder(sim, owner, orderOf(kind, args)), want, `match ${n}, tick ${tick}: ${kind} ${owner} ${args.join()}`);
      }
      tickSim(sim);
      for (const [k, value] of moneyOf(sim).entries()) {
        const row = money[k]!;
        if (row.todo[0]?.[0] === tick) row.value = row.todo.shift()![1];
        assert.equal(value, row.value, `match ${n}, tick ${tick}: ${NAMES[k]}`);
      }
      const state = stateOf(sim, tick);
      assert.equal(digest(state).slice(0, 8), want, `match ${n}, tick ${tick}: ${process.env.WHOLE_TICK_STATE ? JSON.stringify(state) : 'cells, weapons, balls or fires'}`);
    }
    assert.equal(orders.length, 0);
    assert.deepEqual(standing(golden, sim), g.left);
  });
}
