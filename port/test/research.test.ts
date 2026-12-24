import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { GRID_COLS, GRID_EMPTY, removeCell } from '../src/removal.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { buildingsOn } from '../src/sim/impacts.js';
import { giveOrder, orderRepair, spendable } from '../src/sim/orders.js';
import { KEY_RESEARCH, cancelResearch, researchTicks } from '../src/sim/research.js';
import { STATE } from '../src/sim/queue.js';
import { tickSim } from '../src/sim/sim.js';
import { WEAPON_STATE, enqueue, isBall, type Sim } from '../src/sim/state.js';
import { digest, replayHits, scene, type Cells, type Hits, type Layout } from './castleScene.js';

// The end of a research and the upgrade of what stands: the original run in an emulator (tools_src/research_vectors.py)
// against the port.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
interface Run {
  id: number; cells: Cells; clock: number; last: number; orders: [tick: number, name: string, ...args: number[]][];
  ticks: string[]; end: unknown[]; map: string; at?: number;
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/research.json`, 'utf8')) as Layout & {
  ends: Run[]; sites: Run[]; genie: Run[]; shots: Run[]; hits: Hits[];
};
const exe = `${root}extracted/exe/Ballerburg.exe`;
const skip = !existsSync(exe);
const WALLS = 0x5b;

/** All a castle may buy and research. */
function permit(sim: Sim): void {
  for (const castle of sim.castles) {
    Object.assign(castle.rules, { buildings: 0x3fffffff, weapons: 0xfffff, research: 0xfffff });
    castle.weaponCap = 2;
    castle.wealth.gold = 50000;
  }
}

/** Castle 0 as research_vectors.py lists it: cells and weapons in list order, then the counters and masks. */
function state(sim: Sim): unknown[] {
  const castle = sim.castles[0]!;
  const { rules } = castle;
  return [
    castle.cellOrder.map((i) => {
      const { type, b, c, flags, construction, durability } = castle.cells[i]!;
      return [b * GRID_COLS + c, type, flags >> 12, construction?.ticksLeft ?? 0, durability];
    }),
    castle.weaponOrder.map((i) => [i, castle.weapons[i]!.type, castle.weapons[i]!.state, castle.weapons[i]!.countdown]),
    [
      [...castle.finished].flatMap((n, group) => [n, castle.building[group]!]), castle.liveBuildings, castle.liveWeapons,
      castle.weaponCap, castle.research, castle.researching, rules.buildings, rules.weapons,
    ],
  ];
}

/** The map of buildings as research_vectors.py lists it. */
function squares(sim: Sim): number[][] {
  return Array.from({ length: 4096 }, (_, at) => {
    const height = Math.max(0, ...sim.castles.map((c) => c.tops[at] ?? 0));
    const on = [...buildingsOn(sim, at)].flatMap(({ owner, building: { b, c, shape } }) => [owner, b * GRID_COLS + c, shape.type, shape.turn]);
    return [at, height, ...on];
  }).filter(([, height]) => height !== 0);
}

function give(sim: Sim, name: string, args: number[]): void {
  const castle = sim.castles[0]!;
  const [a, b, c, d] = args as [number, number, number, number];
  // Orders name a building by its tile.
  const cell = castle.cellGrid[a]!;
  switch (name) {
    case 'build':
      castle.wealth.gold = 50000;
      return assert.equal(giveOrder(sim, 0, { k: 'build', type: a, b, c }), undefined);
    case 'hit':
      castle.cells[cell]!.durability -= b;
      return;
    case 'repair':
      return orderRepair(sim, 0, cell, b);
    case 'tear down':
      return assert.equal(giveOrder(sim, 0, { k: 'demolish', cell }), undefined);
    case 'fall':
      removeCell(sim, 0, cell);
      castle.weaponOrder = castle.weaponOrder.filter((slot) => castle.weapons[slot] !== undefined);
      return;
    case 'fire':
      Object.assign(castle.weapons[a]!, {
        heading: b, wantHeading: b, elevation: c, wantElevation: c, power: d, state: WEAPON_STATE.ready, countdown: 0,
      });
      castle.wealth.gold = 50000;
      return assert.equal(giveOrder(sim, 0, { k: 'fire', slot: a }), undefined);
    default:
      assert.fail(name);
  }
}

function replay(shots: ShotTables, run: Run, balls = false): void {
  const { id, cells, clock, last, orders, ticks, end, map } = run;
  const name = `research ${id.toString(16)}${run.at === undefined ? '' : `, order ${run.at} ticks from the end`}`;
  const sim = scene(golden, shots, 1, cells);
  permit(sim);
  // An order is given at the end of a tick, when the emulator still has the clock of that tick.
  sim.clock = clock;
  // Not through giveOrder, which asks for the researches that come before.
  const castle = sim.castles[0]!;
  castle.researching = id;
  enqueue(sim, {
    state: STATE.research, owner: 0, key: KEY_RESEARCH, index: GRID_EMPTY, type: id, start: clock + 1, end: clock + last,
    b: 0, c: 0, turn: 0, count: 0,
  });
  assert.equal(last, researchTicks(id) + 1);
  const todo = [...orders];
  const total = last + ticks.length / 2;
  for (let n = 1; n <= total; n++) {
    sim.clock = clock + n - 1;
    while (todo[0]?.[0] === n) {
      const [, what, ...args] = todo.shift()!;
      give(sim, what, args);
    }
    sim.clock = clock + n;
    tickSim(sim);
    // The emulator runs no round check.
    sim.over = false;
    for (const castle of sim.castles) castle.lost = false;
    const sha = ticks[n - 1 - (total - ticks.length)];
    if (sha === undefined) continue;
    const now = state(sim);
    if (balls) {
      now.push(sim.actions.flatMap((a) => (isBall(a) && a.start <= clock + n ? [[a.ball.type - 0x22, ...a.ball.pos]] : [])));
    }
    assert.equal(digest(now), sha, `${name}, tick ${n - last} from the end: ${JSON.stringify(now)}`);
  }
  assert.deepEqual(state(sim), end, name);
  assert.equal(digest(squares(sim)), map, `${name}: map of buildings`);
}

for (const [title, section] of [
  ['every research ends as in the original', 'ends'],
  ['Mauerausbau meets sites, repairs, damage and removals as in the original', 'sites'],
  ['a research without Universalgenie ends as in the original', 'genie'],
] as const) {
  test(title, { skip }, () => {
    const shots = readShotTables(readFileSync(exe));
    for (const run of golden[section]) replay(shots, run);
  });
}

test('a shot around the upgrade of its weapon flies as in the original', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  for (const run of golden.shots) replay(shots, run, true);
});

test('shots hit walls after Mauerausbau as in the original', { skip }, () => {
  const shots = readShotTables(readFileSync(exe));
  for (const hits of golden.hits) {
    replayHits(golden, shots, hits, (sim) => {
      permit(sim);
      sim.clock = 1000;
      for (const owner of sim.castles.keys()) assert.equal(giveOrder(sim, owner, { k: 'research', id: WALLS }), undefined);
      sim.clock += 1;
      for (let n = 0; n < researchTicks(WALLS) + 20; n++) tickSim(sim);
      // Nobody has moved in at the emulated castles; people who lose their home draw random numbers.
      for (const castle of sim.castles) castle.wealth.people = 0;
      assert.equal(sim.castles.every((c) => c.cells.every((cell) => cell === undefined || (cell.type > 5 && cell.type !== 12))), true);
    });
  }
});

test('a research that is given up pays back half of its price', { skip }, () => {
  const sim = scene(golden, readShotTables(readFileSync(exe)), 1, golden.ends[0]!.cells);
  permit(sim);
  const castle = sim.castles[0]!;
  assert.equal(giveOrder(sim, 0, { k: 'research', id: WALLS }), undefined);
  assert.deepEqual([castle.wealth.gold, spendable(castle)], [50000, 50000 - 700]);
  tickSim(sim);
  tickSim(sim);
  assert.deepEqual([castle.wealth.gold, spendable(castle)], [50000 - 700, 50000 - 700]);
  cancelResearch(sim, 0, true);
  tickSim(sim);
  tickSim(sim);
  assert.deepEqual([castle.wealth.gold, castle.researching, castle.research], [50000 - 350, 0, 0]);
  assert.equal(giveOrder(sim, 0, { k: 'research', id: WALLS }), undefined);
});
