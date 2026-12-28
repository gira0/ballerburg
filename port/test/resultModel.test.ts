import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PLOT, ROW_Y, WORDS, graphOf, statColumns } from '../src/campaign/resultModel.js';
import { createSim } from '../src/sim/sim.js';
import { TYPE_PALACE, addCell, type CastleSetup, type Sim } from '../src/sim/state.js';

const word = (i: number): string => ({ [WORDS.gold]: 'Gold', [WORDS.farmers]: 'Bauern', [WORDS.dash]: '-' })[i] ?? '';

function scene(): Sim {
  const sim = createSim([0, 1].map((team): CastleSetup => ({
    start: { col: 6 * team, row: 0, type: 0 }, pieces: [], level: team * 3, kind: 0, gold: 0, income: 0, tax: 0,
    people: 30, weaponCap: 20, team,
  })), {
    terrain: { heights: new Int16Array(0), flags: new Uint8Array(0) }, gravity: 34,
    rules: { action: false, buildingLimit: 200 },
  } as unknown as Parameters<typeof createSim>[1], 1);
  for (const castle of sim.castles) addCell(castle, TYPE_PALACE, 4, 4, 0);
  return sim;
}

test('the statistics: one column per castle with a dash where the game writes one', () => {
  const sim = scene();
  const t = sim.tally.castles[0]!;
  t.shots = 9;
  t.hits = 3;
  sim.castles[1]!.wealth.gold = 500;
  const columns = statColumns(sim, word);
  assert.equal(columns.length, 2);
  const mine = columns.find((c) => c.castle === 0)!;
  assert.equal(mine.cells.length, ROW_Y.length);
  assert.equal(mine.best.length, ROW_Y.length - 1);
  // shots, hits, no rate below ten shots, no damage, no income, no gold
  assert.deepEqual(mine.cells.slice(0, 6), ['9', '3', '-', '-', '-', '-']);
  assert.equal(mine.cells[10], '30 Bauern');
  assert.equal(columns.find((c) => c.castle === 1)!.cells[5], '500 Gold');
});

test('the graphs: the highest value at the top of the field, the lowest on the base line', () => {
  const sim = scene();
  const sample = { strength: 0, buildings: 0, weapons: 0, research: 0, magic: 0, people: 0 };
  sim.tally.castles[0]!.samples = [{ ...sample, weapons: 2 }, { ...sample, weapons: 6 }];
  sim.tally.castles[1]!.samples = [{ ...sample, weapons: 4 }, { ...sample, weapons: 4 }];
  const columns = statColumns(sim, word);
  const graph = graphOf(sim, columns, 5);
  assert.deepEqual([graph.top, graph.bottom], [600, 200]);
  const line = graph.lines[columns.findIndex((c) => c.castle === 0)]!;
  assert.deepEqual(line, [[PLOT.left, PLOT.bottom], [PLOT.left + PLOT.width, PLOT.bottom - PLOT.height]]);
  // All equal: one flat line in the middle, and the first tab has no numbers beside it.
  const flat = graphOf(sim, columns, 0);
  assert.equal(flat.top, undefined);
  assert.deepEqual(flat.lines[0], [[PLOT.left, PLOT.flat], [PLOT.left + PLOT.width, PLOT.flat]]);
});
