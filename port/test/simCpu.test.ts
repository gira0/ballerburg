import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { FIRST_RESEARCH, RESEARCH_COST } from '../src/cpuPlannerTables.js';
import { indexOf, isTarget, ownerOf } from '../src/cpuTargets.js';
import { fullDurability } from '../src/damage.js';
import { readShotTables, type ShotTables } from '../src/shotPhysics.js';
import { castleBox, freePlayRules } from '../src/sim/cpuState.js';
import { hashSim } from '../src/sim/hash.js';
import { giveOrder, spendable } from '../src/sim/orders.js';
import { researchTicks } from '../src/sim/research.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { TYPE_FARM, TYPE_PALACE, WEAPON_STATE, addZeppelin, type CastleSetup, type Sim, type SimEvent } from '../src/sim/state.js';
import { RELOAD, of } from '../src/sim/tables.js';

// Synthetic terrain and shots only (flat ground, no game bytes).
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const INVENTOR = 0x1a;
const TREBUCHET = 0x26;
const STONE_WALLS = 0x5b;
const CANNON_RESEARCH = 0x5d;
const FARMS: CastleSetup['pieces'] = [[TYPE_FARM, 4, 9], [TYPE_FARM, 4, 12], [TYPE_FARM, 4, 15]];
const PIECES: CastleSetup['pieces'] = [
  [TYPE_PALACE, 12, 8], [INVENTOR, 4, 4], ...FARMS, [0, 20, 6], [0x22, 20, 6], [12, 20, 10], [0x2e, 20, 10], [TREBUCHET, 20, 14],
];

function match(o: { cpu?: number; gold?: number; action?: boolean; seed?: number; setup?: Partial<CastleSetup> } = {}): Sim {
  const castle = (col: number, level: number): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces: PIECES, level, kind: level > 0 ? 1 : 0, gold: o.gold ?? 1500, income: 60, tax: 40,
    people: 30, weaponCap: 4, ...o.setup,
  });
  return createSim([castle(-20, 0), castle(12, o.cpu ?? 0)], {
    terrain, shots, gravity: 34, rules: { action: o.action ?? false, buildingLimit: 200 },
  }, o.seed ?? 1);
}
function run(sim: Sim, ticks: number): SimEvent[] {
  const events: SimEvent[] = [];
  for (let i = 0; i < ticks; i++) {
    tickSim(sim);
    events.push(...sim.events.splice(0));
  }
  return events;
}
const typesOf = (list: readonly ({ type: number } | undefined)[]): (number | undefined)[] => list.map((x) => x?.type);

test('research costs gold, takes its time and improves what stands', () => {
  const sim = match();
  const castle = sim.castles[0]!;
  const [wall, tower] = [castle.cells[5]!, castle.cells[6]!];
  const shape = wall.type;
  assert.equal(giveOrder(sim, 0, { k: 'research', id: STONE_WALLS }), undefined);
  assert.equal(spendable(castle), 1500 - RESEARCH_COST[STONE_WALLS - FIRST_RESEARCH]!);
  assert.equal(giveOrder(sim, 0, { k: 'research', id: CANNON_RESEARCH }), 'busy');
  assert.equal(castle.researching, 0, 'other castles see it from the start tick on (0x409b71)');
  const events = run(sim, 2);
  assert.equal(castle.researching, STONE_WALLS);
  events.push(...run(sim, researchTicks(STONE_WALLS) - 1));
  assert.deepEqual(events.filter((e) => e.kind === 'researched'), []);
  assert.deepEqual(run(sim, 1).filter((e) => e.kind === 'researched'), [{ kind: 'researched', side: 0, id: STONE_WALLS }]);
  assert.equal(castle.researching, 0);
  assert.equal(giveOrder(sim, 0, { k: 'research', id: STONE_WALLS }), 'known');
  run(sim, 1);
  assert.deepEqual([wall.type, wall.durability], [shape + 6, fullDurability(6)]);
  assert.deepEqual([tower.type, tower.durability], [13, fullDurability(13)]);
  assert.equal(castle.rules.buildings & 0x3f, 0, 'the old walls can no longer be built');
  const enemy = sim.castles[1]!;
  assert.ok(enemy.cells[5]!.type < 6 && enemy.cells[6]!.type === 12, 'the enemy keeps his');
});

test('a better weapon has to load from the start', () => {
  const sim = match();
  const castle = sim.castles[0]!;
  assert.equal(giveOrder(sim, 0, { k: 'research', id: CANNON_RESEARCH }), undefined);
  run(sim, researchTicks(CANNON_RESEARCH) + 3);
  assert.deepEqual(typesOf(castle.weapons), [0x22, 0x2f, TREBUCHET]);
  const cannon = castle.weapons[1]!;
  assert.equal(cannon.state, WEAPON_STATE.reloading);
  assert.ok(cannon.countdown > of(RELOAD, 0x2f) * 16 - 3);
});

test('research is refused without a finished Erfinder, without gold, in Action and when the level has it not', () => {
  const order = { k: 'research', id: CANNON_RESEARCH } as const;
  assert.equal(giveOrder(match({ setup: { pieces: PIECES.filter(([type]) => type !== INVENTOR) } }), 0, order), 'missing');
  assert.equal(giveOrder(match({ gold: 10 }), 0, order), 'gold');
  assert.equal(giveOrder(match({ action: true }), 0, order), 'mode');
  const strict = match();
  strict.castles[0]!.rules.research &= ~1;
  assert.equal(giveOrder(strict, 0, { k: 'research', id: 0x5a }), 'mode');
  assert.equal(giveOrder(match(), 0, { k: 'research', id: 0x59 }), 'unknown type');
  assert.equal(giveOrder(match(), 0, { k: 'research', id: 0x6e }), 'unknown type');
  assert.notEqual(giveOrder(match(), 0, { k: 'research', id: 91.5 }), undefined);
});

test('a research ends without result when the Erfinder is gone', () => {
  const sim = match();
  const castle = sim.castles[0]!;
  giveOrder(sim, 0, { k: 'research', id: CANNON_RESEARCH });
  run(sim, 10);
  assert.equal(giveOrder(sim, 0, { k: 'demolish', cell: typesOf(castle.cells).indexOf(INVENTOR) }), undefined);
  const events = run(sim, researchTicks(CANNON_RESEARCH) + 10);
  assert.ok(events.every((e) => e.kind !== 'researched'));
  assert.deepEqual([castle.researching, castle.research], [0, 0]);
  assert.equal(castle.weapons[1]!.type, 0x2e);
});

test('research on both sides gives the same hashes twice', () => {
  const hashes = (): number[] => {
    const sim = match({ cpu: 8 });
    giveOrder(sim, 0, { k: 'research', id: CANNON_RESEARCH });
    return Array.from({ length: 4000 }, () => {
      run(sim, 1);
      return hashSim(sim);
    });
  };
  assert.deepEqual(hashes(), hashes());
});

test('a computer castle buys, builds, repairs and researches, and its pots always add up to its gold', () => {
  const sim = match({ cpu: 8, setup: { income: 200 } });
  const castle = sim.castles[1]!;
  const seen = new Set<string>();
  for (let t = 0; t < 12000 && !sim.over; t++) {
    if (t === 2000) castle.cells[2]!.durability -= 20;
    for (const e of run(sim, 1)) {
      if (!('side' in e) || e.side !== 1) continue;
      seen.add(e.kind === 'built' ? (e.type >= 0x22 ? 'bought' : 'built') : e.kind);
    }
    assert.equal(castle.wealth.pots.reduce((a, b) => a + b, 0), castle.wealth.gold, `tick ${t}`);
    assert.ok(castle.wealth.gold >= 0);
  }
  for (const kind of ['bought', 'built', 'repaired', 'researched', 'launch']) assert.ok(seen.has(kind), kind);
  assert.ok(castle.liveWeapons <= castle.weaponCap);
});

test('in Action a computer castle only shoots', () => {
  const sim = match({ cpu: 8, action: true, gold: 5000 });
  sim.castles[1]!.cells[2]!.durability -= 20;
  const mine = run(sim, 4000).filter((e) => 'side' in e && e.side === 1).map((e) => e.kind);
  assert.ok(mine.includes('launch'));
  assert.ok(!mine.includes('built') && !mine.includes('repaired') && !mine.includes('researched'));
});

test('every aimed weapon has a cell of the enemy as target, and a fallen cell leaves the list', () => {
  const sim = match({ cpu: 8 });
  const [enemy, castle] = sim.castles as [Sim['castles'][number], Sim['castles'][number]];
  run(sim, 400);
  const aimed = castle.weapons.filter((w) => w !== undefined && isTarget(w.target));
  assert.ok(aimed.length > 0);
  for (const w of aimed) {
    assert.equal(ownerOf(w!.target), 0);
    assert.ok(enemy.cells[indexOf(w!.target)] !== undefined);
  }
  const listed = castle.cpu.targets.list.filter(({ ref }) => isTarget(ref)).map(({ ref }) => indexOf(ref));
  const cell = listed.find((i) => enemy.cells[i]!.type !== TYPE_PALACE)!;
  assert.notEqual(cell, undefined);
  giveOrder(sim, 0, { k: 'demolish', cell });
  run(sim, 2);
  assert.equal(enemy.cells[cell], undefined);
  assert.ok(castle.cpu.targets.list.every(({ ref }) => indexOf(ref) !== cell));
});

test('castles know which way leads away from the others, and remember their walls and towers', () => {
  const sim = match();
  const [left, right] = sim.castles;
  // Away from the other castle is -x (6) for the left one and +x (2) for the right one.
  assert.deepEqual([left!.cpu.directions, right!.cpu.directions], [6 << 4, 2]);
  assert.deepEqual([0, 1, 2, 3].map((type) => castleBox({ col: 1, row: 2, type })), [
    [0x400, 0x2400, -0x2000, -0x801], [-0x1400, 0x3ff, -0x2800, -0x801],
    [-0x1c00, 0x3ff, -0x800, 0xfff], [0x400, 0x1bff, -0x800, 0x17ff],
  ]);
  assert.deepEqual([left!.cpu.marks[20 * 24 + 6], left!.cpu.marks[20 * 24 + 10], left!.cpu.marks[0]], [1, 2, 0]);
});

test('the rules of a free match give each queen her weapon, and all of them the zeppelin', () => {
  const weapons = [0, 1, 2, 3].map((side) => freePlayRules(side, true).rules.weapons);
  assert.deepEqual(weapons, [0xe661c, 0xe6e0c, 0xee60c, 0xf660c]);
  assert.deepEqual([0, 1, 2, 3].map((side) => freePlayRules(side, true).research), [0xf3408, 0xf1c08, 0xf5408, 0xf9408]);
  assert.deepEqual([0, 1, 2, 3].map((side) => freePlayRules(side).rules.research), [0xf377f, 0xf1f7f, 0xf577f, 0xf977f]);
});

const exe = fileURLToPath(new URL('../../../extracted/exe/Ballerburg.exe', import.meta.url)); // dist/test/ -> repository root

test('computer castles bomb each other with zeppelins and shoot them down, with the same hashes twice', { skip: !existsSync(exe) }, () => {
  const POWDER_MILL = 0x15, ZEPPELIN = 0x34, FEUERBALLISTA = 0x2c, BOMB = 0x39;
  const real = readShotTables(readFileSync(exe));
  const play = () => {
    const castle = (col: number, level: number): CastleSetup => ({
      start: { col, row: 0, type: 0 }, level, kind: 1, gold: 60000, income: 60, tax: 40, people: 100, weaponCap: 9,
      pieces: [[TYPE_PALACE, 12, 8], ...FARMS, [POWDER_MILL, 4, 4], [12, 20, 10], [FEUERBALLISTA, 20, 10], [12, 20, 14], [FEUERBALLISTA, 20, 14]],
    });
    const sim = createSim([castle(-20, 10), castle(12, 8)], {
      terrain, shots: real, gravity: 34, rules: { action: false, buildingLimit: 200 },
    }, 3);
    const seen = { loads: 0, bombs: 0, bombed: 0, bolts: 0, struck: 0, down: 0 };
    const hashes: number[] = [];
    let flying = 0;
    for (let i = 0; i < 12000; i++) {
      for (const c of sim.castles) {
        const palace = c.cells.find((x) => x?.type === TYPE_PALACE)!;
        palace.durability = Math.max(palace.durability, 100); // the match must go on
        if (i % 2000 === 0 && !c.weapons.some((w) => w?.flight)) addZeppelin(c, terrain);
      }
      const loaded = sim.castles.map((c) => c.weapons.some((w) => w?.flight?.loaded));
      for (const e of run(sim, 1)) {
        if (e.kind === 'launch') seen[e.type === ZEPPELIN ? 'bombs' : 'bolts'] += Number([ZEPPELIN, FEUERBALLISTA].includes(e.type));
        if (e.kind === 'landed' && e.type === BOMB && e.blast.some((h) => h.target !== e.side)) seen.bombed += 1;
        if (e.kind === 'landed' && e.end === 'air') seen.struck += 1;
      }
      sim.castles.forEach((c, k) => { if (!loaded[k] && c.weapons.some((w) => w?.flight?.loaded)) seen.loads += 1; });
      const now = sim.castles.flatMap((c) => c.weapons).filter((w) => w?.flight).length;
      if (now < flying) seen.down += flying - now;
      flying = now;
      if (i % 64 === 0) hashes.push(hashSim(sim));
    }
    return { seen, hashes };
  };
  const first = play();
  const { seen } = first;
  assert.ok(Object.values(seen).every((n) => n > 0) && seen.bombs <= seen.loads && seen.down <= seen.struck, JSON.stringify(seen));
  assert.deepEqual(play().hashes, first.hashes);
});
