// Band test of the port's computer opponent on real level terrain (local media, numbers only).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
import { ComputerOpponent, Lcg } from '../dist/src/computerOpponent.js';
import { aimMetrics, median as med } from '../dist/test/aimMetrics.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { readShotTables } from '../dist/src/shotPhysics.js';

const base = ROOT + 'extracted_out/cpr/';
const manifest = JSON.parse(readFileSync(base + 'manifest.json', 'utf8'));
const stats = JSON.parse(readFileSync(ROOT + 'tools_src/golden/ai_stats.json', 'utf8'));
const TARGET = [76, 70]; // fixed target cell, as in port/test/computerOpponent.test.ts
const tables = readShotTables(new Uint8Array(readFileSync(`${ROOT}extracted/exe/Ballerburg.exe`)));

const found = new Map();
for (const r of manifest.records) {
  const m = /^Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)$/.exec(r.name);
  if (m && r.file) found.set(`${+m[1]}.${m[2]}`, base + r.file);
}

function run(terrain, level, seed) {
  const cpu = new ComputerOpponent(level, new Lcg(seed ^ 0x5a5a), tables);
  return aimMetrics(Array.from({ length: 40 }, () => cpu.fire(terrain, TARGET)));
}

const out = [];
const levels = [];
for (let lv = 0; lv < 28; lv++) {
  const pl = found.get(`${lv}.pln`), hm = found.get(`${lv}.hmm`);
  if (!pl || !hm) continue;
  const pln = readFileSync(pl), hmm = readFileSync(hm);
  if (pln.length !== 65540 || hmm.length !== 4096) continue;
  levels.push([lv, loadCollisionTables(new Uint8Array(pln), new Uint8Array(hmm))]);
}
console.log(`levels loaded: ${levels.length}`);
const keys = ['median_power', 'median_elev', 'median_heading_change', 'median_landing_shift'];
const bandKey = { median_power: 'median_power', median_elev: 'median_elev', median_heading_change: 'median_heading_change', median_landing_shift: 'median_landing_shift' };
for (const level of [1, 5, 10]) {
  const band = stats[String(level)].per_run_band;
  for (const [lv, terrain] of levels) {
    const runs = Array.from({ length: 5 }, (_, i) => run(terrain, level, 101 + i * 37));
    const got = Object.fromEntries(keys.map((k) => [k, med(runs.map((r) => r[k]))]));
    const res = keys.map((k) => {
      const [lo, hi] = band[bandKey[k]];
      return `${k.replace('median_', '')}=${Math.round(got[k] * 10) / 10}${got[k] >= lo && got[k] <= hi ? '' : '(OUT)'}`;
    });
    const fails = keys.filter((k) => { const [lo, hi] = band[bandKey[k]]; return !(got[k] >= lo && got[k] <= hi); });
    out.push({ level, lv, fails: fails.length });
    console.log(`L${level} map${String(lv).padStart(2, '0')}: ${res.join(' ')}`);
  }
}
const summary = {};
for (const o of out) summary[o.level] = summary[o.level] || { maps: 0, mapsAllInBand: 0 };
for (const o of out) { summary[o.level].maps++; if (o.fails === 0) summary[o.level].mapsAllInBand++; }
console.log(JSON.stringify(summary));

