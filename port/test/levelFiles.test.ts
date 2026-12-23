import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GRID_CELLS,
  LEVEL_RECORD_NAMES,
  LOADER_NAME,
  LOADER_READ_SIZE,
  LevelFormatError,
  RECORD_SIZE,
  countFillCells,
  parseHmm,
  type LevelRecordName,
} from '../src/levelFiles.js';

// synthetic data only, no game bytes
test('parses a synthetic .hmm record: count, heights, texture id and orientation', () => {
  const bytes = new Uint8Array(RECORD_SIZE.hmm);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, GRID_CELLS, true);
  view.setInt16(4, -300, true); // cell 0, table A
  view.setInt16(4 + 2 * (GRID_CELLS - 1), 12, true); // last cell, table A
  const tableB = 4 + 2 * GRID_CELLS;
  view.setUint16(tableB, 0x0307, true); // cell 0: orientation 3, texture 7
  view.setUint16(tableB + 2 * (GRID_CELLS - 1), 0xcdcd, true);
  const grid = parseHmm(bytes);
  assert.equal(grid.count, GRID_CELLS);
  assert.equal(grid.heights[0], -300);
  assert.equal(grid.heights[GRID_CELLS - 1], 12);
  assert.equal(grid.textureIds[0], 7);
  assert.equal(grid.orientations[0], 3);
  assert.equal(countFillCells(grid), 1);
});

test('rejects a .hmm record of the wrong size or count', () => {
  assert.throws(() => parseHmm(new Uint8Array(12288)), LevelFormatError);
  const bytes = new Uint8Array(RECORD_SIZE.hmm);
  new DataView(bytes.buffer).setUint32(0, 16383, true);
  assert.throws(() => parseHmm(bytes), LevelFormatError);
});

test('loader read sizes follow the one-step cycle of the CPR names', () => {
  for (const name of LEVEL_RECORD_NAMES) {
    assert.equal(RECORD_SIZE[name], LOADER_READ_SIZE[LOADER_NAME[name]], name);
  }
  assert.equal(LOADER_READ_SIZE.pln, 65540);
});

// Real media: needs extracted/ (./setup.sh) and the CPR manifest from tools_src/cpr_extract.py.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const manifestPath = `${root}extracted_out/cpr/Main/manifest.json`;
const haveMedia = existsSync(`${root}extracted/Data/Main.cpr`) && existsSync(manifestPath);
const skipReason = 'no local media: run ./setup.sh and python3 -I tools_src/cpr_extract.py extracted/Data/Main.cpr --out extracted_out/cpr/Main';

// Exceptions to the one-step rule, as in notes/P2.4e-pln-tre-size-mismatch.md (level, CPR name) -> size or null (missing).
const EXCEPTIONS = new Map<string, number | null>([
  ['07.hmm', 12288],
  ['07.pln', 106],
  ['08.him', null],
  ['27.tre', 2546199],
]);

interface Found {
  level: number;
  name: LevelRecordName | 'jpg';
  path: string;
  size: number;
}

function findRecords(): Found[] {
  const base = manifestPath.slice(0, manifestPath.lastIndexOf('/'));
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as {
    records: { name: string; file?: string }[];
  };
  const out: Found[] = [];
  for (const r of manifest.records) {
    const m = /Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)$/.exec(r.name);
    if (!m || !r.file) continue;
    const path = `${base}/${r.file}`;
    if (!existsSync(path)) continue;
    out.push({ level: Number(m[1]), name: m[2] as Found['name'], path, size: readFileSync(path).length });
  }
  return out;
}

test('local media: 28 level slots, record sizes match the loader cycle', { skip: haveMedia ? false : skipReason }, () => {
  const found = findRecords();
  const levels = new Set(found.map((f) => f.level));
  assert.equal(levels.size, 28, 'level count');
  assert.deepEqual([...levels].sort((a, b) => a - b), Array.from({ length: 28 }, (_, i) => i));

  const slots = new Map(found.map((f) => [`${String(f.level).padStart(2, '0')}.${f.name}`, f]));
  let matched = 0;
  const seen = new Map<string, number | null>();
  for (let lv = 0; lv < 28; lv++) {
    for (const name of LEVEL_RECORD_NAMES) {
      const key = `${String(lv).padStart(2, '0')}.${name}`;
      const f = slots.get(key);
      if (EXCEPTIONS.has(key)) {
        seen.set(key, f ? f.size : null);
        continue;
      }
      assert.ok(f, `${key} missing`);
      assert.equal(f.size, RECORD_SIZE[name], `${key} size`);
      matched++;
    }
  }
  assert.equal(matched, 136, 'matching slots');
  assert.deepEqual(seen, EXCEPTIONS, 'exceptions');
});

test('local media: every full .hmm parses to 16384 cells with 255 fill cells', { skip: haveMedia ? false : skipReason }, () => {
  const hmms = findRecords().filter((f) => f.name === 'hmm' && f.size === RECORD_SIZE.hmm);
  assert.equal(hmms.length, 27, 'full hmm records');
  for (const f of hmms) {
    const grid = parseHmm(readFileSync(f.path));
    assert.equal(grid.count, GRID_CELLS, `${f.level}`);
    assert.equal(countFillCells(grid), 255, `level ${f.level} fill cells`);
  }
});

test('local media: Level07.hmm is the known short record and is refused', { skip: haveMedia ? false : skipReason }, () => {
  const f = findRecords().find((r) => r.level === 7 && r.name === 'hmm');
  assert.ok(f, 'Level07.hmm present');
  assert.equal(f.size, 12288);
  assert.throws(() => parseHmm(readFileSync(f.path)), LevelFormatError);
});
