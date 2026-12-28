import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import { newTrack } from '../src/cpuAim.js';
import { NO_TARGET } from '../src/cpuTargets.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables } from '../src/shotPhysics.js';
import { setDirections } from '../src/sim/cpu.js';
import { newWeather } from '../src/spells.js';
import { freePlayRules } from '../src/sim/cpuState.js';
import { giveOrder } from '../src/sim/orders.js';
import { STATE } from '../src/sim/queue.js';
import { tickSim } from '../src/sim/sim.js';
import { isBall, isComputer, startAutoRepair, type Sim, type SimAction, type SimCastle } from '../src/sim/state.js';
import { digest, scene, standing, type Cells, type Layout } from './castleScene.js';

// Whole ticks of a match with one and three computer castles: the original queue pump 0x4079a0 and frame pass 0x414010 run
// in an emulator (tools_src/computer_tick_vectors.py) against tickSim. Only the person's orders are given.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Changes = [tick: number, value: number][];
interface Golden extends Layout {
  matches: {
    setup: { seed: number; gold: number[]; level: number[]; kind: number[]; people: number[]; truce: number; wind?: [number, number, number]; ticks?: number;
      /** With magic: what the level allows, what each magician knows at the start, and the teams. */
      spells?: number; known?: number; teams?: number[] };
    terrain: number; cells: Cells;
    orders: [tick: number, kind: string, owner: number, ...args: number[]][];
    /** Gold, reserved gold and people of every castle, then the random numbers: the ticks on which they change. */
    money: Changes[];
    states: string[]; left: number[];
  }[];
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/computer_tick.json`, 'utf8')) as Golden;
const exe = `${root}extracted/exe/Ballerburg.exe`;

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
    if (w.flight) {
      const { pos, prev, heading, wantHeading, loaded, moving, busy, returning, goal, damage } = w.flight;
      const flags = Number(loaded) | (Number(moving) << 1) | (Number(busy) << 2) | (Number(returning) << 3);
      return [i, w.type, w.state, w.countdown, ...pos, ...prev, heading, flags, wantHeading, ...goal, damage];
    }
    return [i, w.b * GRID_COLS + w.c, w.type, w.state, w.countdown, w.heading, w.elevation, w.power];
  }),
  [...c.finished], [...c.building], [c.liveBuildings, c.liveWeapons, c.research, c.researching],
];
/** What a computer castle remembers. */
const mindState = (c: SimCastle): unknown => (isComputer(c) ? [
  c.wealth.pots, c.wealth.unassigned,
  [c.tax, c.cpu.alarm, c.cpu.opponent, c.cpu.enemies, c.cpu.economyStage, c.cpu.targets.cursor],
  c.cpu.targets.list.map(({ ref, score, count }) => [ref, score, count]),
  c.weaponOrder.map((i) => {
    const { target, lastTarget, track, flight } = c.weapons[i]!;
    return flight ? [] : [target, lastTarget, (track.turn & 0xff) << 8 | track.range & 0xff, track.power, track.step];
  }),
] : []);
const ORDERS: readonly number[] = [STATE.build, STATE.weapon, STATE.repair, STATE.remove, STATE.research, STATE.launch];
const stateOf = (sim: Sim, tick: number, magical: boolean): unknown => [
  sim.castles.map(castleState),
  sim.castles.map(mindState),
  sim.actions.filter((a) => ORDERS.includes(a.state)).map((a) => { const { state, owner, type, start } = a as SimAction; return [state, owner, type, start]; }),
  sim.actions.filter((a) => isBall(a) && a.start <= tick).map((a) => isBall(a) && a.ball.pos),
  sim.fires.map((f) => [f.kind, f.left, f.x, f.z]),
  ...(magical ? [
    sim.magic.players.slice(0, sim.castles.length).map((p, i) => [
      p.magician.rest, p.magician.research, p.magician.spell, p.magician.known, p.activeSpells, p.shield, p.sand, p.ice,
      sim.castles[i]!.income, p.magicSpent,
    ]),
    [sim.magic.weather.rain, sim.magic.weather.fogCount, sim.magic.weather.fog ? 1 : 0, sim.magic.weather.storms, sim.magic.weather.sky,
      ...sim.magic.weather.wind],
  ] : []),
];
const moneyOf = (sim: Sim): number[] => [
  ...sim.castles.flatMap(({ wealth }) => [wealth.gold, wealth.account, wealth.people]), sim.rng.word,
];
const nameOf = (sim: Sim, k: number): string =>
  (k === 3 * sim.castles.length ? 'random numbers' : `${['gold', 'reserved', 'people'][k % 3]} ${Math.trunc(k / 3)}`);

for (const [n, g] of golden.matches.entries()) {
  const { setup } = g;
  test(`match ${n}, ${setup.level.length - 1} computer castles: every tick equals the original`, { skip: !existsSync(exe) }, () => {
    const layout = { ...golden, castles: golden.castles.slice(0, setup.level.length) };
    const sim = scene(layout, readShotTables(readFileSync(exe)), g.terrain, g.cells, setup.wind);
    sim.rng = new Lcg(setup.seed);
    sim.clock = 0;
    sim.truce = setup.truce;
    for (const [i, castle] of sim.castles.entries()) {
      Object.assign(castle, { income: 90, tax: 30, weaponCap: 12, level: setup.level[i], firstLevel: setup.level[i], kind: setup.kind[i] });
      Object.assign(castle.wealth, { people: setup.people[i], peopleRoom: 10, usesPots: isComputer(castle) });
      if (isComputer(castle)) castle.wealth.unassigned = setup.gold[i]!;
      else castle.wealth.gold = setup.gold[i]!;
      const teams = setup.teams ?? setup.level.map((_, q) => q);
      castle.team = teams[i]!;
      const others = teams.reduce((bits, team, q) => (team === teams[i] ? bits : bits | 1 << q), 0);
      castle.rules = { ...freePlayRules(i).rules, maxBuildings: 200, attack: others, enemies: others };
      for (const w of castle.weapons) {
        if (w) Object.assign(w, { heading: 0, wantHeading: 0, elevation: 5, wantElevation: 5, power: 0, target: NO_TARGET, lastTarget: NO_TARGET, track: newTrack() });
      }
      // The game notes only what is built during the match; these castles stood there before.
      castle.cpu.marks.fill(0);
      sim.magic.allowed[i] = setup.spells === undefined ? 0 : setup.spells | 1 << (12 + i);
      if (setup.spells !== undefined) {
        Object.assign(sim.magic.players[i]!, { queen: i, baseIncomeRate: 90, cpu: isComputer(castle) });
        sim.magic.players[i]!.origin.y = castle.ground;
        sim.magic.players[i]!.magician.known = setup.known!;
      }
      castle.autoRepair = startAutoRepair(false);
    }
    setDirections(sim.castles);
    const magical = setup.spells !== undefined;
    if (magical) Object.assign(sim.magic.weather, newWeather(2));
    const money = g.money.map((changes) => ({ value: NaN, todo: [...changes] }));
    const orders = [...g.orders];
    for (const [tick, want] of g.states.entries()) {
      if (orders[0]?.[0] === tick) {
        const [, kind, owner, ...args] = orders.shift()!;
        const refusal = kind === 'repair' && args[1] === 0 ? 'gold' : undefined;
        assert.equal(giveOrder(sim, owner, orderOf(kind, args)), refusal, `match ${n}, tick ${tick}: ${kind} ${owner} ${args.join()}`);
      }
      tickSim(sim);
      const state = (): string => (process.env.WHOLE_TICK_STATE ? `\n${JSON.stringify({ money: moneyOf(sim), state: stateOf(sim, tick, magical) })}` : '');
      for (const [k, value] of moneyOf(sim).entries()) {
        const row = money[k]!;
        if (row.todo[0]?.[0] === tick) row.value = row.todo.shift()![1];
        assert.equal(value, row.value, `match ${n}, tick ${tick}: ${nameOf(sim, k)}${state()}`);
      }
      assert.equal(digest(stateOf(sim, tick, magical)).slice(0, 8), want, `match ${n}, tick ${tick}: castles, orders, balls or fires${state()}`);
    }
    assert.equal(orders.length, 0);
    assert.deepEqual(standing(layout, sim), g.left);
  });
}
