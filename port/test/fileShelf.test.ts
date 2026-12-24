import assert from 'node:assert/strict';
import { test } from 'node:test';
import { wantedFiles } from '../src/fileShelf.js';

// synthetic names only; the storage itself is checked in a browser by scripts/keep-files-check.cjs
const file = (path: string): File => {
  const f = new File(['x'], path.slice(path.lastIndexOf('/') + 1));
  Object.defineProperty(f, 'webkitRelativePath', { value: path.includes('/') ? path : '' });
  return f;
};
const kept = (slot: Parameters<typeof wantedFiles>[0], ...paths: string[]): string[] =>
  wantedFiles(slot, paths.map(file)).map((f) => f.path);

test('a converted folder is kept with its paths, also from one level above', () => {
  const cpr = ['cpr/manifest.json', 'cpr/castles.json', 'cpr/castle_layouts.json', 'cpr/entries/a.bin', 'cpr/raw/b.bin'];
  assert.deepEqual(kept('folder', ...cpr, 'cpr/notes.txt'), cpr);
  assert.deepEqual(kept('folder', 'port/cpr/manifest.json', 'port/cpr/entries/a.bin').length, 2);
});

test('a folder without a manifest and files of other kinds are not kept', () => {
  assert.deepEqual(kept('folder', 'home/entries/a.bin', 'home/letter.doc'), []);
  assert.deepEqual(kept('exe', 'photo.jpg'), []);
  assert.deepEqual(kept('exe', 'Ballerburg.exe'), ['Ballerburg.exe']);
  assert.deepEqual(kept('graphics', 'Graphics/A.TEX', 'Graphics/readme.txt'), ['Graphics/A.TEX']);
  assert.deepEqual(kept('sound', 'Sound/Speech/1.mp3', 'Sound/x.wav'), ['Sound/Speech/1.mp3']);
});
