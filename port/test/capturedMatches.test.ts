// Matches of the running game, captured on 2026-12-24 (P8.3pj; notes/P8.3pj-port-follows-captures.md), against the port:
// turns and round ends (turns.json), the gold and people of a whole Strategie match (economy.json), durability (damage.json).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { applyAreaHit, applyDirectHit, areaDamageForType } from '../src/damage.js';
import { NO_GATES, applyIncome, kindRow } from '../src/income.js';
import { losers, newMatch, tickMatch, type Match } from '../src/match.js';
import { removeCell, removeWeapon } from '../src/removal.js';
import type { ShotTables } from '../src/shotPhysics.js';
import { giveOrder, shotCost, type Order } from '../src/sim/orders.js';
import { createSim, tickSim } from '../src/sim/sim.js';
import { TYPE_FARM, TYPE_PALACE, type CastleSetup } from '../src/sim/state.js';

const read = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL(`../../../tools_src/golden/${name}`, import.meta.url), 'utf8')) as T;

const terrain = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const shots: ShotTables = { speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418 };
const castle = (col: number, over: Partial<CastleSetup> = {}): CastleSetup => ({
  start: { col, row: 0, type: 0 }, pieces: [[TYPE_PALACE, 12, 8], [12, 20, 10], [0x2f, 20, 10]],
  level: 0, kind: 0, gold: 500, income: 12, tax: 30, people: 0, weaponCap: 8, ...over,
});

// ---- turns and round ends ----

interface RoundEnd {
  run: string; mode: 'hotseat' | 'schnell' | 'action'; tick: number | null; loser_side: number; limit_byte: number;
  active_player: number; palace_removed: number | null; palace_tick: number | null; winner_side: number | null; empty_slots: number[];
}
const turnsGolden = read<{ turns: Record<string, { tick: number; turn_counter: number; player: number }[]>; round_ends: RoundEnd[] }>('turns.json');

/** A HotSeat match whose castle 0 is the side `first`, which is on turn at the start, and castle 1 the other one. */
const hotSeat = (limitMinutes: number): Match => newMatch({
  chapter: 5, level: 9, terrain, shots, gravity: 34, seed: 1, castles: [castle(-20, { limitMinutes }), castle(10, { limitMinutes })],
});

/** One tick; returns its number. */
function step(m: Match): number {
  const tick = m.sim.clock;
  tickMatch(m);
  return tick;
}

test('HotSeat turns pass on the captured ticks', () => {
  let seen = 0;
  for (const turns of Object.values(turnsGolden.turns)) {
    const sides = [turns[1]?.player, turns[0]!.player];
    const m = hotSeat(0);
    for (const want of turns) {
      let tick = -1;
      while (m.turn.turn < want.turn_counter) tick = step(m);
      assert.equal(tick, want.tick);
      if (sides[0] !== undefined) assert.equal(sides[m.turn.current], want.player);
      seen += 1;
    }
  }
  assert.equal(seen, 44);
});

test('HotSeat rounds end on the captured ticks with the captured loser', () => {
  const ends = turnsGolden.round_ends.filter((e) => e.mode === 'hotseat');
  assert.equal(ends.length, 7);
  for (const end of ends) {
    const turns = turnsGolden.turns[end.run]!;
    const other = [0, 1, 2, 3].find((s) => s !== turns[0]!.player && !end.empty_slots.includes(s))!;
    const sides = [other, turns[0]!.player];
    const m = hotSeat(end.limit_byte);
    let tick = -1;
    while (!m.sim.over) {
      if (m.sim.clock === end.palace_tick) removeCell(m.sim, sides.indexOf(end.palace_removed!), 0);
      const onTurn = m.turn.current;
      tick = step(m);
      if (m.sim.over) assert.equal(sides[onTurn], end.active_player, end.run);
    }
    assert.equal(tick, end.tick, end.run);
    assert.deepEqual(losers(m).map((i) => sides[i]), [end.loser_side], end.run);
  }
});

test('Schnellspiel and Action rounds end on the captured ticks', () => {
  const ends = turnsGolden.round_ends.filter((e) => e.mode !== 'hotseat' && e.tick !== null);
  assert.equal(ends.length, 3);
  for (const end of ends) {
    const m = newMatch({
      chapter: 8, level: 1, terrain, shots, gravity: 34, seed: 1, mode: end.mode === 'action' ? 0 : 1, castles: [castle(-20), castle(10)],
    });
    // In Action the tick of the last weapon's fall was not captured; any after the check before will do.
    const falls = end.palace_tick ?? end.tick! - 31;
    let tick = -1;
    while (!m.sim.over) {
      if (m.sim.clock === falls) {
        if (end.mode === 'action') removeWeapon(m.sim, 1, 0);
        else removeCell(m.sim, 1, 0);
      }
      tick = step(m);
    }
    assert.deepEqual([tick, losers(m)], [end.tick, [1]], end.run);
  }
});

test('at a turn change the check still sees the side whose turn ends (0x415012 before 0x41583a)', () => {
  const m = hotSeat(0);
  while (m.sim.clock < 480) step(m);
  for (const side of [0, 1]) removeCell(m.sim, side, 0);
  assert.equal(step(m), 480);
  assert.deepEqual([m.sim.over, losers(m)], [true, [0]]);
});

// ---- economy ----

interface GoldRow {
  s: number; player: number; event: 'start' | 'income' | 'cpu_income' | 'purchase' | 'shot' | 'repair';
  amount: number; gold: number; id: number | null; people: number; people_after: number; tax: number; tax_after: number;
}
const economy = read<{ human: number; rows: GoldRow[] }>('economy.json');

test('a whole captured Strategie match: the castle of the person has the same gold and people at every income', () => {
  const rows = economy.rows.filter((r) => r.player === economy.human);
  const incomes = rows.filter((r) => r.event === 'income');
  assert.equal(incomes.length, 200);
  /** Tick of a moment: the incomes are 32 ticks apart, and in between the time runs evenly. */
  const tickAt = (s: number): number => {
    const next = incomes.findIndex((r) => r.s > s);
    const a = incomes[next - 1]!, b = incomes[next]!;
    return Math.round(32 * (next - 1 + (s - a.s) / (b.s - a.s)));
  };
  const sim = createSim([
    castle(-20, { people: 15, pieces: [[TYPE_PALACE, 12, 8], [TYPE_FARM, 4, 9], [TYPE_FARM, 4, 12], [TYPE_FARM, 4, 15]] }), castle(10),
  ], { terrain, shots, gravity: 34, rules: { action: false, buildingLimit: 200 } }, 1);
  const me = sim.castles[0]!;

  const orders = new Map<number, Order[]>();
  const costs = new Map<number, number>();
  const sites: Record<number, [number, number]> = { 18: [4, 18], 24: [8, 18], 25: [12, 18], 26: [16, 18] };
  for (const { s, event, id, amount } of rows) {
    if (event === 'purchase') {
      // Paid when the order starts, one tick after it was given.
      const site = sites[id!];
      const order: Order = site ? { k: 'build', type: id!, b: site[0], c: site[1] } : { k: 'research', id: id! };
      const at = tickAt(s) - 1;
      orders.set(at, [...(orders.get(at) ?? []), order]);
    } else if (event === 'shot' || event === 'repair') {
      costs.set(tickAt(s), (costs.get(tickAt(s)) ?? 0) + amount);
    }
  }
  const got = [], want = [];
  let peopleOff = 0;
  for (const [n, row] of incomes.entries()) {
    // Tax and people were read once a second, before and after the income. Its amount tells which tax was in force.
    const between = Array.from({ length: Math.abs(row.tax_after - row.tax) / 5 + 1 }, (_, i) => Math.min(row.tax, row.tax_after) + 5 * i);
    const tax = between.find((t) => row.amount === 6 + Math.trunc((row.people_after * 12 * t) / 800)) ?? row.tax;
    if (n > 0 && me.tax !== tax) assert.equal(giveOrder(sim, 0, { k: 'tax', tax }), undefined);
    while (sim.clock <= 32 * n) {
      for (const order of orders.get(sim.clock) ?? []) assert.equal(giveOrder(sim, 0, order), undefined, JSON.stringify(order));
      me.wealth.gold += costs.get(sim.clock) ?? 0;
      tickSim(sim);
    }
    got.push([n, me.wealth.gold]);
    want.push([n, row.gold]);
    if (me.wealth.people !== row.people && me.wealth.people !== row.people_after) peopleOff += 1;
  }
  assert.deepEqual(got, want);
  assert.equal(peopleOff, 0);
  // Every captured shot was a Katapult's (0x22), without a Munitionsfabrik.
  for (const { event, amount } of economy.rows) if (event === 'shot') assert.equal(-amount, shotCost(sim, me, 0x22));
});

test('the computer castle splits its income into the captured amounts', () => {
  const rows = economy.rows.filter((r) => r.event === 'cpu_income');
  assert.equal(rows.length, 108);
  // Level 1 splits every 240 ticks, after the income of that tick. People and tax between two splits were not captured.
  const income = (people: number, tax: number): number => 6 + Math.trunc((people * 12 * tax) / 800);
  // The gold that may be left over from the split before.
  let left = new Set([500]);
  for (let i = 0; i < rows.length; i += 4) {
    const k = i / 4;
    const steps = k === 0 ? 1 : Math.floor((k * 240) / 32) - Math.floor(((k - 1) * 240) / 32);
    const amounts = rows.slice(i, i + 4).map((r) => r.amount);
    const before = rows[Math.max(0, i - 4)]!, now = rows[i]!;
    const people = [before.people_after, now.people, now.people_after], taxes = [before.tax_after, now.tax, now.tax_after];
    const least = steps * income(Math.min(...people), Math.min(...taxes)), most = steps * income(Math.max(...people), Math.max(...taxes));
    const rests = new Set<number>();
    for (const rest of left) {
      for (let base = rest + least; base <= rest + most; base++) {
        if (!kindRow(0).pct.every((pct, pot) => Math.trunc((base * pct) / 100) === amounts[pot])) continue;
        const next = applyIncome({ base, cash: 0, pots: [0, 0, 0, 0] }, 0, NO_GATES);
        assert.equal(next.cash, amounts.reduce((sum, v) => sum + v));
        rests.add(next.base);
      }
    }
    assert.ok(rests.size > 0, `split ${k}: ${amounts}`);
    left = rests;
  }
});

// ---- damage ----

test('captured hits leave the durability of the port', () => {
  const { events } = read<{ events: {
    path: 'direct' | 'area'; t: number; cell_type: number; durability_before: number; durability_after: number | null; removed: boolean;
  }[] }>('damage.json');
  assert.equal(events.length, 360);
  for (const e of events) {
    const { durability, removed } = e.path === 'direct'
      ? applyDirectHit(e.durability_before, e.t) : applyAreaHit(e.durability_before, areaDamageForType(e.cell_type), 0);
    assert.equal(removed, e.removed, JSON.stringify(e));
    if (!removed) assert.equal(durability, e.durability_after, JSON.stringify(e));
  }
});
