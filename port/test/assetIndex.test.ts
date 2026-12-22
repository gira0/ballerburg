import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildAssetIndex } from '../src/assetIndex.js';

// synthetic data only, no game names
test('joins names to decoded images', () => {
  const index = buildAssetIndex(
    [{ file: 'entries/a.bin', names: ['Dir\\b.tga', 'Dir\\a.tga'] }, { file: 'entries/c.bin', names: [] }],
    [
      { src: 'entries/a.bin', kind: 'tga', status: 'ok', w: 2, h: 3, out: 'a.png' },
      { src: 'entries/c.bin', kind: 'bmp', status: 'ok', w: 1, h: 1, out: 'c.png' },
      { src: 'entries/d.bin', kind: 'other', status: 'skipped' },
    ],
  );
  assert.deepEqual(index.assets.map((a) => [a.name, a.png]), [['Dir/a.tga', 'a.png'], ['Dir/b.tga', 'a.png']]);
  assert.deepEqual(index.unnamed, ['c.png']);
});
