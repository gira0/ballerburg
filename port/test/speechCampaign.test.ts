import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { newGame } from '../src/play.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { addCell, cellCentre, type LandedHit, type Sim, type SimEvent } from '../src/sim/state.js';
import { adviserLines, burningValue, campaignHints, campaignHit } from '../src/speechCampaign.js';
import { MatchSpeech } from '../src/speechMatch.js';

// Synthetic tables only (no game bytes), as in play.test.ts.
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = (): CollisionTables => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const GENIE = 0x1a, TOWER = 0x1b, STATUE = 0x1c, PALACE = 0x1d;

/** The placeholder match as a mission: the player on slot 0, the computer on slot `other`. */
function mission(chapter: number, level: number, other = 1): Sim {
  const { sim } = newGame(flat(), shots).match;
  sim.castles[0]!.research = 0;
  const castles = sim.castles.map((c, i) => (i === 1 ? Object.assign(c, { side: other }) : c));
  return Object.assign(sim, {
    castles, inputs: { ...sim.inputs, rules: { ...sim.inputs.rules, goals: { chapter, level, records: [] } } },
  });
}
const never = { genie: 0, magic: 0 };
const hints = (sim: Sim, seconds: number, last = never): string[] => {
  sim.clock = seconds * 16;
  return campaignHints(sim, 0, last).map((e) => e.name);
};
const palaceAt = (sim: Sim, side: number, durability: number): void => {
  sim.castles[side]!.cells.find((c) => c?.type === PALACE)!.durability = durability;
};

test('free modes greet with the chosen queen, a match without a level too', () => {
  for (const chapter of [5, 7, 8]) assert.deepEqual(hints(mission(chapter, 1), 2), ['K1000']);
  const sim = mission(8, 1);
  sim.magic.players[0]!.queen = 3;
  assert.deepEqual(hints(sim, 1), []);
  assert.deepEqual(hints(sim, 2), ['K4000']);
  const { sim: bare } = newGame(flat(), shots).match;
  assert.deepEqual(hints(bare, 2), ['K1000']);
});

test('hints by time, buildings and research', () => {
  assert.deepEqual(hints(mission(1, 1), 1499), []);
  assert.deepEqual(hints(mission(1, 1), 1500), ['K1012']);
  const sim = mission(1, 2);
  assert.deepEqual(hints(sim, 300), ['K1021']);
  addCell(sim.castles[0]!, GENIE, 26, 2, 0);
  assert.deepEqual(hints(sim, 300), []);
  assert.deepEqual(hints(sim, 480), ['K1023']);
  sim.castles[0]!.research = 0x400;
  assert.deepEqual(hints(sim, 480), []);
  assert.deepEqual(hints(mission(3, 1), 5000), []);
});

test('hints by stage', () => {
  const sim = mission(2, 6);
  assert.deepEqual(hints(sim, 480), ['K2061', 'K2062', 'K2063']);
  sim.stage = 1;
  assert.deepEqual(hints(sim, 480), ['K2063', 'K2065']);
});

test('hints on a worn palace: the ally\'s by his slot in the level record, or the own one', () => {
  const sim = mission(2, 2, 3);
  palaceAt(sim, 1, 80);
  assert.deepEqual(hints(sim, 10), []);
  palaceAt(sim, 1, 79);
  assert.deepEqual(hints(sim, 10), ['K2021']);
  const own = mission(3, 8);
  palaceAt(own, 0, 139);
  assert.deepEqual(hints(own, 10), ['K3081']);
});

test('hints on Magiertürme and lost people', () => {
  const sim = mission(4, 5);
  assert.deepEqual(hints(sim, 240), ['K4052']);
  addCell(sim.castles[1]!, TOWER, 24, 2, 0);
  assert.deepEqual(hints(sim, 240), ['K4051']);
  const idle = mission(4, 2);
  addCell(idle.castles[0]!, TOWER, 24, 2, 0);
  assert.deepEqual(hints(idle, 360), ['K4021']);
  assert.deepEqual(hints(idle, 360, { genie: 0, magic: 9 }), []);
  const plague = mission(2, 7, 3);
  assert.deepEqual(hints(plague, 10), []);
  plague.magic.players[1]!.losses = 1;
  assert.deepEqual(hints(plague, 10), ['K2071']);
});

const hit = (target: number, type: number, before = 10): LandedHit =>
  ({ target, type, x: 0, z: 0, size: 0, damage: 1, removed: false, before });

test('mission lines on damage', () => {
  const said = (sim: Sim, by: number, h: LandedHit, direct = true): string | undefined => campaignHit(sim, 0, by, h, direct)?.name;
  assert.equal(said(mission(1, 1), 0, hit(1, 0x0c)), 'K1011');
  assert.equal(said(mission(1, 1), 0, hit(1, 0x12)), undefined);
  assert.equal(said(mission(1, 1), 0, hit(1, 0x0c), false), undefined);
  assert.equal(said(mission(1, 1), 1, hit(0, 0x0c)), undefined);
  assert.equal(said(mission(1, 2), 0, hit(1, 0x12)), undefined);
  assert.equal(said(mission(1, 2), 0, hit(1, 0x13)), 'K1022');
  assert.equal(said(mission(1, 3), 1, hit(0, GENIE, 1), false), 'K1031');
  assert.equal(said(mission(1, 3), 1, hit(0, GENIE, 255)), undefined);
  assert.equal(said(mission(1, 4), 0, hit(1, PALACE)), 'K1041');
  assert.equal(said(mission(1, 7), 0, hit(1, 0), false), 'K1071');
  assert.equal(said(mission(1, 7, 2), 0, hit(1, 0)), undefined);
  assert.equal(said(mission(1, 7), 1, hit(1, 0)), undefined);
  assert.equal(said(mission(8, 1), 0, hit(1, PALACE)), undefined);
  const statue = mission(2, 5, 3);
  assert.equal(said(statue, 0, hit(1, PALACE)), undefined);
  addCell(statue.castles[1]!, STATUE, 24, 2, 0);
  assert.equal(said(statue, 0, hit(1, PALACE)), 'K2051');
  const staged = mission(3, 2, 3);
  assert.equal(said(staged, 0, hit(1, 0)), 'K3021');
  staged.stage = 1;
  assert.equal(said(staged, 0, hit(1, 0)), undefined);
});

test('Genie and Magier: idle for minutes, with gold; rain when expensive buildings burn', () => {
  const sim = mission(3, 1);
  const me = sim.castles[0]!;
  const said = (last = never): string[] => adviserLines(sim, 0, last).map((e) => e.name);
  me.wealth.gold = 2001;
  sim.clock = 0x12c1;
  assert.deepEqual(said(), []);
  addCell(me, GENIE, 26, 2, 0);
  addCell(me, TOWER, 24, 2, 0);
  assert.deepEqual(said(), ['U101', 'M101']);
  assert.deepEqual(said({ genie: 1, magic: 0x3c1 }), []);
  me.wealth.gold = 1500;
  me.researching = 0x5a;
  assert.deepEqual(said(), []);
  const [x, z] = cellCentre(me.cells.find((c) => c?.type === PALACE)!);
  sim.fires = [{ x, z, kind: 0, left: 9 }];
  assert.equal(burningValue(sim, me), 2000);
  assert.deepEqual(said(), ['M107']);
  sim.magic.players[0]!.magician.rest = 3;
  assert.deepEqual(said(), []);
});

test('MatchSpeech: finished buildings, own spells and own research reset the advisers', () => {
  const sim = mission(3, 1);
  const me = sim.castles[0]!;
  me.wealth.gold = 5000;
  addCell(me, GENIE, 26, 2, 0);
  addCell(me, TOWER, 24, 2, 0);
  const advice = (events: SimEvent[], prepare = (_: MatchSpeech): void => {}): string[] => {
    const speech = new MatchSpeech(0, () => 0);
    sim.clock = 0x1000;
    for (const e of events) speech.event(e, sim);
    prepare(speech);
    sim.clock = 0x1300;
    return speech.tick(sim).map((e) => e.name).filter((n) => /^[UM]/.test(n));
  };
  assert.deepEqual(advice([]), ['U101', 'M101']);
  assert.deepEqual(advice([{ kind: 'built', side: 1, type: GENIE }]), ['M101']);
  assert.deepEqual(advice([{ kind: 'magic', side: 0, spell: 0x6e, what: 'start' }]), ['U101']);
  assert.deepEqual(advice([{ kind: 'magic', side: 1, spell: 0x6e, what: 'start' }]), ['U101', 'M101']);
  assert.deepEqual(advice([], (speech) => {
    me.researching = 0x5a;
    speech.tick(sim);
    me.researching = 0;
  }), ['M101']);
});

test('a mission line comes before the line on the same hit', () => {
  const sim = mission(1, 4);
  const speech = new MatchSpeech(0, () => 0);
  speech.event({
    kind: 'landed', side: 0, slot: 0, type: 0x2e, shot: 1, trail: [], ticks: 1, end: 'castle', flagged: false, at: [0, 0, 0],
    hit: hit(1, PALACE), blast: [],
  }, sim);
  sim.clock = 0x11;
  assert.deepEqual(speech.tick(sim).map((e) => e.name), ['K1041', 'D201']);
});
