import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { fullDurability } from '../src/damage.js';
import { CPU, HUMAN, isOver, newGame, tickGame } from '../src/play.js';
import { COUNTER_GROUP, COUNTER_GROUPS, removeCell, removeWeapon, type RemovalEvent } from '../src/removal.js';
import { ResearchSpending } from '../src/researchSpending.js';
import type { ShotTables } from '../src/shotPhysics.js';
import type { Sim, SimCastle, SimEvent } from '../src/sim/state.js';
import { MatchSpeech } from '../src/speechMatch.js';
import { box } from './boxFaces.js';

// Synthetic tables only (no game bytes), as in play.test.ts.
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = (): CollisionTables => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });

/** Only the fields that the speech reads. */
function castle(level: number, over: Partial<SimCastle['wealth']> = {}, weapons: number[] = [0x25]): SimCastle {
  const finished = new Uint8Array(COUNTER_GROUPS);
  for (const type of [0x14, 0x18, 0x1d]) finished[COUNTER_GROUP[type]!] = 1;
  return {
    level, team: level === 0 ? 0 : 1, research: 0, researching: 0, rules: { buildings: 0x1100000, buildMinutes: 240, research: 0xffff }, liveWeapons: weapons.length, weapons: weapons.map((type) => ({ type })), finished,
    building: new Uint8Array(COUNTER_GROUPS), wealth: { gold: 1500, people: 40, ...over },
  } as unknown as SimCastle;
}
const world = (clock: number, me = castle(0), cpu = castle(5)): Sim =>
  ({
    clock, over: false, stage: 0, fires: [], castles: [me, cpu],
    // Chapter 3, level 1 has no hint of its own.
    inputs: { rules: { action: false, goals: { chapter: 3, level: 1, records: [] } } },
    magic: { players: [0, 1].map(() => ({ queen: 0, losses: 0, magician: { rest: 0xff, research: 0 } })) },
  }) as unknown as Sim;
const names = (speech: MatchSpeech, sim: Sim): string[] => speech.tick(sim).map((e) => e.name);
const landed = (side: number, target: number, type: number, damage: number, removed: boolean): SimEvent =>
  ({ kind: 'landed', side, slot: 0, hit: { target, type, damage, removed }, blast: [], end: 'castle', flagged: true }) as unknown as SimEvent;
const removal = (kind: 'cell' | 'weapon', owner: number, type: number, by = 0, more: object = {}, fire = false): SimEvent =>
  ({ kind: 'removal', by, fire, what: { kind, owner, type, ...(kind === 'weapon' && { left: 1 }), ...more } }) as unknown as SimEvent;

test('once a second from tick 0x30: a chatter line, the roll picks which', () => {
  const calm = new MatchSpeech(0, () => 0);
  assert.deepEqual(names(calm, world(0x20)), []);
  assert.deepEqual(names(calm, world(0x31)), []);
  assert.deepEqual(names(calm, world(0x30)), ['C203']);
  assert.deepEqual(names(new MatchSpeech(0, () => 50), world(0x30)), ['F203']);
});

test('a player who does not shoot for 60 s; a long match', () => {
  const speech = new MatchSpeech(0, () => 0);
  assert.deepEqual(names(speech, world(0x3d0)), ['F201']);
  speech.event({ kind: 'launch', side: 0 } as unknown as SimEvent, world(0x3d0));
  assert.deepEqual(names(speech, world(0x3e0)), ['C203']);
  speech.event({ kind: 'launch', side: 0 } as unknown as SimEvent, world(0x70c0));
  assert.deepEqual(names(speech, world(0x70d0)), ['F202']);
  // Without a weapon there is nothing to remind of.
  assert.deepEqual(names(speech, world(0x8000, castle(0, {}, []), castle(5, {}, []))), ['F202']);
});

test('comparisons with a computer enemy: strictly more than twice', () => {
  const speech = new MatchSpeech(0, () => 0);
  assert.deepEqual(names(speech, world(0x30, castle(0, { people: 40 }), castle(5, { people: 80 }))), ['C203']);
  assert.deepEqual(names(speech, world(0x30, castle(0, { people: 40 }), castle(5, { people: 81 }))), ['C101', 'C203']);
  assert.deepEqual(names(speech, world(0x30, castle(0, { people: 40 }), castle(0, { people: 81 }))), ['C203']);
  assert.deepEqual(names(speech, world(0x30, castle(0, {}, [1, 2, 3]), castle(5))), ['C106', 'C203']);
  assert.deepEqual(names(speech, world(0x30, castle(0, {}, [1, 2, 3]), castle(5, {}, []))), ['C203']);
});

test('damage done in gold counts from 1000 on the smaller side', () => {
  const speech = new MatchSpeech(0, () => 0);
  const sim = world(0x30);
  // A destroyed Bauernhaus is worth 500, a palace 2000.
  for (let i = 0; i < 2; i++) speech.event(landed(1, 0, 0x12, fullDurability(0x12), true), sim);
  speech.event(landed(0, 1, 0x1d, fullDurability(0x1d), true), sim);
  speech.event(landed(0, 1, 0x1d, fullDurability(0x1d), true), sim);
  assert.ok(names(speech, sim).includes('C108'));
});

test('hints are one chain', () => {
  const hint = (me: SimCastle, cpu = castle(5)): string | undefined =>
    new MatchSpeech(0, () => 0).tick(world(0x30, me, cpu)).find((e) => e.name.startsWith('H'))?.name;
  assert.equal(hint(castle(0)), undefined);
  assert.equal(hint(castle(0, { people: 29, gold: 100000 })), 'H201');
  const bare = castle(0, { gold: 1901 });
  bare.finished.fill(0);
  assert.equal(hint(bare), 'H202');
  bare.wealth.gold = 1900;
  assert.equal(hint(bare), 'H207');
  assert.equal(hint(castle(0, { gold: 100000 })), 'H203');
  assert.equal(hint(castle(0), castle(5, {}, [0x34])), 'H206');
  const forbidden = castle(0, { gold: 1901 });
  forbidden.finished.fill(0);
  forbidden.rules.buildings = 0;
  assert.equal(hint(forbidden), undefined);
  const upgraded = castle(5, {}, [0x26]);
  upgraded.research = 0x400;
  assert.equal(hint(castle(0), upgraded), 'H208');
  const me = castle(0);
  me.research = 0x8;
  assert.equal(hint(me, upgraded), 'H209');
});

test('a hit comes before the loss it causes; the counter counts down through the tick', () => {
  const speech = new MatchSpeech(0, () => 0);
  const cpu = castle(5);
  const sim = world(0x11, castle(0), cpu);
  // Two Bauernhäuser went in one tick: the first leaves one standing, the second none.
  speech.event(removal('cell', 1, 0x12), sim);
  speech.event(removal('cell', 1, 0x12), sim);
  speech.event(removal('weapon', 1, 0x31), sim);
  speech.event(removal('weapon', 0, 0x2e), sim);
  speech.event(landed(0, 1, 0x12, fullDurability(0x12), true), sim);
  assert.deepEqual(names(speech, sim), ['D203', 'D401', 'D502', 'D301', 'B209']);
  assert.deepEqual(names(speech, sim), []);
});

test('no line for what the owner tears down, or for a loss of an enemy that is not the player\'s work', () => {
  const speech = new MatchSpeech(0, () => 0);
  const sim = world(0x11);
  speech.event(removal('cell', 0, 0x12, 0, { demolished: true }), sim);
  speech.event(removal('weapon', 0, 0x2e, 0, { demolished: true }), sim);
  speech.event(removal('cell', 1, 0x13, 1), sim);
  speech.event(removal('weapon', 1, 0x31, 1), sim);
  assert.deepEqual(names(speech, sim), []);
  speech.event(removal('weapon', 1, 0x31, 1, {}, true), sim); // a fire counts as the player's
  assert.deepEqual(names(speech, sim), ['D301']);
});

test('D501 and B101: the counter of weapons was empty before the loss', () => {
  const speech = new MatchSpeech(0, () => 0);
  const sim = world(0x11);
  speech.event(removal('weapon', 1, 0x31, 0, { left: 0 }), sim);
  speech.event(removal('weapon', 0, 0x31, 1, { left: 0 }), sim);
  assert.deepEqual(names(speech, sim), ['D501', 'D301', 'B101', 'B201']);
  speech.event(removal('weapon', 1, 0x35, 0, { left: 0 }), sim); // the gold transporter has no line of its own
  assert.deepEqual(names(speech, sim), ['D501']);
});

test('B101 in the match core: a cancelled weapon order has lowered the counter once too often', () => {
  const { sim } = newGame(flat(), shots).match;
  const me = sim.castles[HUMAN]!;
  const slots = (): number[] => me.weapons.flatMap((w, slot) => (w ? [slot] : []));
  while (slots().length > 1) removeWeapon(sim, HUMAN, slots()[0]!);
  // An order for a weapon in slot `cell` goes with the building of the same number.
  const cell = me.cells.findIndex((c) => c?.type === 0x12);
  sim.actions.push({ state: 1, key: HUMAN | 8, index: cell, type: 0x24, owner: HUMAN });
  removeCell(sim, HUMAN, cell);
  const said = (events: RemovalEvent[]): string[] => {
    const speech = new MatchSpeech(HUMAN, () => 0);
    for (const what of events) speech.event({ kind: 'removal', what, by: CPU }, sim);
    return names(speech, sim);
  };
  assert.equal(me.liveWeapons, 0);
  assert.equal(said(removeWeapon(sim, HUMAN, slots()[0]!))[0], 'B101');
});

test('research spending: the last sample counts, more than twice as much', () => {
  const speech = new MatchSpeech(0, () => 0);
  const done = (side: number, id: number): SimEvent => ({ kind: 'researched', side, id });
  assert.deepEqual(names(speech, world(0x25)), []);
  speech.event(done(1, 0x5a), world(0x26)); // 400 gold
  assert.deepEqual(names(speech, world(0x30)), ['C203']); // not sampled yet
  names(speech, world(0x35));
  assert.deepEqual(names(speech, world(0x40)), ['C103', 'C203']);
  speech.event(done(0, 0x5c), world(0x41)); // 500 gold
  names(speech, world(0x45));
  assert.deepEqual(names(speech, world(0x50)), ['C203']);
  speech.event(done(0, 0x5d), world(0x51)); // 1300 in all
  names(speech, world(0x55));
  assert.deepEqual(names(speech, world(0x60)), ['C107', 'C203']);
});

test('the curve of research spending: halved when it is full, then half as many samples', () => {
  const spending = new ResearchSpending();
  const at = (sample: number, step = 16): void => spending.tick(world(5 + sample * step));
  for (let i = 0; i < 49; i++) at(i);
  spending.finished(0, 0x5e); // 4000 gold
  at(49);
  assert.equal(spending.of(0), 20); // the mean of the last two
  at(51);
  assert.equal(spending.of(0), 20);
  at(52);
  assert.equal(spending.of(0), 40);
});

test('allies are not compared with and not warned about', () => {
  const ally = castle(5, { people: 200 }, [0x34]);
  ally.team = 0;
  assert.deepEqual(names(new MatchSpeech(0, () => 0), world(0x30, castle(0), ally)), ['C203']);
});

test('in a real match the removal events reach both sides: an own loss for one, an enemy loss for the other', () => {
  const g = newGame(flat(), { ...shots, faces: () => box(200, 1000) });
  const sides = [new MatchSpeech(HUMAN, () => 0), new MatchSpeech(CPU, () => 0)];
  const heard: [Set<string>, Set<string>] = [new Set(), new Set()];
  g.onEvent = (e) => sides.forEach((s) => s.event(e, g.match.sim));
  g.onTick = () => sides.forEach((s, i) => s.tick(g.match.sim).forEach((line) => heard[i]!.add(line.name)));
  // The player only watches until the computer's balls bring down a Trebuchet.
  for (let i = 0; i < 20000 && !heard[0].has('B202') && !isOver(g); i++) tickGame(g, 1);
  assert.ok(heard[0].has('B202'), `own loss, heard ${[...heard[0]].join(' ')}`);
  assert.ok(heard[1].has('D302'), `enemy loss, heard ${[...heard[1]].join(' ')}`);
});
