import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { fullDurability } from '../src/damage.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { orderInMatch, newMatch } from '../src/match.js';
import { removeCell } from '../src/removal.js';
import { hashSim } from '../src/sim/hash.js';
import { CELL_HEIGHT, SPLASH, shieldHit } from '../src/sim/magic.js';
import { giveOrder } from '../src/sim/orders.js';
import { createSim, incomeOf, tickSim } from '../src/sim/sim.js';
import { TYPE_FARM, TYPE_PALACE, type CastleSetup, type Sim, type SimEvent } from '../src/sim/state.js';
import { TYPE_ROCKET_BALL } from '../src/sim/tables.js';
import { Queen, SPELL, SPELLS, researchPool, drawResearch, spellInfo, type SpellId } from '../src/spells.js';

// Synthetic terrain and shots only (flat ground, no game bytes).
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const MAGE = 0x1b;
const WALL = 12;
const CRATER = 0x10;
const CANNON = 0x2f;
const TREBUCHET = 0x26;
const PIECES: CastleSetup['pieces'] = [
  [TYPE_PALACE, 12, 8], [MAGE, 4, 4], [TYPE_FARM, 4, 9], [TYPE_FARM, 4, 12], [TYPE_FARM, 4, 15], [WALL, 20, 10], [CANNON, 20, 10],
  [TREBUCHET, 20, 14],
];
const rules = { action: false, buildingLimit: 200 };

function match(setup: [Partial<CastleSetup>, Partial<CastleSetup>] = [{}, {}], seed = 1, stagedSpells = false): Sim {
  const castle = (col: number, o: Partial<CastleSetup>): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces: PIECES, level: 0, kind: 0, gold: 1900, income: 12, tax: 40, people: 30,
    weaponCap: 3, ...o,
  });
  const sim = createSim([castle(-20, setup[0]), castle(12, setup[1])],
    { terrain, shots, gravity: 34, rules: { ...rules, stagedSpells } }, seed);
  run(sim, 16); // no magic in the first second (0x48248x: seconds <= delay * 10)
  return sim;
}
/** Aims that bring both weapons of castle 0 down on castle 1. */
const CANNON_AIM = { slot: 0, heading: 541, elevation: 22, power: 21 };
const TREBUCHET_AIM = { slot: 1, heading: 544, elevation: 38, power: 180 };

const run = (sim: Sim, ticks: number): void => { for (let i = 0; i < ticks; i++) tickSim(sim); };
const magic = (sim: Sim, side: number) => sim.magic.players[side]!;
const cellOf = (sim: Sim, side: number, type: number) => sim.castles[side]!.cells.find((c) => c?.type === type)!;
const craters = (sim: Sim, side: number) => sim.castles[side]!.cells.filter((c) => c?.type === CRATER);
const health = (sim: Sim, side: number): number => sim.castles[side]!.cells.reduce((sum, c) => sum + (c?.durability ?? 0), 0);
const known = (sim: Sim, side: number, id: SpellId): boolean => (magic(sim, side).magician.known & (1 << (id - 0x6e))) !== 0;
/** A castle that may learn the queen's own spell at once: its level allows nothing but Regen besides. */
const queenOnly = (queen: number): Partial<CastleSetup> => ({ queen, spells: 0x4 | (1 << (12 + queen)) });
const RESEARCH_TICKS = 31 * 16;

/** Learn (Regen is known from the start) and cast through orders, then run until the spell has started. */
function cast(sim: Sim, side: number, id: SpellId, target = 1 - side): void {
  if (!known(sim, side, id)) {
    const spell = spellInfo(id).queen === undefined ? id : undefined;
    assert.equal(giveOrder(sim, side, { k: 'learn', ...(spell !== undefined && { spell }) }), undefined);
    run(sim, RESEARCH_TICKS);
    assert.ok(known(sim, side, id), `${spellInfo(id).name} learnt`);
  }
  assert.equal(giveOrder(sim, side, { k: 'cast', spell: id, target }), undefined, spellInfo(id).name);
  run(sim, 0x40 + 2);
  assert.equal(magic(sim, side).activeSpells, 1);
}
const toEnd = (sim: Sim, id: SpellId): void => {
  run(sim, spellInfo(id).ticks);
  assert.ok(sim.magic.players.every((p) => p.activeSpells === 0));
};
/** Lay a weapon of castle 0, fire it and run until all its balls are down. */
function shoot(sim: Sim, aim: typeof CANNON_AIM): Extract<SimEvent, { kind: 'landed' }>[] {
  const side = 0, { slot } = aim;
  assert.equal(giveOrder(sim, side, { k: 'aim', ...aim }), undefined);
  run(sim, 64);
  sim.events = [];
  assert.equal(giveOrder(sim, side, { k: 'fire', slot }), undefined);
  run(sim, 2);
  while (sim.actions.some((a) => a.state === 6 || a.state === 10)) tickSim(sim);
  return sim.events.filter((e) => e.kind === 'landed');
}

test('research: 30 seconds, one at a time, free, and lost with the tower', () => {
  const sim = match();
  const { wealth } = sim.castles[0]!;
  const before = wealth.gold;
  assert.equal(giveOrder(sim, 0, { k: 'learn' }), undefined);
  assert.equal(wealth.gold, before);
  assert.equal(giveOrder(sim, 0, { k: 'learn' }), 'researching');
  assert.equal(giveOrder(sim, 0, { k: 'cast', spell: SPELL.RAIN, target: 0 }), 'researching');
  run(sim, 28 * 16);
  assert.equal(magic(sim, 0).magician.known, 4);
  run(sim, 3 * 16);
  assert.equal(magic(sim, 0).magician.known.toString(2).replaceAll('0', '').length, 2, 'Regen and the drawn one');
  assert.ok(sim.events.some((e) => e.kind === 'magic' && e.what === 'learnt' && e.side === 0));

  assert.equal(giveOrder(sim, 0, { k: 'learn' }), undefined);
  removeCell(sim, 0, sim.castles[0]!.cells.indexOf(cellOf(sim, 0, MAGE)), false);
  run(sim, 32 * 16);
  assert.equal(magic(sim, 0).magician.research, 0);
  assert.equal(magic(sim, 0).magician.spell, 0);
  assert.equal(giveOrder(sim, 0, { k: 'learn' }), 'no tower');
});

test('the draw: three basic spells, then the queen\'s own; in two steps from chapter 5 on', () => {
  const sim = match([{ queen: Queen.ICE }, {}]);
  for (let i = 0; i < 4; i++) {
    assert.equal(giveOrder(sim, 0, { k: 'learn' }), undefined);
    run(sim, RESEARCH_TICKS);
  }
  const bits = magic(sim, 0).magician.known;
  assert.equal(bits >> 12, 1 << Queen.ICE);
  assert.equal((bits & 0xfff).toString(2).replaceAll('0', '').length, 4);
  assert.equal(bits & 0xc80, 0, 'no spell without a name');
  assert.equal(giveOrder(sim, 0, { k: 'learn' }), 'nothing to learn');

  const rules5 = { allowed: 0x137f, staged: true };
  const p = magic(match(), 0);
  assert.equal(researchPool(p, rules5), 0x4b, 'Schutz, Metall, Nebel, Sturm');
  p.magician.known = 0x5;
  assert.equal(researchPool(p, rules5), 0x330, 'Blitz, Gewitter, Erdbeben, Pesthauch');
  for (let draw = 0, r = 0; draw < 12; draw++) assert.ok((0x330 & (1 << (drawResearch(0x330, () => r++ * 7) - 0x6e))) !== 0);
  const staged = match([{}, {}], 1, true);
  assert.equal(giveOrder(staged, 0, { k: 'learn', spell: SPELL.LIGHTNING }), 'not offered');
  const m = newMatch({ chapter: 5, level: 1, terrain, shots, gravity: 34, seed: 1, castles: [
    { start: { col: -20, row: 0, type: 0 }, pieces: PIECES, level: 0, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 3 },
  ] });
  assert.equal(orderInMatch(m, 0, { k: 'learn', spell: SPELL.LIGHTNING }), 'not offered');
});

test('orders are refused without tower, spell, rest, gold, enemy or time', () => {
  const sim = match([{ magicDelay: 2 }, {}]);
  const order = (spell: number, target = 1) => giveOrder(sim, 0, { k: 'cast', spell, target });
  assert.equal(order(SPELL.RAIN), 'too early');
  run(sim, 48);
  assert.equal(order(0x75), 'unknown type');
  assert.equal(order(SPELL.FOG), 'unlearnt');
  assert.equal(giveOrder(sim, 0, { k: 'learn', spell: 7 }), 'unknown type');
  assert.equal(giveOrder(sim, 0, { k: 'cast', spell: SPELL.RAIN }), 'malformed');
  magic(sim, 0).magician.known |= 1 << (SPELL.LIGHTNING - 0x6e);
  assert.equal(order(SPELL.LIGHTNING, 0), 'bad target');
  assert.equal(order(SPELL.LIGHTNING, 7), 'bad target');
  sim.castles[0]!.wealth.gold = 100;
  assert.equal(order(SPELL.LIGHTNING), 'gold');
  sim.castles[0]!.wealth.gold = 1900;
  assert.equal(order(SPELL.RAIN), undefined);
  assert.equal(sim.castles[0]!.wealth.gold, 1900 - 300, 'paid with the order');
  assert.equal(order(SPELL.RAIN), 'resting');
  run(sim, 0x40 + 2);
  assert.equal(magic(sim, 0).magicSpent, 300);
  assert.ok(sim.castles[0]!.wealth.gold >= 1600, 'and only once');
  run(sim, 61 * 16);
  sim.castles[0]!.wealth.gold = 1900;
  assert.equal(order(SPELL.RAIN), undefined);
});

test('a computer castle pays a spell from its pots', () => {
  const sim = match([{}, { level: 5, kind: 1, income: 0, weaponCap: 0, pieces: PIECES.filter(([t]) => t !== TYPE_FARM) }]);
  run(sim, 20);
  const { wealth } = sim.castles[1]!;
  const [gold, pot] = [wealth.gold, wealth.pots[1] + wealth.pots[3]];
  cast(sim, 1, SPELL.RAIN);
  assert.equal(gold - wealth.gold, 300);
  assert.equal(pot - (wealth.pots[1] + wealth.pots[3]), 300, 'half from each of two pots');
});

test('Schutzzauber: catapult shots stop at the shield, the castle is not damaged', () => {
  const open = match();
  assert.ok(shoot(open, TREBUCHET_AIM).some((e) => e.hit !== undefined), 'without a shield the Trebuchet hits');
  const sim = match();
  cast(sim, 1, SPELL.SHIELD);
  assert.equal(magic(sim, 1).shield, 1);
  const full = health(sim, 1);
  const landed = shoot(sim, TREBUCHET_AIM);
  assert.ok(landed.some((e) => e.end === 'shield'));
  assert.ok(landed.every((e) => e.hit === undefined));
  assert.equal(health(sim, 1), full);
  toEnd(sim, SPELL.SHIELD);
  assert.equal(magic(sim, 1).shield, 0);
});

test('Metallschild: stops gun shots, and the balls of a rocket', () => {
  const open = match();
  assert.ok(shoot(open, CANNON_AIM).some((e) => e.hit !== undefined), 'without a shield the cannon hits');
  const sim = match();
  cast(sim, 1, SPELL.METAL_SHIELD);
  const palace = cellOf(sim, 1, TYPE_PALACE);
  const inside = [palace.x, sim.castles[1]!.ground, palace.z] as const;
  assert.ok(shieldHit(sim, 0, CANNON, inside, inside));
  assert.ok(shieldHit(sim, 0, TYPE_ROCKET_BALL, inside, inside));
  assert.equal(shieldHit(sim, 0, TREBUCHET, inside, inside), undefined);
  assert.equal(shieldHit(sim, 1, CANNON, inside, inside), undefined, 'own shots pass');
  const full = health(sim, 1);
  const landed = shoot(sim, CANNON_AIM);
  assert.ok(landed.some((e) => e.end === 'shield'));
  assert.equal(health(sim, 1), full);
  toEnd(sim, SPELL.METAL_SHIELD);
  assert.equal(magic(sim, 1).shield, 0);
});

test('Regenzauber: guns do not fire while it rains', () => {
  const sim = match();
  cast(sim, 0, SPELL.RAIN);
  run(sim, 0x40);
  assert.equal(sim.magic.weather.rain, 1);
  assert.ok(sim.events.some((e) => e.kind === 'extinguish'));
  assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 0 }), 'rain');
  assert.equal(giveOrder(sim, 1, { k: 'fire', slot: 0 }), 'rain');
  assert.equal(giveOrder(sim, 0, { k: 'fire', slot: 1 }), undefined, 'catapults still throw');
  run(sim, spellInfo(SPELL.RAIN).ticks);
  assert.equal(sim.magic.weather.rain, 0);
  assert.equal(giveOrder(sim, 1, { k: 'fire', slot: 0 }), undefined);
});

test('Nebel and Sturm change the weather and take it back', () => {
  const sim = match();
  cast(sim, 0, SPELL.FOG);
  assert.equal(sim.magic.weather.fog, true);
  toEnd(sim, SPELL.FOG);
  assert.equal(sim.magic.weather.fog, false);
  const storm = match();
  cast(storm, 0, SPELL.STORM);
  const [x, z] = storm.magic.weather.wind;
  assert.ok(Math.hypot(x, z) > 170 && Math.hypot(x, z) < 176);
  toEnd(storm, SPELL.STORM);
  assert.deepEqual(storm.magic.weather.wind, [0, 0]);
});

test('Blitz, Gewitter and Erdbeben damage the chosen enemy only', () => {
  for (const id of [SPELL.LIGHTNING, SPELL.THUNDERSTORM, SPELL.EARTHQUAKE]) {
    const sim = match();
    const [own, enemy] = [health(sim, 0), health(sim, 1)];
    cast(sim, 0, id);
    toEnd(sim, id);
    assert.equal(health(sim, 0), own, spellInfo(id).name);
    assert.ok(health(sim, 1) < enemy, spellInfo(id).name);
  }
});

test('Pesthauch: a quarter of the enemy\'s people leave', () => {
  const sim = match();
  cast(sim, 0, SPELL.PLAGUE);
  toEnd(sim, SPELL.PLAGUE);
  assert.equal(sim.castles[0]!.wealth.people, 30);
  assert.equal(sim.castles[1]!.wealth.people, 30 - magic(sim, 1).losses);
  assert.ok(magic(sim, 1).losses >= 6 && magic(sim, 1).losses <= 7);
});

test('Königlicher Schild: both shields in turn and more income', () => {
  const sim = match([queenOnly(Queen.FOREST), { queen: Queen.DESERT }]);
  const before = incomeOf(sim.castles[0]!);
  cast(sim, 0, SPELL.ROYAL_SHIELD);
  run(sim, 1);
  assert.equal(magic(sim, 0).shield, 1);
  run(sim, 160);
  assert.equal(magic(sim, 0).shield, 2);
  assert.equal(sim.castles[0]!.income, 14);
  assert.ok(incomeOf(sim.castles[0]!) > before);
  assert.equal(sim.castles[1]!.income, 12);
  run(sim, spellInfo(SPELL.ROYAL_SHIELD).ticks);
  assert.equal(magic(sim, 0).shield, 0);
  assert.equal(sim.castles[0]!.income, 12);
});

test('Magischer Sand: the desert castle earns gold for its damage', () => {
  const gold = (sand: boolean): number => {
    const sim = match([queenOnly(Queen.DESERT), {}]);
    if (sand) cast(sim, 0, SPELL.MAGIC_SAND);
    else run(sim, RESEARCH_TICKS + 0x40 + 2); // the same ticks, so the same random numbers
    sim.castles[0]!.wealth.gold = 1000;
    assert.ok(shoot(sim, TREBUCHET_AIM).some((e) => e.hit !== undefined));
    return sim.castles[0]!.wealth.gold;
  };
  const [without, withSand] = [gold(false), gold(true)];
  assert.ok(withSand > without, `${withSand} > ${without}`);
});

test('Eishauch: splash damage in the enemy castle and half its income', () => {
  const sim = match([queenOnly(Queen.ICE), {}]);
  const [own, enemy] = [health(sim, 0), health(sim, 1)];
  cast(sim, 0, SPELL.ICE_BREATH);
  run(sim, 0x50 + 4);
  assert.equal(sim.castles[1]!.income, 6);
  assert.ok(health(sim, 1) < enemy);
  assert.equal(health(sim, 0), own);
  run(sim, spellInfo(SPELL.ICE_BREATH).ticks);
  assert.equal(sim.castles[1]!.income, 12);
});

test('Höllenquellen: craters open in the enemy castle and close again', () => {
  const sim = match([queenOnly(Queen.VOLCANO), {}]);
  cast(sim, 0, SPELL.HELL_SPRINGS);
  assert.equal(craters(sim, 0).length, 0);
  assert.equal(craters(sim, 1).length, 9);
  assert.ok(craters(sim, 1).every((c) => c!.size > 0 && c!.durability === fullDurability(CRATER)));
  toEnd(sim, SPELL.HELL_SPRINGS);
  assert.equal(craters(sim, 1).length, 0);
});

test('spell state is part of the hash, and the same orders give the same state', () => {
  const play = (seed: number): number[] => {
    const sim = match([queenOnly(Queen.ICE), {}], seed);
    cast(sim, 0, SPELL.ICE_BREATH);
    const hashes = [];
    for (let i = 0; i < 200; i++) { tickSim(sim); hashes.push(hashSim(sim)); }
    return hashes;
  };
  assert.deepEqual(play(3), play(3));
  const sim = match();
  const changes: (() => void)[] = [
    () => { magic(sim, 0).magician.known |= 1; }, () => { magic(sim, 0).magician.rest = 0; },
    () => { magic(sim, 1).shield = 1; }, () => { sim.magic.weather.rain = 1; }, () => { sim.magic.allowed[0] = 0; },
  ];
  for (const change of changes) {
    const before = hashSim(sim);
    change();
    assert.notEqual(hashSim(sim), before);
  }
});

test('every spell has a test above', () => {
  const tested = readFileSync(fileURLToPath(import.meta.url), 'utf8');
  for (const name of Object.keys(SPELL)) assert.ok(tested.includes(`SPELL.${name}`), name);
  assert.equal(SPELLS.length, 13);
});

const exe = `${fileURLToPath(new URL('../../../', import.meta.url))}extracted/exe/Ballerburg.exe`;

test('the splash table and the building heights equal the EXE', { skip: !existsSync(exe) }, () => {
  const file = readFileSync(exe);
  const view = new DataView(file.buffer, file.byteOffset, file.length);
  const pe = view.getUint32(0x3c, true);
  const sections = pe + 24 + view.getUint16(pe + 20, true);
  const at = (va: number): number => {
    for (let s = sections; ; s += 40) {
      const start = 0x400000 + view.getUint32(s + 12, true);
      if (va >= start && va < start + view.getUint32(s + 16, true)) return va - start + view.getUint32(s + 20, true);
    }
  };
  for (const [shot, { radius, damage }] of Object.entries(SPLASH)) {
    assert.equal(view.getInt16(at(0x5356f0 + 10 * Number(shot)), true), radius);
    assert.equal(view.getUint8(at(0x5356f8 + 10 * Number(shot))), damage);
  }
  assert.deepEqual([...CELL_HEIGHT], CELL_HEIGHT.map((_, type) => view.getInt16(at(0x518238 + 18 * type), true)));
});
