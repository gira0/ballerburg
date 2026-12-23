// Band test of the port's computer opponent with start and target taken from the castle cells (P8.3mb).
// Local media, numbers only. Needs extracted_out/cpr (cpr_extract.py) and extracted_out/cpr/castles.json
// (castle_anchors.py --out). Usage: node scripts/band-castle-cells.mjs [--cells castles|fixed] [--maps 0,5] [--pairs] [--golden]
//   castles  every ordered pair of the level's four castles, 5 runs per pair (default)
//   fixed    the synthetic cells of P8.3ma, (40, 80) to (76, 70)
// --golden compares the powers with the 16 measured in-match shots of tools_src/golden/shots.json on map 0.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { START_CELL, POWER_MAX, cellToWorld, worldToCell } from '../dist/src/aim.js';
import { ComputerOpponent, Lcg, headingDiff, solvePower } from '../dist/src/computerOpponent.js';
import { loadCollisionTables, surfaceAt } from '../dist/src/collision.js';
import { anchorCell, parseCastleDoc } from '../dist/src/castles.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const base = `${ROOT}extracted_out/cpr/`;
const json = (p) => JSON.parse(readFileSync(p, 'utf8'));
const args = process.argv.slice(2);
const opt = (name, dflt) => (args.includes(name) ? args[args.indexOf(name) + 1] : dflt);
const cells = opt('--cells', 'castles');
const only = opt('--maps', '') === '' ? undefined : new Set(opt('--maps', '').split(',').map(Number));
const stats = json(`${ROOT}tools_src/golden/ai_stats.json`);
const doc = parseCastleDoc(json(`${base}castles.json`));

// Speed and drag per weapon type as measured in the running game (tools_src/golden/shots.json).
const phys = new Map(json(`${ROOT}tools_src/golden/shots.json`).map((s) => [s.type, s]));
const tables = {
  speed: (t) => phys.get(t).speed,
  drag: (t) => ({ num: phys.get(t).drag_num, den: phys.get(t).drag_den }),
};
const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)];

// The loader's reads: Level%.2d.pln (heights) and Level%.2d.hmm (flags).
const files = new Map(json(`${base}manifest.json`).records.filter((r) => r.file).map((r) => [r.name, base + r.file]));
const levels = [];
for (const lv of doc.levels) {
  if (only && !only.has(lv.level)) continue;
  const id = String(lv.level).padStart(2, '0');
  const pln = files.get(`Level\\Level${id}.pln`), hmm = files.get(`Level\\Level${id}.hmm`);
  if (!pln || !hmm) { console.log(`map${id}: skipped, no pln/hmm`); continue; }
  const p = readFileSync(pln), h = readFileSync(hmm);
  if (p.length !== 65540 || h.length !== 4096) { console.log(`map${id}: skipped, sizes ${p.length} ${h.length}`); continue; }
  const at = lv.castles.map((c) => anchorCell(c.centre));
  const pairs = cells === 'fixed' ? [['fixed', START_CELL, [76, 70]]]
    : at.flatMap((a, i) => at.flatMap((b, j) => (i === j ? [] : [[`${i}>${j}`, a, b]])));
  levels.push({ level: lv.level, terrain: loadCollisionTables(new Uint8Array(p), new Uint8Array(h)), pairs });
}
console.log(`maps loaded: ${levels.length}, cells: ${cells}`);

if (args.includes('--golden')) {
  const map0 = levels.find((l) => l.level === 0);
  if (!map0) throw new Error('--golden needs map 0');
  const diffs = [];
  for (const s of phys0()) {
    const [sx, sy, sz] = s.start;
    const [ex, , ez] = s.last_position.map((v, i) => v + s.end_velocity[i]);
    const power = solvePower(tables, map0.terrain, s.head, s.elev, worldToCell(ex, ez), worldToCell(sx, sz), s.type);
    if (s.power <= POWER_MAX) diffs.push(power - s.power);
    console.log(`type ${s.type} elev ${s.elev} distance ${Math.round(Math.hypot(ex - sx, ez - sz))}: power game ${s.power} port ${power}, start above ground ${surfaceAt(map0.terrain, sx, sz) - sy}, gravity ${s.gravity}`);
  }
  console.log(`port minus game power: ${Math.min(...diffs)}..${Math.max(...diffs)} over ${diffs.length} shots with game power <= ${POWER_MAX}`);
  process.exit(0);
}
/** The shots measured inside a match (all on map 0, see tools_src/castle_frame_runtime.py). */
function phys0() { return json(`${ROOT}tools_src/golden/shots.json`).filter((s) => s.in_match); }

function run(terrain, level, seed, from, to) {
  const cpu = new ComputerOpponent(level, new Lcg(seed ^ 0x5a5a), tables, from);
  const shots = Array.from({ length: 40 }, () => cpu.fire(terrain, to));
  const hc = [], ls = [];
  for (let i = 1; i < shots.length; i++) {
    hc.push(Math.abs(headingDiff(shots[i].aim.heading, shots[i - 1].aim.heading)));
    const [x0, z0] = cellToWorld(...shots[i - 1].landing), [x1, z1] = cellToWorld(...shots[i].landing);
    ls.push(Math.hypot(x1 - x0, z1 - z0));
  }
  const tgt = cellToWorld(...to);
  return {
    median_power: med(shots.map((s) => s.aim.power)),
    median_elev: med(shots.map((s) => s.aim.elevation)),
    median_heading_change: med(hc),
    median_landing_shift: med(ls),
    miss: med(shots.map((s) => { const w = cellToWorld(...s.landing); return Math.hypot(w[0] - tgt[0], w[1] - tgt[1]); })),
    capped: shots.filter((s) => s.aim.power === POWER_MAX).length / shots.length,
  };
}

const KEYS = ['median_power', 'median_elev', 'median_heading_change', 'median_landing_shift'];
const summary = {};
for (const cpu of [1, 5, 10]) {
  const band = stats[cpu].per_run_band;
  const inBand = (k, v) => v >= band[k][0] && v <= band[k][1];
  const s = summary[cpu] = { maps: 0, mapsAllIn: 0, pairs: 0, pairsAllIn: 0, pairIn: Object.fromEntries(KEYS.map((k) => [k, 0])), out: [] };
  for (const { level, terrain, pairs } of levels) {
    const all = [];
    for (const [name, a, b] of pairs) {
      const runs = Array.from({ length: 5 }, (_, i) => run(terrain, cpu, 101 + i * 37, a, b));
      all.push(...runs);
      const got = Object.fromEntries([...KEYS, 'miss', 'capped'].map((k) => [k, med(runs.map((r) => r[k]))]));
      s.pairs++;
      for (const k of KEYS) if (inBand(k, got[k])) s.pairIn[k]++;
      if (KEYS.every((k) => inBand(k, got[k]))) s.pairsAllIn++;
      if (args.includes('--pairs')) {
        console.log(`  L${cpu} map${level} ${name}: ${Object.entries(got).map(([k, v]) => `${k.replace('median_', '')}=${Math.round(v * 100) / 100}${k in band && !inBand(k, v) ? '(OUT)' : ''}`).join(' ')}`);
      }
    }
    // One number per map: the median over all runs (the game's matches draw the castle slots anew).
    const got = Object.fromEntries(KEYS.map((k) => [k, med(all.map((r) => r[k]))]));
    s.maps++;
    const bad = KEYS.filter((k) => !inBand(k, got[k]));
    if (bad.length === 0) s.mapsAllIn++;
    else s.out.push(`map${level} ${bad.map((k) => `${k.replace('median_', '')}=${Math.round(got[k])}`).join(' ')}`);
    console.log(`L${cpu} map${String(level).padStart(2, '0')}: ${KEYS.map((k) => `${k.replace('median_', '')}=${Math.round(got[k] * 10) / 10}${inBand(k, got[k]) ? '' : '(OUT)'}`).join(' ')}`);
  }
}
console.log(JSON.stringify(summary, null, 1));
