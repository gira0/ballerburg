// The record bytes that only the match or a spell reads (P2.13), on a hand-made record; no game files are needed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLevelRecord, RECORD_BYTES } from '../src/campaign/levelRecord.js';

test('shared loss, the start of rain and fog and the enemy view are read from their bytes', () => {
  const v = new DataView(new ArrayBuffer(RECORD_BYTES));
  v.setUint16(0xc4, 0x4003, true);
  v.setUint8(0xf3, 5);
  v.setUint8(0xf4, 2);
  v.setUint8(0x107, 1);
  const rec = parseLevelRecord(new Uint8Array(v.buffer));
  assert.deepEqual([rec.sharedLoss, rec.rainStart, rec.fogStart, rec.enemyView], [0x4003, 5, 2, true]);
  assert.equal(parseLevelRecord(new Uint8Array(RECORD_BYTES)).enemyView, false);
});
