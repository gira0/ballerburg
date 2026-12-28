import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COUNTER_GROUP, COUNTER_GROUPS } from '../src/removal.js';
import type { Sim, SimEvent } from '../src/sim/state.js';
import { speechChance } from '../src/speech.js';
import { MatchSpeech } from '../src/speechMatch.js';
import {
  briefingLine, builtLines, landedLine, magicLines, magicianRested, nightShotLine, researchedLines, startedLine,
} from '../src/speechOrders.js';
import { READY } from '../src/spells.js';

const PUB = 0x13, TOWER = 0x1b, SUPERWEAPON = 0x11;

/** Only the fields that these lines read. Side 0 is the player, side 1 a computer of another team. */
function world(buildings: number[] = [], over: { goals?: { chapter: number; level: number }; team?: number; clock?: number; queen?: number; rest?: number } = {}): Sim {
  const castle = (side: number) => {
    const finished = new Uint8Array(COUNTER_GROUPS);
    if (side === 0) for (const type of buildings) finished[COUNTER_GROUP[type]!] = 1;
    return { side, level: side, team: side === 0 ? 0 : over.team ?? 1, lost: false, finished };
  };
  return {
    clock: over.clock ?? 100, castles: [castle(0), castle(1)], inputs: { rules: { goals: over.goals } },
    magic: { weather: { fog: false }, players: [0, 1].map(() => ({ queen: over.queen ?? 0, magician: { rest: over.rest ?? READY } })) },
  } as unknown as Sim;
}
const names = (lines: ({ name: string } | undefined)[]): string[] => lines.flatMap((l) => (l ? [l.name] : []));
const magic = (side: number, spell: number, what: 'learnt' | 'start' | 'end', target = 0) =>
  ({ kind: 'magic', side, spell, what, target }) as const;

test('a mission starts with its own line; free play has none', () => {
  assert.equal(briefingLine(world([], { goals: { chapter: 1, level: 1 } }))?.name, 'K1010');
  assert.equal(briefingLine(world([], { goals: { chapter: 4, level: 8 } }))?.name, 'K4080');
  assert.equal(briefingLine(world([], { goals: { chapter: 5, level: 1 } })), undefined);
  assert.equal(briefingLine(world()), undefined);
  assert.deepEqual(new MatchSpeech(0, () => 0).start(world([], { goals: { chapter: 3, level: 4 } })).map((l) => l.name), ['K3040']);
});

test('a shot at night has a line in mission 3/4 only', () => {
  assert.equal(nightShotLine(world([], { goals: { chapter: 3, level: 4 } }))?.name, 'K3041');
  assert.equal(nightShotLine(world([], { goals: { chapter: 3, level: 5 } })), undefined);
});

test('the Superwaffe: your own, or another one if you have a pub', () => {
  assert.equal(startedLine(world(), 0, 0, SUPERWEAPON)?.name, 'E606');
  assert.equal(startedLine(world(), 0, 1, SUPERWEAPON), undefined);
  assert.equal(startedLine(world([PUB], { team: 0 }), 0, 1, SUPERWEAPON)?.name, 'E505');
});

test('finished weapons: your own after tick 5, an enemy one through the pub', () => {
  assert.deepEqual(names(builtLines(world(), 0, 0, 0x26)), ['E603']);
  assert.deepEqual(builtLines(world([], { clock: 5 }), 0, 0, 0x26), []);
  assert.deepEqual(builtLines(world(), 0, 1, 0x26), []);
  assert.deepEqual(names(builtLines(world([PUB]), 0, 1, 0x26)), ['E508']);
  assert.deepEqual(builtLines(world([PUB], { team: 0 }), 0, 1, 0x26), []);
  assert.deepEqual(builtLines(world([PUB]), 0, 1, 0x12), []);
});

test('finished research', () => {
  assert.deepEqual(names(researchedLines(world(), 0, 0, 0x64)), ['U102']);
  assert.deepEqual(names(researchedLines(world(), 0, 0, 0x5b)), ['U103']);
  assert.deepEqual(names(researchedLines(world(), 0, 0, 0x5e)), ['U104', 'U103']);
  assert.deepEqual(researchedLines(world(), 0, 1, 0x5b), []);
  assert.deepEqual(names(researchedLines(world([PUB]), 0, 1, 0x5b)), ['E511']);
});

test('spells: your own, a warning of the computer, and the Magier', () => {
  assert.deepEqual(names(magicLines(world(), 0, magic(0, 0x72, 'start', 1))), ['D604']);
  assert.deepEqual(names(magicLines(world(), 0, magic(1, 0x72, 'start', 0))), ['B405', 'M106']);
  assert.deepEqual(magicLines(world(), 0, magic(1, 0x72, 'start', 1)), []);
  assert.deepEqual(names(magicLines(world(), 0, magic(1, 0x70, 'start', 1))), ['B403']);
  assert.deepEqual(magicLines(world([], { queen: 1 }), 0, magic(1, 0x7b, 'start', 1)), []);
  assert.deepEqual(names(magicLines(world([], { queen: 2 }), 0, magic(1, 0x7b, 'start', 1))), ['B411']);
  assert.deepEqual(names(magicLines(world(), 0, magic(0, 0x72, 'learnt'))), ['M102']);
  assert.deepEqual(names(magicLines(world([TOWER]), 0, magic(0, 0x7a, 'end'))), ['M104']);
  assert.deepEqual(magicLines(world(), 0, magic(0, 0x7a, 'end')), []);
  assert.deepEqual(magicLines(world([TOWER]), 0, magic(0, 0x72, 'end')), []);
});

test('the magician has rested: once, with a tower', () => {
  const resting = magicianRested(world([TOWER], { rest: 3 }), 0, false);
  assert.deepEqual(names([resting.line]), []);
  assert.deepEqual(names([magicianRested(world([TOWER]), 0, resting.resting).line]), ['M103']);
  assert.deepEqual(names([magicianRested(world([TOWER]), 0, false).line]), []);
  assert.deepEqual(names([magicianRested(world(), 0, true).line]), []);
});

test('a ball at a shield or out of the world', () => {
  const landed = (end: 'shield' | 'left', type: number) =>
    ({ kind: 'landed', side: 0, slot: 0, type, end, flagged: false, at: [0, 0, 0] }) as unknown as Extract<SimEvent, { kind: 'landed' }>;
  const sight = () => true;
  assert.equal(landedLine(world(), landed('shield', 0x33), sight)?.name, 'D204');
  assert.equal(landedLine(world(), landed('left', 0x26), sight)?.name, 'H101');
  // Ballistas and rockets have no such line.
  assert.equal(landedLine(world(), landed('left', 0x2b), sight), undefined);
  assert.equal(landedLine(world(), landed('left', 0x33), sight), undefined);
});

test('chance rule of the new lines', () => {
  assert.equal(speechChance(9, 7, 0), 100);
  assert.equal(speechChance(132, 4, 0), 80);
  assert.equal(speechChance(183, 1, 1), 50);
  assert.equal(speechChance(437, 3, 1), 25);
  assert.equal(speechChance(453, 0, 2), 100);
  assert.equal(speechChance(453, 1, 3), 0);
  assert.equal(speechChance(468, 1, 2), 50);
  assert.equal(speechChance(468, 0, 1), 0);
});
