import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GRID_CELLS,
  LEVEL_RECORD_NAMES,
  LOADER_READ_SIZE,
  LevelFormatError,
  RECORD_SIZE,
  countFillCells,
  parseHmm,
  type LevelRecordName,
} from '../src/levelFiles.js';

// synthetic data only, no game bytes
test('parses a synthetic grid record (pln): count, heights, texture id and orientation', () => {
  const bytes = new Uint8Array(RECORD_SIZE.pln);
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

test('rejects a grid record of the wrong size or count', () => {
  assert.throws(() => parseHmm(new Uint8Array(RECORD_SIZE.tre)), LevelFormatError);
  assert.throws(() => parseHmm(new Uint8Array(RECORD_SIZE.hmm)), LevelFormatError); // the 4096-byte flags record
  const bytes = new Uint8Array(RECORD_SIZE.pln);
  new DataView(bytes.buffer).setUint32(0, 16383, true);
  assert.throws(() => parseHmm(bytes), LevelFormatError);
});

test('loader read sizes equal the sizes of the CPR records with the same name', () => {
  for (const name of LEVEL_RECORD_NAMES) {
    assert.equal(RECORD_SIZE[name], LOADER_READ_SIZE[name], name);
  }
  assert.equal(LOADER_READ_SIZE.pln, 65540);
});

// Real media: needs extracted/ (./setup.sh) and the port's asset output (npm run assets in port/).
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
const manifestPath = `${root}extracted_out/port/cpr/manifest.json`;
const haveMedia = existsSync(`${root}extracted/Data/Main.cpr`) && existsSync(manifestPath);
const skipReason = 'no local media: run ./setup.sh, then npm run assets in port/';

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

test('local media: 28 levels, each with all five records at the size of its name', { skip: haveMedia ? false : skipReason }, () => {
  const found = findRecords();
  const levels = new Set(found.map((f) => f.level));
  assert.deepEqual([...levels].sort((a, b) => a - b), Array.from({ length: 28 }, (_, i) => i), 'level numbers');

  const slots = new Map(found.map((f) => [`${String(f.level).padStart(2, '0')}.${f.name}`, f]));
  let matched = 0;
  for (let lv = 0; lv < 28; lv++) {
    for (const name of LEVEL_RECORD_NAMES) {
      const key = `${String(lv).padStart(2, '0')}.${name}`;
      const f = slots.get(key);
      assert.ok(f, `${key} missing`);
      assert.equal(f.size, RECORD_SIZE[name], `${key} size`);
      matched++;
    }
  }
  assert.equal(matched, 140, 'matching slots');
});

test('local media: every level grid (pln) parses to 16384 cells with 255 fill cells', { skip: haveMedia ? false : skipReason }, () => {
  const grids = findRecords().filter((f) => f.name === 'pln');
  assert.equal(grids.length, 28, 'grid records');
  for (const f of grids) {
    const grid = parseHmm(readFileSync(f.path));
    assert.equal(grid.count, GRID_CELLS, `${f.level}`);
    assert.equal(countFillCells(grid), 255, `level ${f.level} fill cells`);
  }
});

test('local media: Level07 has a full grid (pln) and a 4096-byte flags record (hmm)', { skip: haveMedia ? false : skipReason }, () => {
  const records = findRecords().filter((r) => r.level === 7);
  const grid = records.find((r) => r.name === 'pln');
  const flags = records.find((r) => r.name === 'hmm');
  assert.ok(grid, 'Level07.pln present');
  assert.ok(flags, 'Level07.hmm present');
  assert.equal(grid.size, RECORD_SIZE.pln);
  assert.equal(flags.size, RECORD_SIZE.hmm);
  assert.throws(() => parseHmm(readFileSync(flags.path)), LevelFormatError);
});
