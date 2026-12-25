import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { FIRST_RESEARCH, RESEARCH_COST } from '../src/cpuPlannerTables.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { hashSim } from '../src/sim/hash.js';
import { spellPlayers, spellRefusal } from '../src/sim/magic.js';
import { giveOrder } from '../src/sim/orders.js';
import { STATE } from '../src/sim/queue.js';
import { refundOf, researchTicks, stopResearch } from '../src/sim/research.js';
import { RESEARCH_ROWS, unlocked } from '../src/sim/researchMenu.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { TYPE_PALACE, type CastleSetup, type OrderRecord, type Sim } from '../src/sim/state.js';
import { SPELL, magicianSecond } from '../src/spells.js';

// Vectors of the original code: tools_src/cancel_research_vectors.py. Synthetic terrain and shots (no game bytes).
interface ResearchRun { id: number; cpu: number; at: number; ticks: number; stopped: number; spent: number; done: number }
type Second = [action: '' | 'cast' | 'learn' | 'cancel', spell: number, after: number, rest: number, left: number, known: number];
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/cancel_research.json', import.meta.url), 'utf8')) as
  { research: ResearchRun[]; magician: Second[][] };
const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const GENIUS = 0x1a, MAGE = 0x1b;
const WALLS = 0x5b, LONG_FRITZ = 0x64, TREBUCHET = 0x67, ARCABALLISTA = 0x65, WEAPONS_2 = 0x6b, SUPERWEAPON = 0x5e;

function match(cpu = 0, o: Partial<CastleSetup> = {}): Sim {
  const castle = (col: number, level: number): CastleSetup => ({
    start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8], [GENIUS, 4, 4], [MAGE, 4, 9], [0x18, 4, 14]], level, kind: 0, gold: 9000,
    income: 0, tax: 40, people: 0, weaponCap: 2, ...o,
  });
  return createSim([castle(-20, cpu), castle(12, 0)], { terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 } }, 1);
}
const run = (sim: Sim, ticks: number): void => { for (let i = 0; i < ticks; i++) tickSim(sim); };

test('a cancelled research stops and pays like the original', () => {
  for (const { id, at, ticks, stopped, spent, done } of golden.research.filter((r) => r.cpu === 0)) {
    const sim = match();
    const castle = sim.castles[0]!;
    castle.rules.research = 0xffffff;
    castle.research = 0xffffff & ~(1 << (id - FIRST_RESEARCH));
    if (id >= 0x65 && id <= 0x69) castle.rules.bigWeapon = [1, 0, 0, 2, 3][id - 0x65]!;
    const gold = castle.wealth.gold;
    assert.equal(researchTicks(id), ticks);
    assert.equal(giveOrder(sim, 0, { k: 'research', id }), undefined, `id ${id}`);
    let ended = 0;
    for (let n = 0; n < at + 3; n++) {
      // The original gives the order after the pump of the tick. An order of the port waits for the next pump as well.
      const clock = sim.clock;
      if (n === at + 1) {
        sim.clock = clock - 1;
        assert.equal(giveOrder(sim, 0, { k: 'stopResearch' }), undefined);
        sim.clock = clock;
      }
      tickSim(sim);
      if (ended === 0 && castle.researching === 0) ended = n;
    }
    assert.equal(ended, stopped, `id ${id}, cancelled at ${at}`);
    assert.equal(gold - castle.wealth.gold, spent, `id ${id}, cancelled at ${at}`);
    assert.equal((castle.research >> (id - FIRST_RESEARCH)) & 1, done === 0 ? 0 : 1);
  }
});

test('a computer castle gets the refund as income that is not shared out yet', () => {
  const { spent } = golden.research.find((r) => r.cpu === 1 && r.id === WALLS && r.done === 0)!;
  assert.equal(RESEARCH_COST[WALLS - FIRST_RESEARCH]! - spent, refundOf(WALLS));
  const sim = match(5);
  const castle = sim.castles[0]!;
  castle.wealth.gold += 1000;
  castle.wealth.pots[2] += 1000;
  assert.equal(giveOrder(sim, 0, { k: 'research', id: WALLS }), undefined);
  run(sim, 1); // it pays at the start
  const { gold, unassigned } = castle.wealth;
  assert.equal(giveOrder(sim, 0, { k: 'stopResearch' }), undefined);
  stopResearch(sim, sim.actions.find((a) => a.state === STATE.cancelResearch) as OrderRecord);
  assert.deepEqual([castle.wealth.gold, castle.wealth.unassigned, castle.researching], [gold, unassigned + refundOf(WALLS), 0]);
});

test('the magician rests, learns and forgets like the original', () => {
  for (const [i, steps] of golden.magician.entries()) {
    const sim = match();
    const { magician } = sim.magic.players[0]!;
    for (const [second, [action, spell, ...after]] of steps.entries()) {
      if (action === 'cast') [magician.spell, magician.rest] = [spell, 0];
      else if (action === 'learn') [magician.spell, magician.research] = [spell, 30];
      else if (action === 'cancel') assert.equal(giveOrder(sim, 0, { k: 'stopLearning' }), undefined);
      magicianSecond({ world: sim, players: spellPlayers(sim), weather: sim.magic.weather }, 0);
      assert.deepEqual([magician.spell, magician.rest, magician.research, magician.known], after, `script ${i}, second ${second}`);
    }
  }
});

test('without a running research there is nothing to cancel, and a second cancel pays nothing', () => {
  const sim = match();
  assert.equal(giveOrder(sim, 0, { k: 'stopResearch' }), 'nothing to cancel');
  assert.equal(giveOrder(sim, 0, { k: 'stopLearning' }), 'nothing to cancel');
  giveOrder(sim, 0, { k: 'research', id: WALLS });
  run(sim, 5);
  const { gold } = sim.castles[0]!.wealth;
  giveOrder(sim, 0, { k: 'stopResearch' });
  giveOrder(sim, 0, { k: 'stopResearch' });
  run(sim, 3);
  assert.equal(sim.castles[0]!.wealth.gold, gold + refundOf(WALLS));
  assert.equal(giveOrder(sim, 0, { k: 'research', id: WALLS }), undefined, 'it can start again');
});

test('a person needs the research that the menu asks for first', () => {
  const sim = match();
  const castle = sim.castles[0]!;
  castle.rules.research = 0xffffff;
  castle.rules.bigWeapon = 0;
  const order = (id: number) => giveOrder(sim, 0, { k: 'research', id });
  const learn = (...ids: number[]): void => { for (const id of ids) castle.research |= 1 << (id - FIRST_RESEARCH); };
  assert.equal(order(TREBUCHET), 'not ready');
  assert.equal(order(WEAPONS_2), 'not ready');
  learn(LONG_FRITZ);
  assert.equal(order(ARCABALLISTA), 'not ready', "another queen's weapon");
  assert.equal(order(SUPERWEAPON), 'not ready');
  learn(0x5d, 0x62, 0x63, 0x66);
  assert.equal(order(SUPERWEAPON), 'not ready', "the queen's weapon is missing");
  assert.equal(unlocked(castle, 0x26), false);
  learn(TREBUCHET);
  assert.equal(unlocked(castle, 0x26), true);
  assert.equal(order(SUPERWEAPON), undefined);
  assert.equal(new Set(RESEARCH_ROWS.map((r) => r.id)).size, 19);
});

test('asking whether a spell can be cast leaves the match as it is', () => {
  const sim = match();
  run(sim, 37);
  sim.castles[0]!.wealth.gold -= 5;
  const before = hashSim(sim);
  spellRefusal(sim, 0, SPELL.RAIN, 0);
  assert.equal(hashSim(sim), before);
});
