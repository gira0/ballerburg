import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT, type CollisionTables } from '../src/collision.js';
import { PALACE_TYPE } from '../src/match.js';
import {
  CPU, HUMAN, MATCH_START, aimAt, aimWeapon, buildChoices, buy, castleOf, cellsOf, currentAim, describeEvent, fireWeapon, freshEvents,
  isOver, newGame, preview, status, tickGame, weaponAim, weaponsOf, type Game,
} from '../src/play.js';
import type { ShotTables } from '../src/shotPhysics.js';

// Synthetic tables only (no game bytes): flat ground and a fixed shot speed, as in aim.test.ts.
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const flat = (): CollisionTables => ({ heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) });
const TREBUCHET = 0x26;
const slotOf = (g: Game, type: number): number => weaponsOf(g).find((w) => w.type === type)!.slot;

test('buying checks the price, the place and the gold, and the piece stands after the next tick', () => {
  const g = newGame(flat(), shots);
  assert.equal(buy(g, 17).ok, false, 'Superwaffe costs 5000, more than the start gold');
  assert.equal(buy(g, 14).ok, false, 'type 14 is not a building');
  assert.ok(buildChoices().every((b) => b.type !== PALACE_TYPE && b.cost > 0));
  const before = cellsOf(g, HUMAN).length;
  assert.deepEqual(buy(g, 27), { ok: true }, 'Magierturm costs 900');
  assert.equal(status(g).cash, MATCH_START.gold - 900);
  assert.equal(buy(g, 27).reason, 'Not enough gold.');
  tickGame(g, 2);
  assert.equal(cellsOf(g, HUMAN).length, before + 1);
});

test('a bought weapon is listed, with its platform under it', () => {
  const g = newGame(flat(), shots);
  assert.equal(buy(g, 0x22).ok, true);
  tickGame(g, 2);
  const w = weaponsOf(g).at(-1)!;
  assert.equal(w.name, 'Katapult');
  assert.ok(cellsOf(g, HUMAN).some((c) => c.type === 0x1f && c.durability > 0));
  assert.ok(freshEvents(g).includes('Katapult is ready.'));
});

test('a weapon turns to the aim, fires once and reloads', () => {
  const g = newGame(flat(), shots);
  const slot = slotOf(g, TREBUCHET);
  const start = currentAim(g, slot)!;
  assert.deepEqual(fireWeapon(g, slot, { ...start, heading: (start.heading + 512) & 4095 }), { ok: true });
  assert.equal(weaponsOf(g).find((w) => w.slot === slot)!.refusal, 'turning');
  // 45 degrees are 90 steps of half a degree, one per tick.
  tickGame(g, 89);
  assert.equal(g.fired[HUMAN], 0);
  tickGame(g, 3);
  assert.equal(g.fired[HUMAN], 1);
  tickGame(g, 10);
  assert.equal(fireWeapon(g, slot, start).reason, 'The weapon is reloading.');
  assert.ok(weaponsOf(g).find((w) => w.slot === slot)!.reload > 200);
  tickGame(g, 300);
  assert.equal(g.fired[HUMAN], 1, 'one order, one shot');
  assert.equal(weaponsOf(g).find((w) => w.slot === slot)!.refusal, undefined);
});

test('a weapon turns as soon as its aim changes, so that it fires at once later', () => {
  const g = newGame(flat(), shots);
  const slot = slotOf(g, TREBUCHET);
  const start = currentAim(g, slot)!, to = { ...start, heading: (start.heading + 512) & 4095 };
  aimWeapon(g, slot, to);
  tickGame(g, 600); // the turn (90 steps) and the first reload
  assert.equal(g.fired[HUMAN], 0, 'aiming alone does not fire');
  assert.deepEqual(fireWeapon(g, slot, to), { ok: true });
  tickGame(g, 2);
  assert.equal(g.fired[HUMAN], 1, 'no turning left to wait for');
});

test('the preview uses the steps and limits of the weapon and ends where its shot is aimed', () => {
  const g = newGame(flat(), shots);
  const slot = slotOf(g, TREBUCHET);
  assert.equal(weaponAim(g, slot, { heading: 100, elevation: 1000, power: 20 }).elevation, 38 * 11, 'fixed elevation');
  const [col, row] = preview(g, HUMAN, slot, aimAt(g, slot, g.anchors.cpu))!.cells.at(-1)!;
  assert.ok(Math.hypot(col - g.anchors.cpu[0], row - g.anchors.cpu[1]) < 5);
});

test('the same seed and orders give the same match; the computer castle fires too', () => {
  const play = () => {
    const g = newGame(flat(), shots, 7);
    for (let i = 0; i < 40; i++) {
      for (const w of weaponsOf(g)) if (w.refusal === undefined) fireWeapon(g, w.slot, aimAt(g, w.slot, g.anchors.cpu));
      tickGame(g, 16);
    }
    return g;
  };
  const [a, b] = [play(), play()];
  assert.deepEqual(status(a), status(b));
  assert.deepEqual(freshEvents(a), freshEvents(b));
  assert.ok(a.fired[CPU]! > 0);
});

test('a scripted player fires at the CPU palace until a castle falls', () => {
  const g = newGame(flat(), shots);
  const aims = weaponsOf(g).map((w) => aimAt(g, w.slot, g.anchors.cpu));
  while (!isOver(g) && status(g).tick < 100_000) {
    // Shots cost gold, and this player neither builds nor taxes. A poor player only wins with luck.
    castleOf(g, HUMAN).wealth.gold = 90_000;
    for (const w of weaponsOf(g)) if (w.refusal === undefined) fireWeapon(g, w.slot, aims[w.slot]!);
    tickGame(g, 16);
  }
  const s = status(g);
  assert.equal(s.over, true);
  assert.ok(s.result.length > 0);
  assert.ok(castleOf(g, HUMAN).lost !== castleOf(g, CPU).lost);
  assert.equal(freshEvents(g).at(-1), 'Round over.');
});

test('event text covers hits, misses and the round end', () => {
  const landed = { kind: 'landed', side: HUMAN, slot: 0, type: 0x26, shot: 1, trail: [], ticks: 9, flagged: false, at: [0, 0, 0], blast: [] } as const;
  assert.equal(describeEvent({ ...landed, end: 'ground' }), 'You shot missed.');
  const hit = { target: CPU, type: 0, x: 0, z: 0, size: 256, damage: 12, removed: false };
  assert.equal(describeEvent({ ...landed, end: 'castle', hit }), "You hit CPU's castle for 12.");
  const blast = [{ ...hit, damage: 5 }, { ...hit, damage: 3, removed: true }];
  assert.equal(describeEvent({ ...landed, end: 'castle', hit, blast }), "You hit CPU's castle for 20, cell destroyed.");
  assert.equal(describeEvent({ ...landed, end: 'ground', blast }), "You hit CPU's castle for 8, cell destroyed.");
  assert.equal(describeEvent({ kind: 'explosion', type: 0x16, at: [0, 0, 0], blast }), "An explosion hit CPU's castle for 8, cell destroyed.");
  assert.equal(describeEvent({ kind: 'explosion', type: 0x16, at: [0, 0, 0], blast: [] }), undefined);
  assert.equal(describeEvent({ kind: 'lost', side: 0 }), undefined);
  assert.equal(describeEvent({ kind: 'over', losers: [CPU] }), 'Round over.');
});
