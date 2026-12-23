import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cprRecords, findLevels, levelPairs, relativeKey, type CprRecord } from '../src/assetFolder.js';

// synthetic manifest only, no game names or bytes
const rec = (name: string, status = 'entry', file = `entries/${name.length}_x.bin`): CprRecord => ({ name, status, file });

test('levels pair a .pln grid with its .hmm flags, sorted numerically (P8.7aa game order)', () => {
  const records = [
    rec('Level\\Level10.pln', 'entry', 'entries/a.bin'),
    rec('Level\\Level10.hmm', 'entry', 'entries/b.bin'),
    rec('Level\\Level2.pln', 'entry', 'entries/c.bin'),
    rec('Level\\Level2.hmm', 'entry', 'entries/d.bin'),
    rec('Level\\Level3.pln', 'entry', 'entries/e.bin'), // no .hmm: not a level
    rec('Level\\Level4.pln', 'entry', 'entries/f.bin'),
    rec('Level\\Level4.hmm', 'unparsed', 'entries/g.bin'), // not an entry: not a level
    rec('Level\\Level5.hmm', 'entry', 'entries/h.bin'), // no .pln: not a level
    rec('Data\\ml_phrasen.dat'),
  ];
  assert.deepEqual(levelPairs(records), [
    { id: 'Level2', grid: 'entries/c.bin', flags: 'entries/d.bin' },
    { id: 'Level10', grid: 'entries/a.bin', flags: 'entries/b.bin' },
  ]);
});

test('no level records gives no pairs', () => {
  assert.deepEqual(levelPairs([rec('Data\\x.dat')]), []);
});

test('a manifest is a CPR manifest when it has a records array; records without a file are left out', () => {
  assert.equal(cprRecords({ records: [rec('a')] })?.length, 1);
  assert.equal(cprRecords({ items: [] }), null); // images/manifest.json
  assert.equal(cprRecords({ records: [{ name: 'a' }, rec('b')] })?.length, 1);
  assert.equal(cprRecords(null), null);
  assert.equal(cprRecords('text'), null);
});

test('relativeKey drops the picked folder name', () => {
  assert.equal(relativeKey('cpr/entries/a.bin'), 'entries/a.bin');
  assert.equal(relativeKey('cpr/manifest.json'), 'manifest.json');
  assert.equal(relativeKey('lone.bin'), 'lone.bin');
});

test('the cpr folder is found from a picked folder one level up', () => {
  const manifest = { records: [rec('Level\\Level00.pln', 'entry', 'entries/h.bin'), rec('Level\\Level00.hmm', 'entry', 'entries/i.bin')] };
  const keys = ['images/manifest.json', 'cpr/manifest.json', 'cpr/entries/h.bin', 'cpr/entries/i.bin', 'assets.json'];
  const manifests = new Map<string, unknown>([
    ['images/manifest.json', { items: [] }],
    ['cpr/manifest.json', manifest],
  ]);
  const found = findLevels(keys, manifests);
  assert.deepEqual(found, { base: 'cpr/', pairs: [{ id: 'Level00', grid: 'entries/h.bin', flags: 'entries/i.bin' }] });
});

test('the cpr folder itself can be picked', () => {
  const manifest = { records: [rec('Level\\Level00.pln', 'entry', 'entries/h.bin'), rec('Level\\Level00.hmm', 'entry', 'entries/i.bin')] };
  const found = findLevels(['manifest.json', 'entries/h.bin', 'entries/i.bin'], new Map([['manifest.json', manifest]]));
  assert.equal(found?.base, '');
  assert.equal(found?.pairs.length, 1);
});

test('a level whose entry file was not picked is left out; no level at all gives null', () => {
  const manifest = { records: [rec('Level\\Level00.pln', 'entry', 'entries/h.bin'), rec('Level\\Level00.hmm', 'entry', 'entries/i.bin')] };
  assert.equal(findLevels(['manifest.json', 'entries/h.bin'], new Map([['manifest.json', manifest]])), null);
  assert.equal(findLevels(['assets.json'], new Map()), null);
});
