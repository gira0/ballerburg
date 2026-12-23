import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CELL_STRIDE,
  DIRECT_DAMAGE,
  DIRECT_DAMAGE_TABLE_VA,
  OWNER_STRIDE,
  AREA_DAMAGE,
  FULL_DURABILITY,
  applyAreaHit,
  applyDamage,
  startingDurability,
  areaDamageForType,
  fullDurability,
  isBelowHalfDurability,
  applyDirectHit,
  areaDamage,
  cellOffset,
  decodeHitId,
  directDamage,
  isCellHit,
} from '../src/damage.js';

// Direct damage per hit type t = 0..24 as read from the EXE table at 0x5356f0 (notes/P4.22a-hit-types-caps.md;
// tools_src/hit_damage_table.py --selfcheck). Values are unverified against game behaviour until P7.5.
const exeDamage = [12, 8, 12, 12, 12, 0, 0, 0, 0, 4, 4, 24, 16, 16, 1, 40, 16, 1, 40, 0, 32, 12, 32, 40, 24];

test('table addresses and length match the EXE reader', () => {
  assert.equal(DIRECT_DAMAGE_TABLE_VA, 0x5356f0);
  assert.equal(DIRECT_DAMAGE.length, 25);
  assert.deepEqual([...DIRECT_DAMAGE], exeDamage);
  assert.equal(DIRECT_DAMAGE.filter((v) => v === 0).length, 5);
});

test('direct damage per named weapon (t = cost id - 0x22)', () => {
  assert.equal(directDamage(0), 12); // Katapult, id 34
  assert.equal(directDamage(11), 24); // Arcaballista, id 45
  assert.equal(directDamage(15), 40); // Dicke Luise, id 49
  assert.equal(directDamage(14), 1); // Raketenwerfer II, id 48
});

test('unknown or out-of-range hit types do nothing', () => {
  assert.equal(directDamage(25), 0);
  assert.equal(directDamage(-1), 0);
  assert.equal(directDamage(1.5), 0);
  assert.equal(directDamage(7), 0); // id 41: no name, damage byte 0
});

test('hit id split: owner bits 16-17, cell in the low word, class in 0xf00000', () => {
  const id = 0x100000 | (3 << 16) | 137;
  assert.deepEqual(decodeHitId(id), { owner: 3, cell: 137, cls: 0x100000 });
  assert.equal(isCellHit(id), true);
  // a cannon or object id uses another class and is not a castle-cell hit
  assert.equal(isCellHit(0x200000 | 5), false);
  // owner bits above 1 are masked: owner is 0..3
  assert.equal(decodeHitId(0x100000 | (7 << 16)).owner, 3);
});

test('cell offset: owner * 0x160c + cell * 12', () => {
  assert.equal(OWNER_STRIDE, 0x160c);
  assert.equal(CELL_STRIDE, 12);
  assert.equal(cellOffset(0, 0), 0);
  assert.equal(cellOffset(0, 1), 12);
  assert.equal(cellOffset(3, 137), 3 * 0x160c + 137 * 12);
});

test('direct hit: cell survives when durability is above the damage', () => {
  assert.deepEqual(applyDirectHit(50, 0), { durability: 38, removed: false });
});

test('direct hit: equal durability and damage removes the cell (not below)', () => {
  assert.deepEqual(applyDamage(12, 12), { durability: 12, removed: true });
  assert.deepEqual(applyDirectHit(12, 0), { durability: 12, removed: true });
});

test('direct hit: zero damage weapon never removes a cell with durability', () => {
  assert.deepEqual(applyDirectHit(1, 5), { durability: 1, removed: false });
  // with zero durability any hit, even zero damage, removes it (0 >= 0)
  assert.equal(applyDamage(0, 0).removed, true);
});

test('two direct hits in sequence: subtract, then remove', () => {
  let r = applyDirectHit(30, 15); // 40 damage would remove it; 40 > 30
  assert.deepEqual(r, { durability: 30, removed: true });
  r = applyDirectHit(100, 15);
  assert.deepEqual(r, { durability: 60, removed: false });
  r = applyDirectHit(r.durability, 15);
  assert.deepEqual(r, { durability: 20, removed: false });
  r = applyDirectHit(r.durability, 15);
  assert.equal(r.removed, true);
});

test('area damage: flag 0x40 lowers a value above 1 by one', () => {
  assert.equal(areaDamage(3, 0x40), 2);
  assert.equal(areaDamage(3, 0), 3);
  assert.equal(areaDamage(18, 0x40 | 0x01), 17);
});

test('area damage: a value of 1 or 0 is not lowered further', () => {
  assert.equal(areaDamage(1, 0x40), 1);
  assert.equal(areaDamage(0, 0x40), 0);
});

test('area hit with zero damage skips the cell (EXE 0x405950), even at durability 0', () => {
  assert.deepEqual(applyAreaHit(0, 0, 0), { durability: 0, removed: false });
  assert.deepEqual(applyAreaHit(5, 0, 0x40), { durability: 5, removed: false });
  // a value of 1 with flag 0x40 is not lowered, so it still hits for 1
  assert.deepEqual(applyAreaHit(1, 1, 0x40), { durability: 1, removed: true });
});

test('area hit uses the reduced damage on durability', () => {
  assert.deepEqual(applyAreaHit(10, 3, 0x40), { durability: 8, removed: false });
  assert.deepEqual(applyAreaHit(10, 3, 0), { durability: 7, removed: false });
  assert.deepEqual(applyAreaHit(2, 3, 0x40), { durability: 2, removed: true });
});

// Area and full-durability per cell type, EXE 0x535190 and 0x53516c (P8.3i; tools_src/cell_damage_tables.py --selfcheck).
test('cell type tables have 64 entries; area table is the full table shifted by 36', () => {
  assert.equal(AREA_DAMAGE.length, 64);
  assert.equal(FULL_DURABILITY.length, 64);
  for (let t = 0; t + 36 < 64; t++) assert.equal(AREA_DAMAGE[t], FULL_DURABILITY[t + 36], `type ${t}`);
});

test('area damage per type: named values from the table', () => {
  assert.equal(areaDamageForType(18), 3);
  assert.equal(areaDamageForType(36), 18);
  assert.equal(areaDamageForType(61), 150);
  assert.equal(areaDamageForType(0), 0);
  assert.equal(areaDamageForType(64), 0);
  assert.equal(areaDamageForType(-1), 0);
});

test('area rule: the owner flag 0x40 lowers only values above 1 (type 20 has value 1)', () => {
  assert.equal(areaDamageForType(20), 1);
  assert.equal(areaDamage(areaDamageForType(20), 0x40), 1);
  assert.equal(areaDamage(areaDamageForType(18), 0x40), 2);
});

test('full durability per type and the half-durability threshold (full >> 1)', () => {
  assert.equal(fullDurability(14), 128);
  assert.equal(fullDurability(40), 0);
  assert.equal(fullDurability(99), 0);
  assert.equal(isBelowHalfDurability(63, 14), true); // 63 < 64
  assert.equal(isBelowHalfDurability(64, 14), false); // not below 64
  // a type with full durability 0 is always "below half" only for durability 0 and above: 0 < 0 is false
  assert.equal(isBelowHalfDurability(0, 40), false);
});

test('starting durability of a new cell is FULL_DURABILITY[type] when slot +0x1e is 0 (EXE 0x408100)', () => {
  for (const type of [0, 5, 12, 14, 16, 29, 36, 53, 63]) {
    assert.equal(startingDurability(type, 0), fullDurability(type));
  }
  assert.equal(startingDurability(14, 0x1000), 0);
  assert.equal(startingDurability(29, 1), 0);
});
