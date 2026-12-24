// Headless check of the time of day, the moving parts and the camera shake in the 3D match (P8.4fm, P8.4ea).
// Usage (after `npm run build`):
//   node scripts/match-day-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// Plays mission 1.2, whose day passes, and mission 3.5, where it is always night. Prints numbers only. The pictures show
// game art: they are only written when a folder is given; never commit or share them. Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/match-day-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };
const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

async function open(browser, mission, errors) {
  const page = await browser.newPage({ viewport: { width: 900, height: 600 }, deviceScaleFactor: 1 });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html?mission=${mission}`);
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /in 3D\. Start|No 3D/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.getElementById('start').disabled);
  await page.evaluate(() => window.ballerburgPlay.start());
  return page;
}

/** In the page: runs ticks, draws, and gives the hour, the mean brightness and the time that draw() took. */
const look = (page, ticks) => page.evaluate((n) => {
  const play = window.ballerburgPlay, stage = play.stage();
  play.run(n);
  const before = performance.now();
  stage.draw(1);
  const ms = performance.now() - before;
  const gl = document.getElementById('battle').getContext('webgl2'), { drawingBufferWidth: w, drawingBufferHeight: h } = gl;
  const pixels = new Uint8Array(4 * w * h);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
  return { ms, bright: sum / (0.75 * pixels.length), error: gl.getError(), over: play.state().over, tick: play.state().tick, ...stage.counts() };
}, ticks);

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const shoot = async (page, name) => { if (pictures) await page.screenshot({ path: path.join(pictures, `${name}.png`) }); };
  try {
    const day = await open(browser, '1_2', errors);
    const seen = [];
    for (let i = 0; i <= 12; i++) {
      const s = await look(day, i === 0 ? 0 : 512);
      assert(s.error === 0, `WebGL error ${s.error}`);
      assert(s.over || Math.abs(s.hour - (s.tick % 8192) / 32) < 1e-6, `hour ${s.hour} at tick ${s.tick}`);
      seen.push(s);
      if (i % 4 === 0) await shoot(day, `day-${Math.round(s.hour)}`);
    }
    const noon = seen[4], last = seen.at(-1);
    assert(last.over || last.bright < 0.6 * noon.bright, `midnight ${last.bright} is not darker than noon ${noon.bright}`);
    console.log(`mission 1.2: ${seen.map((s) => `${s.hour.toFixed(0)}: ${s.bright.toFixed(0)}`).join(', ')} (hour tile: brightness)${last.over ? ', match over' : ''}`);
    // The flags move between two pictures, a shock under the camera moves the picture as a whole, and a hit burns a tree.
    const moves = await day.evaluate(async () => {
      const stage = window.ballerburgPlay.stage(), { camera } = stage;
      const { nature, shake: { map } } = stage.running;
      stage.draw(1);
      const flags = JSON.stringify(nature.motion);
      await new Promise((r) => setTimeout(r, 60));
      stage.draw(1);
      const moved = flags !== JSON.stringify(nature.motion);
      // No waiting from here on: with a tick in between the wave would have left the cell under the camera.
      const eyes = [], { draw } = stage.view;
      stage.view.draw = function (...args) { eyes.push([...camera.eye()]); return draw.apply(this, args); };
      const rest = [...camera.eye()];
      const cell = (v) => Math.min(32767, Math.max(-32768, v * 51.2));
      map.clear();
      stage.draw(1);
      map.add(cell(rest[0]), cell(rest[2]), 60);
      stage.draw(1);
      stage.view.draw = draw;
      const far = (e) => Math.hypot(...e.map((v, k) => v - rest[k]));
      const before = stage.counts().burnt, tree = nature.trees.find((t) => t.picture <= 2);
      nature.scorch(1, tree.x * 51.2, tree.z * 51.2, 600);
      stage.draw(1);
      return { calm: far(eyes[0]), shaken: far(eyes[1]), after: far(camera.eye()), flags: moved, burnt: stage.counts().burnt - before };
    });
    assert(moves.burnt > 0, 'a hit burns no tree');
    assert(moves.flags, 'flags and clouds stand still');
    assert(moves.calm === 0 && moves.shaken > 0 && moves.after === 0, `camera ${JSON.stringify(moves)}`);
    const times = [];
    for (let i = 0; i < 60; i++) times.push((await look(day, 1)).ms);
    times.sort((a, b) => a - b);
    console.log(`camera at rest, shaken by ${moves.shaken.toFixed(1)} units, back at rest; ${moves.burnt} trees burnt by one hit; draw() with one tick: median ${times[30].toFixed(1)} ms`);
    await day.close();

    const night = await open(browser, '3_5', errors);
    const [a, b] = [await look(night, 0), await look(night, 512)];
    assert(a.hour === 0xc0 && b.hour === 0xc0, `mission 3.5 at hour ${a.hour}, ${b.hour}`);
    await shoot(night, 'night-mission');
    console.log(`mission 3.5: hour ${b.hour}, brightness ${b.bright.toFixed(0)}`);
    assert(errors.length === 0, errors.join(' | '));
    console.log('no page or WebGL error');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1); });
