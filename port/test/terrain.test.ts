import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { GameRand, TRE_SIZE, levelSeed, prefixTable, scatter, type Placement } from '../src/terrain.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

// synthetic data only, no game bytes
function syntheticTre(): Uint8Array {
  const tre = new Uint8Array(TRE_SIZE);
  for (let i = 0; i < tre.length; i++) tre[i] = (i * 7 + 3) & 0x0f;
  return tre;
}

test('LCG matches the MSVC rand() sequence for seed 1', () => {
  const r = new GameRand(1);
  assert.deepEqual([r.next(), r.next(), r.next(), r.next(), r.next()], [41, 18467, 6334, 26500, 19169]);
});

test('level seed is the low 16 bits of the clock (P4.2c)', () => {
  assert.equal(levelSeed(0x1abcd), 0xabcd);
  assert.equal(levelSeed(0x12345678), 0x5678);
});

test('prefix total equals the sum of the 63 x 63 scanned bytes', () => {
  const grid = syntheticTre().subarray(0, 0x1000);
  const { table, total } = prefixTable(grid);
  let sum = 0;
  for (let i = 0; i < 63; i++) for (let j = 0; j < 63; j++) sum += grid[i + 0x40 * j]!;
  assert.equal(total, sum);
  assert.equal(table[62 + 0x40 * 62], total);
});

test('scatter: 666 points per layer, placements on the cell grid, state restored', () => {
  const tre = syntheticTre();
  const { placements, state } = scatter(tre, 0x1234, 2000);
  assert.equal(placements.length, 3 * 666);
  assert.equal(state, 0x1234);
  for (const p of placements) {
    assert.ok(p.layer >= 0 && p.layer <= 2);
    assert.ok(p.x >= -32 * 0x400 && p.x <= 30 * 0x400 + 0x3ff);
    assert.ok(p.y >= -32 * 0x400 && p.y <= 30 * 0x400 + 0x3ff);
  }
  assert.deepEqual(scatter(tre, 0x1234, 2000).placements, placements); // deterministic
});

test('scatter: pre-draws advance the state exactly as rand calls do', () => {
  const tre = syntheticTre();
  const adv = new GameRand(1);
  for (let n = 0; n < 3; n++) adv.next();
  assert.equal(adv.next(), 26500);
  const a = new GameRand(1);
  for (let n = 0; n < 3; n++) a.next();
  const pre = scatter(tre, 1, 2000, 3);
  assert.deepEqual(pre.placements, scatter(tre, a.value, 2000).placements);
  assert.notDeepEqual(pre.placements, scatter(tre, 1, 2000, 0).placements);
});

test('scatter rejects a short tre table', () => {
  assert.throws(() => scatter(new Uint8Array(0x2fff), 1));
});

// ---- golden vectors (tools_src/golden/terrain_seeds.json, P7.3b): no media needed ----
interface GoldenPair {
  seed: number;
  clock_seed: number;
  forced: boolean;
  pre_draws: number;
  rand_state_after_scatter: number;
  rand_state_at_scatter_enter: number | null;
  placement_check?: { equal: boolean; points: number };
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/terrain_seeds.json`, 'utf8')) as {
  pairs: GoldenPair[];
  summary: { placement_checks: number; placement_checks_equal: number };
};

test('golden: every captured seed leaves the RNG state unchanged and the level seed is the clock', () => {
  assert.equal(golden.pairs.length, 98);
  for (const p of golden.pairs) {
    assert.equal(p.pre_draws, 0, 'all golden loads have no pre-scatter draws');
    assert.equal(p.rand_state_after_scatter, p.seed, `state after scatter, seed ${p.seed}`);
    if (!p.forced) assert.equal(levelSeed(p.clock_seed), p.seed);
    if (p.rand_state_at_scatter_enter !== null) assert.equal(p.rand_state_at_scatter_enter, p.seed);
  }
});

test('golden: the 8 placement checks recorded in the vector file all passed', () => {
  assert.equal(golden.summary.placement_checks, 8);
  assert.equal(golden.summary.placement_checks_equal, 8);
  for (const p of golden.pairs) {
    if (p.placement_check) assert.equal(p.placement_check.equal, true);
  }
});

// ---- parity with the Python reference on the local media (skipped without ./setup.sh) ----
const manifestPath = `${root}extracted_out/cpr/Main/manifest.json`;
function localLevel00Table(): Uint8Array | null {
  if (!existsSync(manifestPath)) return null;
  const base = manifestPath.slice(0, manifestPath.lastIndexOf('/'));
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { records: { name: string; file?: string }[] };
  const rec = manifest.records.find((r) => /Level\\Level00\.pln$/.test(r.name) && r.file);
  if (!rec?.file) return null;
  const bytes = readFileSync(`${base}/${rec.file}`);
  return bytes.length >= TRE_SIZE ? new Uint8Array(bytes.subarray(0, TRE_SIZE)) : null;
}

function digest(points: Placement[]): string {
  const h = createHash('sha256');
  for (const p of points) h.update(`${p.x},${p.y},${p.layer};`);
  return h.digest('hex');
}

const tre = localLevel00Table();
test(
  'parity: TypeScript scatter equals terrain_rng.py for every golden seed (local media)',
  { skip: tre ? false : 'no local media: run ./setup.sh and cpr_extract.py (see notes/P8.3g-terrain-port.md)' },
  () => {
    const seeds = [...new Set(golden.pairs.map((p) => p.seed))];
    // The k == 0 reads (T[-1] modelled as 0) are not a rare case: about half the golden seeds hit them
    // (notes/P8.3hb-terrain-k0-correction.md). The expected set comes from the Python reference, not from a list here.
    const k0Ts = seeds.filter((s) => scatter(tre!, s, 2000).zeroReads > 0).sort((a, b) => a - b);
    const py = `
import sys, json, hashlib
sys.path.insert(0, sys.argv[1])
import terrain_rng as t
tre = open(sys.argv[2], 'rb').read()[:0x3000]
out = {'digest': {}, 'zero': []}
for s in json.loads(sys.argv[3]):
    t.ZERO_READS[0] = 0
    pts, _ = t.scatter(tre, s, 2000)
    if t.ZERO_READS[0] > 0:
        out['zero'].append(s)
    out['digest'][str(s)] = hashlib.sha256(''.join(f'{x},{y},{l};' for x, y, l in pts).encode()).hexdigest()
print(json.dumps(out))
`;
    const tmp = `${root}extracted_out/terrain-parity-tre.bin`;
    writeFileSync(tmp, tre!);
    const raw = execFileSync('python3', ['-I', '-c', py, `${root}tools_src`, tmp, JSON.stringify(seeds)], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    });
    const ref = JSON.parse(raw) as { digest: Record<string, string>; zero: number[] };
    assert.deepEqual(k0Ts, [...ref.zero].sort((a, b) => a - b), 'seeds with a k == 0 read: TypeScript vs Python');
    for (const s of seeds) {
      const got = digest(scatter(tre!, s, 2000).placements);
      assert.equal(got, ref.digest[String(s)], `seed ${s}`);
    }
  },
);
