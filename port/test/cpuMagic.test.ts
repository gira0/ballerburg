import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { SPELL_CHARGE } from '../src/cpuPlannerTables.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { freePlayRules } from '../src/sim/cpuState.js';
import { startFire } from '../src/sim/fires.js';
import { hashSim } from '../src/sim/hash.js';
import { castPlanned } from '../src/sim/cpuMagic.js';
import type { SpellRecord } from '../src/sim/magic.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { STATE } from '../src/sim/queue.js';
import { TYPE_FARM, TYPE_PALACE, cellCentre, type CastleSetup, type Sim, type SimEvent } from '../src/sim/state.js';
import { Queen, SPELL } from '../src/spells.js';

// Synthetic terrain and shots only (flat ground, no game bytes).
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const MAGE = 0x1b, MASON = 0x14, TREASURY = 0x18;
const CPU = 1;
const SECOND = 16;
const PIECES: CastleSetup['pieces'] = [
  [TYPE_PALACE, 12, 8], [MAGE, 4, 4], [TYPE_FARM, 4, 9], [TYPE_FARM, 4, 12], [TYPE_FARM, 4, 15], [MASON, 20, 14], [TREASURY, 24, 4],
];
/** It may build, buy and research nothing, so that only spells cost gold. */
const idle = (queen: number) => ({
  ...freePlayRules(queen).rules, buildings: 0, weapons: 0, research: 0, maxBuildings: 0, spellMinutes: 0,
});
const bit = (id: number): number => 1 << (id - 0x6e);

function match(cpu: Partial<CastleSetup> = {}, action = false): Sim {
  const castle = (col: number, o: Partial<CastleSetup>): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces: PIECES, level: 0, kind: 0, gold: 5000, income: 0, tax: 40, people: 30,
    weaponCap: 3, rules: idle(0), ...o,
  });
  return createSim([castle(-20, {}), castle(12, { level: 10, rules: idle(Queen.ICE), ...cpu })],
    { terrain, shots, gravity: 34, rules: { action, buildingLimit: 200 } }, 1);
}
type MagicEvent = Extract<SimEvent, { kind: 'magic' }> & { tick: number };
function run(sim: Sim, seconds: number, each?: () => void): MagicEvent[] {
  const seen: MagicEvent[] = [];
  for (let i = 0; i < seconds * SECOND; i++) {
    const tick = sim.clock;
    tickSim(sim);
    for (const e of sim.events.splice(0)) if (e.kind === 'magic') seen.push({ ...e, tick });
    each?.();
  }
  return seen;
}
const mage = (sim: Sim) => sim.magic.players[CPU]!.magician;
const casts = (events: readonly MagicEvent[]) => events.filter((e) => e.what === 'cast');

test('a computer castle learns three basic spells and its queen\'s own, then casts that again and again', () => {
  // Spells without a use here, as it learns only while it has none to cast.
  const basic = [SPELL.SHIELD, SPELL.METAL_SHIELD, SPELL.RAIN, SPELL.FOG, SPELL.STORM];
  const sim = match({ spells: [...basic, SPELL.ICE_BREATH].reduce((mask, id) => mask | bit(id), 0) });
  const { wealth } = sim.castles[CPU]!;
  const events = run(sim, 1200, () => {
    assert.equal(wealth.pots.reduce((a, b) => a + b, 0), wealth.gold);
    wealth.gold += 5000 - wealth.gold; // never short of gold
    wealth.pots = [1250, 1250, 1250, 1250];
  });
  assert.ok(events.every((e) => e.side === CPU), 'the person does nothing');
  const learnt = events.filter((e) => e.what === 'learnt').map((e) => e.spell);
  assert.equal(learnt.length, 4);
  assert.equal(learnt.at(-1), SPELL.ICE_BREATH);
  assert.equal(new Set(learnt).size, 4);
  const own = casts(events).filter((e) => e.spell === SPELL.ICE_BREATH);
  assert.ok(own.length >= 4, `${own.length} casts`);
  const rest = SPELL_CHARGE[SPELL.ICE_BREATH - 0x6e]! * SECOND;
  for (const [i, e] of own.slice(1).entries()) {
    const pause = e.tick - own[i]!.tick;
    assert.ok(pause >= rest - SECOND && pause <= rest + 2 * SECOND, `${pause} ticks between two casts`);
  }
});

test('it pays from its pots when the spell starts, and not before', () => {
  const sim = match({ spells: 4 | bit(SPELL.ICE_BREATH) });
  const { wealth } = sim.castles[CPU]!;
  mage(sim).known = bit(SPELL.ICE_BREATH);
  while (sim.events.every((e) => e.kind !== 'magic')) tickSim(sim);
  const { gold } = wealth;
  let pots: number[] = [];
  assert.ok(mage(sim).rest <= 1, 'the magician rests');
  sim.events = [];
  while (sim.events.every((e) => e.kind !== 'magic' || e.what !== 'start')) {
    assert.equal(wealth.gold, gold);
    pots = [...wealth.pots];
    tickSim(sim);
  }
  assert.equal(gold - wealth.gold, 700);
  assert.deepEqual(pots.map((pot, i) => pot - wealth.pots[i]!), [350, 350, 0, 0]);
});

test('no magic without a finished tower, in Action, during the truce, before its time or in distress', () => {
  assert.deepEqual(run(match({ pieces: PIECES.filter(([type]) => type !== MAGE) }), 200), []);
  assert.deepEqual(run(match({}, true), 200), []);

  const late = match({ magicDelay: 70 });
  assert.deepEqual(run(late, 70), []);
  assert.equal(mage(late).research, 0);
  run(late, 3);
  assert.ok(mage(late).research > 0);

  const peace = match();
  peace.truce = 2;
  run(peace, 119);
  assert.equal(mage(peace).research, 0);
  run(peace, 5);
  assert.ok(mage(peace).research > 0);

  const alarmed = match();
  run(alarmed, 60, () => { alarmed.castles[CPU]!.cpu.alarm = 1; });
  assert.equal(mage(alarmed).known, 4);
});

test('it learns nothing that the level does not allow', () => {
  const sim = match({ spells: 4 | bit(SPELL.SHIELD) });
  run(sim, 300);
  assert.equal(mage(sim).known, 4 | bit(SPELL.SHIELD));
  assert.equal(mage(sim).research, 0);
});

test('it lets it rain when its castle burns, and not before', () => {
  const sim = match({ spells: 4 });
  assert.deepEqual(run(sim, 30), []);
  const palace = sim.castles[CPU]!.cells.find((c) => c?.type === TYPE_PALACE)!;
  startFire(sim, ...cellCentre(palace), 0);
  assert.deepEqual(casts(run(sim, 3)).map((e) => e.spell), [SPELL.RAIN]);
  run(sim, 9);
  assert.equal(sim.fires.length, 0);
});

test('the spell uses the random numbers that the planner has drawn', () => {
  const sim = match();
  const rolls = Array.from({ length: 25 }, (_, i) => 300 + i);
  castPlanned(sim, CPU, { kind: 'spell', id: SPELL.EARTHQUAKE, target: 0, rolls });
  const { spell } = sim.actions.find((a) => a.state === STATE.spell) as SpellRecord;
  assert.deepEqual([spell.word, ...spell.bytes], [300, ...rolls.slice(1).map((roll) => roll & 0xff)]);
  assert.deepEqual([spell.caster, spell.target], [CPU, 0]);
  assert.equal(sim.rng.next(), match().rng.next(), 'and draws none itself');
});

test('a match with a casting computer gives the same hashes twice', () => {
  const play = (): number[] => {
    const sim = match();
    const hashes: number[] = [];
    assert.ok(casts(run(sim, 400, () => { hashes.push(hashSim(sim)); })).length > 0);
    return hashes;
  };
  assert.deepEqual(play(), play());
});
