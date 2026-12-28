import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MatchEffects, type EffectSource } from '../src/render/matchEffects.js';
import { BOLT_TICKS } from '../src/render/bolts.js';
import { createSim } from '../src/sim/sim.js';
import { addCell, type CastleSetup } from '../src/sim/state.js';

test('a bolt event shows the lightning for twelve ticks, from above the castle down to the struck cell', () => {
  const sim = createSim([0, 1].map((team): CastleSetup => ({
    start: { col: 6 * team, row: 0, type: 0 }, pieces: [], level: 0, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 20, team,
  })), {
    terrain: { heights: new Int16Array(0), flags: new Uint8Array(0) }, gravity: 34, rules: { action: false, buildingLimit: 200 },
  } as unknown as Parameters<typeof createSim>[1], 1);
  addCell(sim.castles[1]!, 2, 4, 4, 0);
  const source = {
    level: 0, recorded: [], damageStages: [], sizes: new Array<number>(64).fill(1), boltHeights: new Array<number>(48).fill(14),
    weaponModels: () => [], sinceShot: () => undefined,
  } as EffectSource;
  const effects = new MatchEffects(sim, source);
  effects.event({ kind: 'removal', what: { kind: 'bolt', owner: 1, type: 2, b: 4, c: 4 }, by: 0 });
  const [bolt] = effects.flashModels();
  assert.equal(bolt!.model, 'bolt');
  assert.equal(bolt!.alpha, 1);
  assert.equal(bolt!.at[7], -100); // 100 units above the ground at height 0, y down
  sim.clock += BOLT_TICKS - 1;
  assert.equal(effects.flashModels().length, 1);
  sim.clock += 1;
  effects.tick();
  assert.equal(effects.flashModels().length, 0);
});

