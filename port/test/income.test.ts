import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NO_GATES, applyIncome, countBuildings, kindRow, type IncomeState, type SlotCounts } from '../src/income.js';

// Kind rows 0..2 read from 0x5354ce + 20*kind (P8.3cb). Pot order here is pot 1..4 (DAT_0237f4e0, dc, e4, e8).

const start = (base: number, pots: [number, number, number, number] = [0, 0, 0, 0], cash = 0): IncomeState => ({
  base,
  cash,
  pots,
});

test('kind rows 0..2 sum to 100 and index their threshold by kind', () => {
  for (const k of [0, 1, 2]) {
    const row = kindRow(k);
    assert.equal(row.pct.reduce((a, b) => a + b, 0), 100);
    assert.equal(row.thresholdIndex, k);
  }
  assert.deepEqual(kindRow(0).pct, [30, 15, 30, 25]);
  assert.deepEqual(kindRow(1).pct, [35, 10, 30, 25]);
  assert.deepEqual(kindRow(2).pct, [25, 20, 25, 30]);
});

test('kinds 3..7 are refused until their rows are traced', () => {
  for (const k of [3, 4, 5, 6, 7]) assert.throws(() => kindRow(k));
});

test('a building group counts complete and pending slots when asked', () => {
  const slots: SlotCounts[] = Array.from({ length: 18 }, () => ({ complete: 0, pending: 0 }));
  slots[5] = { complete: 2, pending: 1 }; // Bauernhaus (type 18) is slot 5
  slots[2] = { complete: 1, pending: 0 };
  slots[3] = { complete: 0, pending: 2 };
  slots[4] = { complete: 3, pending: 0 };
  assert.equal(countBuildings(slots, 18, false), 2);
  assert.equal(countBuildings(slots, 18, true), 3);
  // type 14 is in group {2, 3, 4}: complete 1 + 0 + 3 = 4, pending adds 2
  assert.equal(countBuildings(slots, 14, false), 4);
  assert.equal(countBuildings(slots, 14, true), 6);
  // type 0 is in group {0, 1}, both empty
  assert.equal(countBuildings(slots, 0, true), 0);
});

test('a type outside the counter table is refused', () => {
  const slots: SlotCounts[] = Array.from({ length: 18 }, () => ({ complete: 0, pending: 0 }));
  assert.throws(() => countBuildings(slots, 48, false));
});

test('with every gate closed the base is split into the kind percentages', () => {
  // Erfinder 0 is open (no Erfinder), so pot 3 is thirded; Steinmetz 0 moves a third of pot 1 to pot 4.
  const out = applyIncome(start(1000, [0, 0, 0, 0], 0), 0, { ...NO_GATES, erfinder: 0, steinmetz: 0 });
  assert.deepEqual(out.pots, [267, 250, 0, 483]);
  assert.equal(out.base, 0);
  assert.equal(out.cash, 1000);
});

test('a pot above 3000 is capped and the excess is shared out', () => {
  // pot 1 gets 300 on top of 2990 -> 3290 -> cap 3000, excess 290, a quarter is 72 to each pot, 2 goes cash -> base.
  const out = applyIncome(start(1000, [2990, 0, 0, 0], 5000), 0, { ...NO_GATES, erfinder: 0, steinmetz: 0 });
  assert.equal(out.cash, 5998);
  assert.equal(out.base, 2);
  assert.deepEqual(out.pots, [2131, 346, 0, 1511]);
});

test('the Schatzkammer branch moves pot 3 into pot 4 when the build order is complete', () => {
  // base 2000 and no Schatzkammer: pot 4 takes pot 3 (600), a quarter of pot 2 (75) and a fifth of pot 1 (120).
  const out = applyIncome(start(2000), 0, {
    ...NO_GATES,
    schatzkammer: 0,
    buildOrderDone: true,
    erfinder: 1,
    steinmetz: 1,
    stageDone: false,
    shortValue: 0,
  });
  // then Steinmetz is closed (stage not done), the build-order tenth takes 48 from pot 1, and the short tail moves 22.
  assert.deepEqual(out.pots, [454, 181, 0, 1365]);
  assert.equal(out.base, 0);
});

test('the Schatzkammer branch does nothing without a complete build order', () => {
  const withOrder = applyIncome(start(2000), 0, { ...NO_GATES, schatzkammer: 0, buildOrderDone: true, shortValue: 100 });
  const without = applyIncome(start(2000), 0, { ...NO_GATES, schatzkammer: 0, buildOrderDone: false, shortValue: 100 });
  assert.notDeepEqual(withOrder.pots, without.pots);
});

test('four matched letters move a sixth of the pot 3 percentage to the other pots', () => {
  // Erfinder is built and the mask test fails, so the split is not redistributed by the Erfinder step.
  const closed = { ...NO_GATES, erfinder: 1, letterMaskSatisfied: false, steinmetz: 1, stageDone: false };
  const plain = applyIncome(start(1000), 0, closed);
  const bonus = applyIncome(start(1000), 0, { ...closed, letterCount: 4 });
  // pct 30/15/30/25 with t = 30/6 = 5 becomes 35/20/15/30
  assert.deepEqual(plain.pots, [300, 150, 300, 250]);
  assert.deepEqual(bonus.pots, [350, 200, 150, 300]);
});

test('income is conserved between pots, cash and base when the caps do not trigger', () => {
  const input = start(1234, [10, 20, 30, 40], 77);
  const out = applyIncome(input, 2, { ...NO_GATES, erfinder: 0, steinmetz: 0, shortValue: 100 });
  const potsBefore = input.pots.reduce((a, b) => a + b, 0);
  const potsAfter = out.pots.reduce((a, b) => a + b, 0);
  // cash rises by exactly what the base lost to the pots (no caps, no excess)
  assert.equal(out.cash - input.cash, input.base - out.base);
  assert.equal(potsAfter - potsBefore, input.base - out.base);
});
