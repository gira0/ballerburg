import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { buildTicks } from '../src/construction.js';
import { fullDurability } from '../src/damage.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { freePlayRules } from '../src/sim/cpuState.js';
import { hashSim } from '../src/sim/hash.js';
import { giveOrder, price, spendable, type Order } from '../src/sim/orders.js';
import { createSim, incomeOf, tickSim } from '../src/sim/sim.js';
import { TYPE_FARM, TYPE_PALACE, TYPE_TREASURY, WEAPON_STATE, type CastleSetup, type Sim } from '../src/sim/state.js';
import { windTable, type WindSetting } from '../src/sim/wind.js';
import { box } from './boxFaces.js';

// Synthetic terrain and shots only (flat ground, no game bytes).
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const MAGE = 27;
const CANNON = 0x2f;
const TREBUCHET = 0x26;
const PIECES: CastleSetup['pieces'] = [
  [TYPE_PALACE, 12, 8], [MAGE, 4, 4], [TYPE_FARM, 4, 9], [TYPE_FARM, 4, 12], [TYPE_FARM, 4, 15], [12, 20, 10], [CANNON, 20, 10],
  [TREBUCHET, 20, 14],
];

function match(o: { cpu?: number; seed?: number; gold?: number; setup?: Partial<CastleSetup> } = {}): Sim {
  const castle = (col: number, level: number): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces: PIECES, level, kind: level > 0 ? 1 : 0, gold: o.gold ?? 1500, income: 12, tax: 40,
    people: 30, weaponCap: 3, ...o.setup,
  });
  return createSim([castle(-20, 0), castle(12, o.cpu ?? 0)], {
    terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 },
  }, o.seed ?? 1);
}
const run = (sim: Sim, ticks: number): void => { for (let i = 0; i < ticks; i++) tickSim(sim); };
const cellOf = (sim: Sim, type: number, side = 0) => sim.castles[side]!.cells.find((c) => c?.type === type)!;

/** A script that uses the queue for everything at once: building, buying, repair, firing and tearing down. */
const SCRIPT: Readonly<Record<number, Order>> = {
  0: { k: 'build', type: 0, b: 0, c: 0 },
  3: { k: 'aim', slot: 0, heading: 100, elevation: 22, power: 60 },
  90: { k: 'demolish', cell: 1 },
  200: { k: 'fire', slot: 1 },
  300: { k: 'build', type: 0x22, b: 0, c: 4 },
  500: { k: 'repair', cell: 2 },
  900: { k: 'dismiss', slot: 0 },
};
function scripted(seed: number, script = SCRIPT): number[] {
  const sim = match({ cpu: 8, seed, gold: 5000 });
  const hashes = [];
  for (let t = 0; t < 1200; t++) {
    if (t === 400) sim.castles[0]!.cells[2]!.durability -= 5;
    const order = script[t];
    if (order) giveOrder(sim, 0, order);
    tickSim(sim);
    hashes.push(hashSim(sim));
  }
  return hashes;
}

test('the same seed and orders give the same state hash on every tick', () => {
  const first = scripted(5);
  assert.deepEqual(scripted(5), first);
  assert.equal(new Set(first).size, first.length, 'every tick changes the state');
});

test('another seed or one other order gives other hashes', () => {
  const first = scripted(5);
  // Every launch seeds the random numbers with the tick, as in the game, so later ticks may agree again.
  assert.notEqual(scripted(6)[0], first[0]);
  const other = scripted(5, { ...SCRIPT, 200: { k: 'aim', slot: 1, heading: 1, elevation: 38, power: 9 } });
  assert.deepEqual(other.slice(0, 200), first.slice(0, 200));
  assert.ok(other.slice(200).every((h, i) => h !== first[200 + i]));
});

test('the hash refuses fractions, which could differ between machines', () => {
  const sim = match();
  sim.castles[0]!.wealth.gold = 0.5;
  assert.throws(() => hashSim(sim), /integer/);
});

test('a building starts on the next tick and is finished after its build time', () => {
  const sim = match();
  const { finished, building } = sim.castles[0]!;
  assert.equal(giveOrder(sim, 0, { k: 'build', type: TYPE_TREASURY, b: 0, c: 0 }), undefined);
  const { wealth } = sim.castles[0]!;
  assert.deepEqual([wealth.gold, spendable(sim.castles[0]!)], [1500, 1500 - price(TYPE_TREASURY)!], 'the price is reserved');
  assert.equal(giveOrder(sim, 0, { k: 'build', type: 0, b: 0, c: 0 }), 'no place', 'the place is taken at once');
  run(sim, 2);
  assert.deepEqual([wealth.gold, wealth.account], [1500 - price(TYPE_TREASURY)! + incomeOf(sim.castles[0]!), 0], 'and paid at the start');
  const site = cellOf(sim, TYPE_TREASURY);
  assert.ok(site.construction && site.durability < 5);
  assert.equal(giveOrder(sim, 0, { k: 'repair', cell: sim.castles[0]!.cells.indexOf(site) }), 'busy');
  run(sim, buildTicks(TYPE_TREASURY));
  assert.equal(site.construction, undefined);
  assert.equal(site.durability, fullDurability(TYPE_TREASURY));
  assert.ok(finished.some((n) => n > 0) && building.every((n) => n === 0));
});

test('a repair is paid at once and gives one point every 16 ticks', () => {
  const sim = match();
  const cell = cellOf(sim, MAGE);
  cell.durability -= 10;
  const index = sim.castles[0]!.cells.indexOf(cell);
  assert.equal(giveOrder(sim, 0, { k: 'repair', cell: index }), undefined);
  assert.ok(sim.castles[0]!.wealth.gold < 1500);
  assert.equal(giveOrder(sim, 0, { k: 'repair', cell: index }), 'busy');
  run(sim, 2 + 5 * 16);
  assert.equal(cell.durability, 64 - 5);
  run(sim, 5 * 16);
  assert.equal(cell.durability, 64);
  assert.equal(giveOrder(sim, 0, { k: 'repair', cell: index }), 'intact');
});

test('weapons are bought up to the limit, small ones only on a wall or tower without a weapon', () => {
  const sim = match({ gold: 2000 });
  assert.equal(giveOrder(sim, 0, { k: 'build', type: CANNON, b: 20, c: 10 }), 'no place');
  assert.equal(giveOrder(sim, 0, { k: 'build', type: CANNON, b: 0, c: 0 }), 'no place');
  assert.equal(giveOrder(sim, 0, { k: 'build', type: 0x22, b: 0, c: 0 }), undefined);
  assert.equal(giveOrder(sim, 0, { k: 'build', type: 0x22, b: 0, c: 4 }), 'limit', 'a weapon on order counts');
  run(sim, 2);
  assert.equal(sim.castles[0]!.liveWeapons, 3);
});

test('a shot costs gold, reloads, and its balls come down one after the other', () => {
  const sim = match();
  const w = sim.castles[0]!.weapons[1]!;
  // Straight ahead along +x: the heading of the first weapon already points to the other castle.
  assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 1 }), undefined);
  assert.equal(w.state, WEAPON_STATE.firing);
  assert.ok(sim.castles[0]!.wealth.gold < 1500);
  assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 1 }), 'reloading');
  run(sim, 8);
  assert.equal(w.state, WEAPON_STATE.reloading);
  while (sim.actions.length > 0) tickSim(sim);
  const landed = sim.events.filter((e) => e.kind === 'landed');
  assert.equal(landed.length, 5, 'a Trebuchet throws five stones');
});

/** A match whose buildings can be struck; the shots of the first castle fly low to the right. */
function siege(wind?: WindSetting): Sim {
  const sim = match({ gold: 5000 });
  Object.assign(sim.inputs, {
    shots: { ...shots, faces: () => box(200, 5000) }, ...(wind && { wind: windTable(3, wind) }),
  });
  return sim;
}
const landings = (sim: Sim) => sim.events.flatMap((e) => (e.kind === 'landed' ? [e] : []));

test('a shot strikes its own castle too when a building is in the way, and not the block it stands on', () => {
  const sim = siege();
  // A tower right in front of the cannon.
  assert.equal(giveOrder(sim, 0, { k: 'build', type: 0, b: 23, c: 10 }), undefined);
  run(sim, buildTicks(0) + 2);
  assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 0 }), undefined);
  while (landings(sim).length === 0) tickSim(sim);
  const [{ hit, end }] = landings(sim) as [ReturnType<typeof landings>[0]];
  assert.equal(end, 'castle');
  assert.equal(hit?.target, 0);
  assert.equal(hit.size, 256, 'the tower, not the block of 512 units under the cannon');
});

test('fires, wind and the heights of the squares belong to the state hash', () => {
  const sim = siege();
  const before = hashSim(sim);
  sim.fires.push({ x: 0, z: 0, kind: 0, left: 600 });
  const burning = hashSim(sim);
  sim.magic.weather.wind = [1, 0];
  const windy = hashSim(sim);
  sim.castles[1]!.tops[0] = 5;
  assert.equal(new Set([before, burning, windy, hashSim(sim)]).size, 4);
});

test('wind moves the place where a shot comes down', () => {
  const place = (wind?: WindSetting) => {
    const sim = siege(wind);
    Object.assign(sim.inputs.shots, { drag: () => ({ num: 90, den: 40 }) });
    assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 0 }), undefined);
    while (landings(sim).length === 0) tickSim(sim);
    return landings(sim)[0]!.at;
  };
  const calm = place();
  assert.deepEqual(place({ strength: 0, change: 5 }), calm);
  // Without changes the wind blows along +x.
  assert.ok(place({ strength: 8, change: 0 })[0] > calm[0]);
});

test('a removed weapon does not fire: its launch leaves the queue with it', () => {
  const sim = match();
  assert.equal(giveOrder(sim, 0, { k: 'dismiss', slot: 1 }), undefined);
  assert.equal(giveOrder(sim, 0, { k: 'dismiss', slot: 1 }), 'busy');
  run(sim, 2);
  assert.equal(sim.castles[0]!.weapons[1], undefined);
  assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 1 }), 'missing');
});

test('income comes every 32 ticks; without a Schatzkammer a castle keeps 2000 gold', () => {
  const sim = match({ gold: 1000 });
  const castle = sim.castles[0]!;
  const income = incomeOf(castle);
  assert.equal(income, 6 + Math.trunc((30 * 12 * 40) / 800));
  run(sim, 33);
  assert.equal(castle.wealth.gold, 1000 + 2 * income);
  run(sim, 32 * 100);
  assert.equal(castle.wealth.gold, 2000);
  const rich = match({ gold: 3000, setup: { pieces: [...PIECES, [TYPE_TREASURY, 0, 0]] } });
  run(rich, 33);
  assert.equal(rich.castles[0]!.wealth.gold, 3000 + 2 * income);
});

test('a computer castle fires by itself; one with fewer than three farms does not', () => {
  const launches = (sim: Sim): number => sim.events.filter((e) => e.kind === 'launch' && e.side === 1).length;
  const sim = match({ cpu: 8 });
  run(sim, 3000);
  assert.ok(launches(sim) > 3);
  // It may build nothing, or it would soon have its three farms.
  const rules = { ...freePlayRules(1).rules, buildings: 0 };
  const poor = match({ cpu: 8, setup: { rules, pieces: PIECES.filter(([type], i) => type !== TYPE_FARM || i > 2) } });
  run(poor, 3000);
  assert.equal(launches(poor), 0);
});

test('orders with wrong fields are refused and change nothing', () => {
  const sim = match();
  const before = hashSim(sim);
  const bad: unknown[] = [
    null, 7, 'fire', {}, { k: 'toString' }, { k: 'fire' }, { k: 'fire', slot: '0' }, { k: 'fire', slot: 0.5 }, { k: 'fire', slot: 99 },
    { k: 'fire', slot: -1 }, { k: 'build', type: 0, b: -1, c: 0 }, { k: 'build', type: 0, b: 31.5, c: 0 }, { k: 'build', type: 0, b: 32, c: 0 },
    { k: 'build', type: TYPE_PALACE, b: 0, c: 0 }, { k: 'build', type: 999, b: 0, c: 0 }, { k: 'repair', cell: 200 }, { k: 'demolish', cell: -1 },
    { k: 'aim', slot: 0, heading: 720, elevation: 22, power: 9 }, { k: 'aim', slot: 0, heading: 1, elevation: 23, power: 9 },
    { k: 'aim', slot: 0, heading: 1, elevation: 22, power: 256 },
  ];
  for (const order of bad) assert.notEqual(giveOrder(sim, 0, order), undefined, JSON.stringify(order));
  assert.equal(giveOrder(sim, 5, { k: 'fire', slot: 0 }), 'lost');
  assert.equal(hashSim(sim), before);
});

test('an order sets from which damage on and down to how much gold the Steinmetz repairs by himself', () => {
  const MASON = 20;
  const after = (threshold: number, keep: number): number => {
    const sim = match({ setup: { pieces: [...PIECES, [MASON, 8, 4]] } });
    const palace = cellOf(sim, TYPE_PALACE);
    palace.durability -= 40; // a fifth
    assert.equal(giveOrder(sim, 0, { k: 'autoRepair', threshold, keep }), undefined);
    run(sim, 400);
    return palace.durability;
  };
  const full = fullDurability(TYPE_PALACE);
  assert.equal(after(100, 5), full);
  assert.equal(after(80, 5), full);
  assert.equal(after(75, 5), full - 40, 'less than 25 percent of damage');
  assert.equal(after(100, 20), full - 40, 'the castle has less than 2000 gold');
  for (const [threshold, keep] of [[101, 5], [-5, 5], [52, 5], [100, 100], [100, -1]]) {
    assert.equal(giveOrder(match(), 0, { k: 'autoRepair', threshold, keep }), 'malformed');
  }
});

// The repair window's priorities (P8.3t; repairWindow.ts).
const withMason = () => match({ setup: { pieces: [...PIECES, [20, 8, 4]] } });
const order = (palace: number) => ({ k: 'priorities', palace, walls: 1, farms: 1, others: 1, weapons: 1 });

test('the priorities are an order: they change the hash, and row 0 stops the palace\'s repair', () => {
  const after = (palace: number): number => {
    const sim = withMason();
    const cell = cellOf(sim, TYPE_PALACE);
    cell.durability -= 40;
    const before = hashSim(sim);
    assert.equal(giveOrder(sim, 0, order(palace)), undefined);
    assert.notEqual(hashSim(sim), before);
    run(sim, 400);
    return cell.durability;
  };
  assert.equal(after(3), fullDurability(TYPE_PALACE));
  assert.equal(after(0), fullDurability(TYPE_PALACE) - 40);
});

test('an order with a value the window cannot set is refused', () => {
  const sim = withMason();
  const before = hashSim(sim);
  for (const bad of [order(4), order(-1), order(1.5), { k: 'priorities', palace: 1 }]) {
    assert.equal(giveOrder(sim, 0, bad), 'malformed');
  }
  assert.equal(hashSim(sim), before);
});
