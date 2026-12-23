import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BUILD_ORDER_END,
  BUILD_ORDER_KIND_0_TO_2,
  LETTER_STRINGS,
  buildOrderCodes,
  letterBit,
  letterLoop,
  letterMaskCovered,
} from '../src/buildOrder.js';

const ALL = 0xffffffff;

test('letter strings: 12 letters each, ending in n (0x6e), four sets at 0x535480..0x5354b0', () => {
  assert.equal(LETTER_STRINGS.length, 4);
  for (const s of LETTER_STRINGS) {
    assert.equal(s.length, 13);
    assert.equal(s[12], 0x6e);
  }
});

test('letter bit is (c + 6) & 31: Z is bit 0, n is bit 20', () => {
  assert.equal(letterBit(0x5a), 1);
  assert.equal(letterBit(0x6e), 1 << 20);
  assert.equal(letterBit(0x64), 1 << 10); // d
});

test('loop stops after four level-mask letters even if the string goes on', () => {
  const r = letterLoop(LETTER_STRINGS[0]!, ALL, 0);
  assert.deepEqual(r, { matched: 0, seen: 4 });
  const all = letterLoop(LETTER_STRINGS[0]!, ALL, ALL);
  assert.deepEqual(all, { matched: 4, seen: 4 });
});

test('a letter counts as matched only when both the level mask and the player flags have it', () => {
  // S2 = ] d h _ \ Z ... ; level mask {], d, h, _}, player flags {], d}
  const M = (letterBit(0x5d) | letterBit(0x64) | letterBit(0x68) | letterBit(0x5f)) >>> 0;
  const P = (letterBit(0x5d) | letterBit(0x64)) >>> 0;
  assert.deepEqual(letterLoop(LETTER_STRINGS[2]!, M, P), { matched: 2, seen: 4 });
});

test('letters outside the level mask are skipped and do not count as seen', () => {
  // S1 = d \ Z f e [ ] _ b c ` ^ n ; mask {d} only: seen 1 at d, then the loop runs to n
  const r = letterLoop(LETTER_STRINGS[1]!, letterBit(0x64), letterBit(0x64));
  assert.deepEqual(r, { matched: 1, seen: 1 });
});

test('the loop stops at n, so a mask bit only on n is seen once and then the loop ends', () => {
  const r = letterLoop(LETTER_STRINGS[3]!, letterBit(0x6e), 0);
  assert.deepEqual(r, { matched: 0, seen: 1 });
});

test('letterMaskCovered is (M & P) == M', () => {
  assert.equal(letterMaskCovered(0, 0), true);
  assert.equal(letterMaskCovered(0x3, 0x1), false);
  assert.equal(letterMaskCovered(0x3, 0x3), true);
  assert.equal(letterMaskCovered(0x3, 0x7), true);
  assert.equal(letterMaskCovered(0x80000000, 0x80000000), true);
});

test('build-order string of kinds 0..2: 16 codes then 0x11, three & rewrites, 13 building codes', () => {
  assert.equal(BUILD_ORDER_KIND_0_TO_2[BUILD_ORDER_KIND_0_TO_2.length - 1], BUILD_ORDER_END);
  const codes = buildOrderCodes(BUILD_ORDER_KIND_0_TO_2);
  assert.equal(codes.length, 16);
  assert.deepEqual(codes.slice(0, 3), [0x26, 0x26, 0x26]);
  const buildings = codes.filter((c) => c !== 0x26);
  assert.equal(buildings.length, 13);
  assert.ok(buildings.every((c) => c >= 0x22 && c <= 0x35));
});
