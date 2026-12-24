import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { chooseOpponent, type TargetRules, type TargetWorld } from '../src/cpuTargets.js';
import { COUNTER_GROUP, emptyCastle, isUnderConstruction } from '../src/removal.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { rivalsOf } from '../src/sim/cpu.js';
import { hashSim } from '../src/sim/hash.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { TYPE_PALACE, type CastleSetup, type Sim } from '../src/sim/state.js';
import { newTally, stands, tickTally } from '../src/sim/tally.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

type Field = 'gold' | 'people' | 'damage' | 'research' | 'magic' | 'shots' | 'hits';
interface Match {
  castles: number[]; ticks: number; action: boolean; levels: number[]; teams: number[]; attack: number[]; enemies: number[];
  chooseMinutes: number;
  start: number[][];
  corner: [castle: number, tile: number, mark: number][];
  events: [tick: number, what: Field | 'choose' | 'fall', castle: number, value: number][];
  want: [opponent: number, enemies: number, strengths: number[]][];
  pace: number;
  samples: number;
}
interface Golden {
  fields: Field[];
  castles: {
    cells: [index: number, type: number, b: number, c: number, flags: number, durability: number][];
    weapons: [slot: number, type: number, b: number, c: number][];
    marks: [tile: number, mark: number][];
  }[];
  matches: Match[];
}
const golden: Golden = JSON.parse(readFileSync(`${root}tools_src/golden/strength_choice.json`, 'utf8'));

function buildCastle(m: Match, p: number) {
  const { cells, weapons, marks } = golden.castles[m.castles[p]!]!;
  const castle = {
    ...emptyCastle(), level: m.levels[p]!, team: m.teams[p]!, lost: false,
    cpu: { marks: new Uint8Array(32 * 24), opponent: p, enemies: 0 },
  };
  for (const [i, type, b, c, flags, durability] of cells) {
    const cell = { type, b, c, flags, durability };
    castle.cells[i] = cell;
    (isUnderConstruction(cell) ? castle.building : castle.finished)[COUNTER_GROUP[type]!]! += 1;
  }
  for (const [slot, type, b, c] of weapons) castle.weapons[slot] = { type, b, c };
  for (const [tile, mark] of marks) castle.cpu.marks[tile]! |= mark;
  for (const [q, tile, mark] of m.corner) if (q === p) castle.cpu.marks[tile]! |= mark;
  return castle;
}

function replay(m: Match): Pick<Match, 'want' | 'pace' | 'samples'> {
  const castles = m.castles.map((_, p) => buildCastle(m, p));
  const sim = {
    castles, clock: 0, inputs: { rules: { action: m.action } }, tally: newTally(castles.length),
    magic: { players: castles.map(() => ({ magicSpent: 0 })) },
  } as unknown as Sim;
  const set = (p: number, what: Field, value: number): void => {
    if (what === 'gold' || what === 'people') castles[p]!.wealth[what] = value;
    else if (what === 'magic') sim.magic.players[p]!.magicSpent = value;
    else sim.tally.castles[p]![what] = value;
  };
  for (const [p, values] of m.start.entries()) for (const [i, value] of values.entries()) set(p, golden.fields[i]!, value);
  const want: Match['want'] = [];
  let next = 0;
  for (; sim.clock < m.ticks; sim.clock++) {
    for (; m.events[next]?.[0] === sim.clock; next++) {
      const [, what, p, value] = m.events[next]!;
      const castle = castles[p]!;
      if (what === 'fall') {
        castle.finished[COUNTER_GROUP[TYPE_PALACE]!] = 0;
        castle.lost = true;
      } else if (what === 'choose') {
        const views = castles.map((c) => ({ level: c.level, opponent: 0, enemies: 0 }));
        views[p]!.opponent = value;
        const world = { castles: views, tick: sim.clock } as unknown as TargetWorld;
        const rules = { attack: m.attack[p]!, enemies: m.enemies[p]!, chooseMinutes: m.chooseMinutes } as TargetRules;
        const rivals = rivalsOf(sim);
        chooseOpponent(world, p, rules, rivals);
        want.push([views[p]!.opponent, views[p]!.enemies, rivals.map((r) => r.strength)]);
      } else {
        set(p, what, value);
      }
    }
    const before = sim.tally.castles[0]!.samples.at(-1);
    tickTally(sim);
    // The game notices a defeat when it takes a sample (0x4179dc); in the port round.ts does.
    if (sim.tally.castles[0]!.samples.at(-1) !== before) {
      for (const castle of sim.castles) if (!stands(sim, castle)) castle.lost = true;
    }
  }
  return { want, pace: sim.tally.pace, samples: sim.tally.castles[0]!.samples.length };
}

test('whom a computer castle attacks equals the original among two, three and four castles', () => {
  for (const [i, m] of golden.matches.entries()) {
    assert.deepEqual(replay(m), { want: m.want, pace: m.pace, samples: m.samples }, `match ${i}`);
  }
});

// Synthetic terrain and shots only (flat ground, no game bytes).
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
function realMatch(castles: number): Sim {
  const setup = (_: unknown, i: number): CastleSetup => ({
    start: { col: [-40, 10, -40, 10][i]!, row: [-20, -20, 40, 40][i]!, type: 0 }, pieces: [[TYPE_PALACE, 12, 8]], level: i === 0 ? 0 : 1,
    kind: i === 0 ? 0 : 1, gold: 0, income: 0, tax: 40, people: 0, weaponCap: 4,
  });
  return createSim(Array.from({ length: castles }, setup), {
    terrain: { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) }, shots, gravity: 34,
    rules: { action: false, buildingLimit: 200 },
  }, 1);
}

test('in a match the computer turns to the castle whose record has become the best', () => {
  for (const castles of [3, 4]) {
    const opponentAfter = (change: (sim: Sim) => void): number => {
      const sim = realMatch(castles);
      change(sim);
      for (let i = 0; i < 600; i++) tickSim(sim);
      return sim.castles[1]!.cpu.opponent;
    };
    // Each of the terms that the match counts tips the choice alone.
    for (const target of [0, 2]) {
      assert.equal(opponentAfter((sim) => { sim.tally.castles[target]!.research = 5000; }), target, 'research');
      assert.equal(opponentAfter((sim) => { sim.tally.castles[target]!.damage = 10000; }), target, 'damage');
      assert.equal(opponentAfter((sim) => { sim.magic.players[target]!.magicSpent = 5000; }), target, 'magic');
      assert.equal(opponentAfter((sim) => { Object.assign(sim.tally.castles[target]!, { shots: 10, hits: 10 }); }), target, 'hits');
    }
  }
});

test('the counters behind the choice are part of the hash', () => {
  const a = realMatch(3), b = realMatch(3);
  assert.equal(hashSim(a), hashSim(b));
  b.tally.castles[2]!.hits += 1;
  assert.notEqual(hashSim(a), hashSim(b));
});
