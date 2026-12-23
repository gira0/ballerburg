import assert from 'node:assert/strict';
import { test } from 'node:test';
import { repairOrder } from '../src/repair.js';

// Bauernhaus (type 18): cost 500, max durability 12 (0x53516c + 18). Kanone-like cases use type 24 (300, 48).

test('a full repair of an undamaged building costs nothing', () => {
  assert.deepEqual(repairOrder(18, 12, 12, 10_000), { units: 0, spend: 0 });
});

test('a totally destroyed building costs 75 % of its price', () => {
  assert.deepEqual(repairOrder(18, 12, 0, 10_000), { units: 12, spend: 375 });
});

test('half-damaged building: price is 75 % of the missing share', () => {
  // missing 50 % of 500 * 0.75 = 187
  assert.deepEqual(repairOrder(18, 12, 6, 10_000), { units: 6, spend: 187 });
});

test('cannot pay in full: buys what the whole spendable sum allows and spends all of it', () => {
  // full repair of type 18 needs 375; with 100 gold: units = 12*100*100/(500*75) = 3
  assert.deepEqual(repairOrder(18, 12, 0, 100), { units: 3, spend: 100 });
});

test('no gold buys nothing', () => {
  assert.deepEqual(repairOrder(18, 12, 0, 0), { units: 0, spend: 0 });
});

test('a shortfall within one point of the full repair grants the point without charge', () => {
  // dur 11 of 12: missing 9 %, price = 9 % of 500 * 0.75 = 33; spendable 29 -> units = 12*29*100/37500 = 0.
  // The cash drain runs before the clamp (`0 < iVar3` in FUN_00486db0), so the clamp that raises units to
  // max - dur = 1 (1 <= 0 + 1) charges nothing.
  assert.deepEqual(repairOrder(18, 12, 11, 29), { units: 1, spend: 0 });
});

test('type without a cost is refused', () => {
  assert.throws(() => repairOrder(14, 128, 0, 10_000));
});
