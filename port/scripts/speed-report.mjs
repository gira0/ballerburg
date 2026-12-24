// Time per tick, scene build time, draw calls and triangles of the match on a small and a large level, with 2 and 4
// castles (P8.7d; notes/P8.7d-speed.md). Prints numbers only and fails when a count is above its limit; times are only
// printed, since they depend on the machine. The picture is drawn headless without a graphics card (SwiftShader), so
// its frame times say nothing about a real one.
// Needs `npm run assets`, `npm run build` and Playwright. Usage: node scripts/speed-report.mjs <Graphics folder> [level ...]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseLayoutDoc } from '../dist/src/castleLayout.js';
import { loadCollisionTables } from '../dist/src/collision.js';
import { LanSim, lanCastles } from '../dist/src/net/lanSim.js';
import { readShotTables } from '../dist/src/shotPhysics.js';

const [graphics, ...levelArgs] = process.argv.slice(2);
if (!graphics) {
  console.error('usage: node scripts/speed-report.mjs <Graphics folder> [level ...]');
  process.exit(2);
}
/** The levels with four castles that hold the fewest and the most buildings at the start. */
const LEVELS = levelArgs.length ? levelArgs.map(Number) : [6, 12];
const SEATS = [2, 4];
const TICKS = 10000, SEED = 7;
/**
 * Most draw calls, triangles and WebGL state queries of one frame: about a quarter above what levels 6 and 12 need
 * (notes/P8.7d-speed.md). A query makes the page wait for the graphics card, so a frame may have none.
 */
const LIMITS = { calls: 530, triangles: 230000, queries: 0 };

const root = fileURLToPath(new URL('../../', import.meta.url));
const cpr = `${root}extracted_out/port/cpr/`;
const exe = `${root}extracted/exe/Ballerburg.exe`;
const dist = `${root}port/dist/`;
const doc = parseLayoutDoc(JSON.parse(readFileSync(`${cpr}castle_layouts.json`, 'utf8')));
const files = new Map(JSON.parse(readFileSync(`${cpr}manifest.json`, 'utf8')).records
  .filter((r) => r.status === 'entry').map((r) => [r.name.toLowerCase(), cpr + r.file]));
const shots = readShotTables(new Uint8Array(readFileSync(exe)));

/** A match in which every castle is played by the computer at its highest level: the most work a tick has. */
function busyMatch(level, seats) {
  const name = `level\\level${String(level).padStart(2, '0')}`;
  const terrain = loadCollisionTables(readFileSync(files.get(`${name}.pln`)), readFileSync(files.get(`${name}.hmm`)));
  const castles = lanCastles(doc, level, seats);
  const lan = new LanSim({ level: `Level${level}`, terrain, shots, castles }, SEED, seats);
  for (const castle of lan.sim.castles) {
    castle.kind = 1;
    castle.level = 10;
  }
  return lan;
}

function timeTicks(level, seats) {
  const lan = busyMatch(level, seats);
  const times = [], hashes = [];
  let launches = 0;
  while (times.length < TICKS && !lan.sim.over) {
    const t = performance.now();
    lan.tick();
    times.push(performance.now() - t);
    launches += lan.events.splice(0).filter((e) => e.kind === 'launch').length;
    if (times.length % 256 === 0) hashes.push(lan.hash());
  }
  hashes.push(lan.hash());
  times.sort((a, b) => a - b);
  let h = 0;
  for (const v of hashes) h = Math.imul(h ^ v, 0x01000193) >>> 0;
  return { ticks: times.length, launches, mean: times.reduce((a, b) => a + b, 0) / times.length,
    p99: times[Math.floor(0.99 * times.length)], max: times.at(-1), hash: h.toString(16).padStart(8, '0') };
}

/** The page of the measurement: the match page's own stage on a canvas of its size, without the page's controls. */
const PAGE = `<!doctype html><meta charset="utf-8"><style>canvas{width:1000px;height:600px}</style>
<canvas id="battle"></canvas><input type="file" id="cpr" webkitdirectory><input type="file" id="graphics" webkitdirectory>
<input type="file" id="exe">
<script type="module">
import { GameFiles } from '/src/render/gameFiles.js';
import { BattleStage } from '/src/ui/battleStage.js';
import { loadCollisionTables } from '/src/collision.js';
import { parseLayoutDoc } from '/src/castleLayout.js';
import { LanSim, lanCastles } from '/src/net/lanSim.js';
import { readShotTables } from '/src/shotPhysics.js';

const count = { calls: 0, triangles: 0, queries: 0 };
const add = (mode, vertices, instances) => {
  count.calls++;
  count.triangles += instances * (mode === WebGL2RenderingContext.TRIANGLE_STRIP ? vertices - 2 : vertices / 3);
};
for (const [name, of] of Object.entries({ drawArrays: (a) => [a[0], a[2], 1], drawElements: (a) => [a[0], a[1], 1],
  drawArraysInstanced: (a) => [a[0], a[2], a[3]], drawElementsInstanced: (a) => [a[0], a[1], a[4]] })) {
  const real = WebGL2RenderingContext.prototype[name];
  WebGL2RenderingContext.prototype[name] = function (...args) { add(...of(args)); return real.apply(this, args); };
}

for (const name of ['getParameter', 'isEnabled', 'getError']) {
  const real = WebGL2RenderingContext.prototype[name];
  WebGL2RenderingContext.prototype[name] = function (...args) { count.queries++; return real.apply(this, args); };
}

const files = new GameFiles();
const picked = (list) => [...list].map((f) => ({ path: (f.webkitRelativePath || f.name).replace(/^[^/]*\\//, ''),
  read: async () => new Uint8Array(await f.arrayBuffer()) }));
let stage, lan;
const hour = (value) => Object.defineProperty(stage.running.nature, 'hour', { value, configurable: true });

window.measure = {
  async load(level, seats, seed) {
    for (const id of ['cpr', 'graphics', 'exe']) await files.add(picked(document.getElementById(id).files));
    const name = 'level\\\\level' + String(level).padStart(2, '0');
    const terrain = loadCollisionTables(await files.record(name + '.pln'), await files.record(name + '.hmm'));
    const doc = parseLayoutDoc(await (await fetch('/layouts.json')).json());
    const shots = readShotTables(await files.program());
    lan = new LanSim({ level: name, terrain, shots, castles: lanCastles(doc, level, seats) }, seed, seats);
    for (const castle of lan.sim.castles) Object.assign(castle, { kind: 1, level: 10 });
    stage = new BattleStage(document.getElementById('battle'), files);
    let t = performance.now();
    await stage.load(level);
    const loadMs = performance.now() - t;
    t = performance.now();
    stage.start(lan.game);
    // These two go by the clock of the machine: without them the picture hashes are the same in every run.
    stage.running.nature.step = () => {};
    stage.running.shake.shift = () => [0, 0, 0];
    this.frame();
    return { loadMs, startMs: performance.now() - t };
  },
  /** Draws one frame: its counts, and the time until it is on the canvas. */
  frame() {
    count.calls = count.triangles = count.queries = 0;
    const t = performance.now();
    stage.draw(1);
    const submit = performance.now() - t;
    const gl = document.getElementById('battle').getContext('webgl2');
    const pixels = new Uint8Array(4 * gl.drawingBufferWidth * gl.drawingBufferHeight);
    gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let h = 0x811c9dc5;
    for (let i = 0; i < pixels.length; i += 1) h = Math.imul(h ^ pixels[i], 0x01000193) >>> 0;
    return { ...count, submit, ms: performance.now() - t, hash: h.toString(16).padStart(8, '0') };
  },
  /** The whole map, as after a level load. */
  map() { stage.camera.lookAt(0, 0, 1500); },
  /** Midnight, with the moon and stars in the sky. */
  night() { hour(0xc0); stage.lookAtCastle(0); },
  day() { hour(0x40); },
  /** Middle time in draw() over frames drawn one after the other: what the page's own thread spends on a picture. */
  median(frames) {
    const times = [];
    for (let i = 0; i < frames; i++) {
      const t = performance.now();
      stage.draw(1);
      times.push(performance.now() - t);
    }
    return times.sort((a, b) => a - b)[frames >> 1];
  },
  castle() { stage.lookAtCastle(0); },
  /** Runs the match, then says how long a picture of the changed castles takes to build and draw. */
  run(ticks) {
    stage.run(ticks, () => lan.tick());
    lan.events.length = 0;
    return this.frame();
  },
};
</script>`;

const types = { '.js': 'text/javascript' };
const server = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (url === '/') return res.writeHead(200, { 'content-type': 'text/html' }).end(PAGE);
  if (url === '/layouts.json') return res.writeHead(200, { 'content-type': 'application/json' }).end(readFileSync(`${cpr}castle_layouts.json`));
  const file = path.join(dist, url);
  if (!file.startsWith(dist) || !existsSync(file) || statSync(file).isDirectory()) return res.writeHead(404).end();
  return res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});

async function picture(browser, level, seats) {
  const page = await browser.newPage({ viewport: { width: 1000, height: 600 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.setInputFiles('#cpr', path.resolve(cpr));
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', exe);
  const build = await page.evaluate((a) => window.measure.load(...a), [level, seats, SEED]);
  const views = {};
  for (const view of ['castle', 'map', 'night']) {
    await page.evaluate((v) => window.measure[v](), view);
    await page.evaluate(() => window.measure.frame()); // the first frame of a view uploads what it shows
    views[view] = await page.evaluate(() => window.measure.frame());
  }
  const median = await page.evaluate(() => window.measure.median(200));
  await page.evaluate(() => window.measure.day());
  // Three minutes of play: shots, smoke, craters and damaged buildings.
  let play = { calls: 0, triangles: 0, queries: 0, submit: 0, hashes: [] };
  for (let i = 0; i < 90; i++) {
    const f = await page.evaluate(() => window.measure.run(32));
    play = { calls: Math.max(play.calls, f.calls), triangles: Math.max(play.triangles, f.triangles),
      queries: Math.max(play.queries, f.queries), submit: Math.max(play.submit, f.submit), hashes: [...play.hashes, f.hash] };
  }
  views.play = { ...play, hash: play.hashes.reduce((h, v) => Math.imul(h ^ parseInt(v, 16), 0x01000193) >>> 0, 0).toString(16).padStart(8, '0') };
  const after = await page.evaluate(() => window.measure.median(200));
  await page.close();
  if (errors.length) throw new Error(errors.join(' | '));
  return { build, views, median, after };
}

const { chromium } = createRequire(import.meta.url)('playwright');
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const over = [];
try {
  for (const level of LEVELS) {
    for (const seats of SEATS) {
      if (!lanCastles(doc, level, seats)) continue;
      const at = `level ${level}, ${seats} castles`;
      const t = timeTicks(level, seats);
      console.log(`${at}: ${t.ticks} ticks, ${t.launches} shots; tick mean ${t.mean.toFixed(3)} ms, p99 ${t.p99.toFixed(3)} ms, `
        + `max ${t.max.toFixed(1)} ms; state ${t.hash}`);
      const { build, views, median, after } = await picture(browser, level, seats);
      console.log(`  scene: level load ${build.loadMs.toFixed(0)} ms, match start to first picture ${build.startMs.toFixed(0)} ms; `
        + `draw() median of 200 frames: `
        + `${median.toFixed(2)} ms at night, ${after.toFixed(2)} ms by day after the play`);
      for (const [view, f] of Object.entries(views)) {
        console.log(`  ${view}: ${f.calls} draw calls, ${f.triangles} triangles, ${f.queries} queries, ${view === 'play' ? 'worst ' : ''}draw() ${f.submit.toFixed(1)} ms; picture ${f.hash}`);
        for (const [key, limit] of Object.entries(LIMITS)) if (limit && f[key] > limit) over.push(`${at}, ${view}: ${f[key]} ${key}, limit ${limit}`);
      }
    }
  }
} finally {
  await browser.close();
  server.close();
}
for (const line of over) console.log(`OVER ${line}`);
process.exit(over.length ? 1 : 0);
