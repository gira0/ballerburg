import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { parMinutes, scoresOf, timeText, type ScoreField } from '../src/sim/score.js';
import { scoreTable } from '../src/campaign/scorePanel.js';
import { createSim } from '../src/sim/sim.js';
import { TYPE_PALACE, addCell, addWeapon, type CastleSetup, type Sim, type SimRules } from '../src/sim/state.js';
import { tickTally } from '../src/sim/tally.js';

// The original samples and score run in an emulator (tools_src/score_vectors.py) against the port.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
interface Match {
  chapter: number; mode: number; clock: number; winners: number; pace: number; series: string;
  castles: { team: number; level: number; cells: [number, number][]; guns: number[]; start: number[] }[];
  steps: [clock: number, owner: number, change: [number, number][], falls: number][];
  times: number[]; order: number[]; values: number[][]; best: number[]; points: number[]; won: number[];
}
const { matches } = JSON.parse(readFileSync(`${root}tools_src/golden/scores.json`, 'utf8')) as { matches: Match[] };
const digest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

const FIELDS: readonly ScoreField[] = [
  'shots', 'hits', 'rate', 'damage', 'income', 'gold', 'castle', 'ammunition', 'research', 'magic', 'people', 'peopleLost', 'time',
];

const rulesOf = (chapter: number, mode: number): SimRules => ({
  action: (chapter === 7 || chapter === 8) && mode === 0, buildingLimit: 200,
  goals: { chapter, level: mode + 1, records: [] },
});

function scene(castles: { level: number; team: number }[]): Sim {
  return createSim(castles.map(({ level, team }, i): CastleSetup => ({
    start: { col: 6 * i, row: 0, type: 0 }, pieces: [], level, kind: 0, gold: 0, income: 0, tax: 0, people: 0, weaponCap: 20, team,
  })), {
    terrain: { heights: new Int16Array(0), flags: new Uint8Array(0) }, gravity: 34,
    rules: { action: false, buildingLimit: 200 },
  } as unknown as Parameters<typeof createSim>[1], 1);
}

function put(sim: Sim, owner: number, [index, value]: [number, number]): void {
  const { wealth } = sim.castles[owner]!;
  const tally = sim.tally.castles[owner]!;
  const set = [
    () => { wealth.gold = value; }, () => { wealth.people = value; }, () => { tally.shots = value; }, () => { tally.hits = value; },
    () => { wealth.peopleLost = value; }, () => { tally.damage = value; }, () => { tally.ammunition = value; },
    () => { tally.research = value; }, () => { sim.magic.players[owner]!.magicSpent = value; }, () => { tally.income = value; },
    () => { tally.time = value; },
  ];
  set[index]!();
}

test('samples and scores equal the original', () => {
  for (const [n, match] of matches.entries()) {
    const sim = scene(match.castles);
    (sim.inputs as { rules: SimRules }).rules = rulesOf(match.chapter, match.mode);
    for (const [owner, { cells, guns, start }] of match.castles.entries()) {
      const castle = sim.castles[owner]!;
      castle.cells.length = castle.weapons.length = 0;
      for (const [type, durability] of cells) castle.cells[addCell(castle, type, 4, 4, 0)]!.durability = durability;
      for (const type of guns) if (type !== 0x35) addWeapon(castle, type, 4, 4, () => 0);
      for (const [i, value] of start.entries()) put(sim, owner, [i, value]);
    }
    for (const [clock, owner, change, falls] of match.steps) {
      if (falls) {
        const castle = sim.castles[owner]!;
        castle.cells.length = castle.weapons.length = 0;
        castle.finished.fill(0);
      }
      for (const pair of change) put(sim, owner, pair);
      sim.clock = clock;
      tickTally(sim);
    }
    const where = `match ${n}`;
    assert.equal(sim.tally.pace, match.pace, where);
    assert.equal(digest(sim.tally.castles.map(({ samples }) =>
      (['strength', 'buildings', 'magic', 'weapons', 'research'] as const).map((key) => samples.map((s) => s[key])))), match.series, where);
    sim.clock = match.clock;
    if (match.winners >= 0) sim.tally.winners = match.winners;
    for (const [owner, time] of match.times.entries()) sim.tally.castles[owner]!.time = time;
    const scores = scoresOf(sim);
    assert.deepEqual(scores.map((s) => s.castle), match.order, where);
    for (const { castle, values, best, points, won } of scores) {
      assert.deepEqual(FIELDS.map((f) => values[f]), match.values[castle], `${where}, castle ${castle}`);
      assert.deepEqual(best.reduce((bits, f) => bits | 1 << FIELDS.indexOf(f), 0), match.best[castle], `${where}, castle ${castle}: best`);
      assert.deepEqual([points, Number(won)], [match.points[castle], match.won[castle]], `${where}, castle ${castle}: points`);
    }
  }
});

test('par times and the text of a time', () => {
  assert.deepEqual([0, 1, 2, 3].map((mode) => parMinutes(rulesOf(8, mode))), [10, 15, 45, 60]);
  assert.deepEqual([0, 1, 2, 3].map((mode) => parMinutes(rulesOf(2, mode))), [45, 45, 45, 45]);
  assert.equal(timeText(3725), '1h 02m 05s');
});

test('the table shows the best castle first with its bonus for a win before the par time', () => {
  const sim = scene([{ level: 0, team: 0 }, { level: 5, team: 1 }]);
  for (const [owner, castle] of sim.castles.entries()) {
    castle.cells[addCell(castle, TYPE_PALACE, 4, 4, 0)]!.durability = 100;
    Object.assign(castle.wealth, { gold: 400 + 100 * owner, people: 20 });
  }
  sim.clock = 5;
  tickTally(sim);
  sim.clock = 45 * 60 * 16 / 2;
  sim.tally.castles[0]!.time = sim.clock >> 4;
  sim.tally.winners = 0;
  const { rows, notes } = scoreTable(sim, (castle) => ['You', 'CPU'][castle]!);
  const row = (name: string) => rows.find(({ cells }) => cells[0] === name)!;
  assert.deepEqual(rows[0]!.cells, ['', 'You', 'CPU']);
  assert.deepEqual(row('Gold left').cells, ['Gold left', '400', '500']);
  assert.deepEqual(row('Gold left').best, [false, false, true]);
  // 150 percent, 25 for half of the par time left, and 5 each for the castle, the people, the losses and the time.
  assert.deepEqual(row('Bonus').cells, ['Bonus', '195%', '170%']);
  // 20 from the gold, 10 from the palace, 20 people.
  assert.deepEqual(row('Score').cells, ['Score', '97', '88']);
  assert.match(notes[1]!, /^Par time: 45 minutes\. The win before it adds 25%\.$/);
});
