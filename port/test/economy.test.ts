import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BUILDING_COSTS, BUILDING_HANDLE, COST_TABLE, buildingCost, costAddr } from '../src/economy.js';

// Cost of every type 0..29 as read from the EXE cost table at 0x534f88 (notes/P8.3c-economy-cost-table.md).
// 14 and 23 carry 1200 in the table but have no building model, so they are not in BUILDING_COSTS.
const tableFromExe = [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 500, 500, 1200, 150, 0, 5000,
  500, 500, 700, 600, 700, 1200, 300, 300, 900, 900, 700, 2000];

test('every building cost equals the EXE cost table entry at its type', () => {
  for (const b of BUILDING_COSTS) assert.equal(b.cost, tableFromExe[b.type], `type ${b.type}`);
});

test('types 14 and 23 are not buildings', () => {
  assert.equal(buildingCost(14), undefined);
  assert.equal(buildingCost(23), undefined);
  assert.equal(BUILDING_COSTS.length, 28);
});

test('types are unique and cover exactly 0..29 without 14 and 23', () => {
  const expected = Array.from({ length: 30 }, (_, i) => i).filter((i) => i !== 14 && i !== 23);
  assert.deepEqual(BUILDING_COSTS.map((b) => b.type), expected);
});

test('addresses: cost at 0x534f88 + 2*type, model store inside the loader, handle slot in table', () => {
  assert.equal(COST_TABLE, 0x534f88);
  assert.equal(BUILDING_HANDLE, 0x221eb50);
  for (const b of BUILDING_COSTS) {
    assert.equal(costAddr(b.type), COST_TABLE + 2 * b.type);
    assert.ok(b.storeAddr >= 0x430000 && b.storeAddr < 0x437000, `store of type ${b.type}`);
  }
  // Schatzkammer: store 0x43314c writes 0x221ebb0 = handle slot 24 (notes/P4.6f-object-type-names.md)
  const sk = BUILDING_COSTS.find((b) => b.type === 24);
  assert.equal(sk?.model, 'Schatzkammer_z0.7do');
  assert.equal(sk?.storeAddr, 0x43314c);
  assert.equal(BUILDING_HANDLE + 4 * 24, 0x221ebb0);
  assert.equal(buildingCost(24), 300);
});

test('spot checks: prices that match the manual (notes/P0.4-manual-readme.md, matched by price in P4.6f)', () => {
  assert.equal(buildingCost(12), 500); // Turm
  assert.equal(buildingCost(18), 500); // Bauernhaus
  assert.equal(buildingCost(20), 700); // Steinmetz
  assert.equal(buildingCost(25), 300); // Windmuehle
  assert.equal(buildingCost(26), 900); // Universalgenie
});
