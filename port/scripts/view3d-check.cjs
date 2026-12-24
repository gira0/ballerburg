// Headless check of the 3D view (P8.4f, P8.4fb): opens view3d.html from dist/, picks the user's own game files, shows all 28
// levels and looks at the drawn pixels. Usage (after `npm run build`):
//   node scripts/view3d-check.cjs <cpr folder> <installed game folder> <Ballerburg.exe> [folder for pictures]
// Per level: no page error, no WebGL error, every texture found, and pictures that change with the castle in view, the
// time of day, damage, ruins, aim, a shot, burnt trees, the wind and the stars. The pictures show game art: they are only written
// when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, app, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/view3d-check.cjs <cpr folder> <installed game folder> <Ballerburg.exe> [folder for pictures]');
  process.exit(2);
}
const LEVELS = 28;
const FIRST_WEAPON = 0x22;
const STATES = { damaged: { damage: 60 }, ruins: { damage: 100 }, aimed: { aim: 60 }, fired: { shot: 2 } };
/** Pages that share the levels among them. */
const PAGES = 3;
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

/** In the page: draws one frame and sums it up in 16 x 12 fields of mean colour. */
function look({ hour, place, state }) {
  const canvas = document.getElementById('view');
  const camera = window.view3d.camera();
  if (place) Object.assign(camera, place);
  window.view3d.setHour(hour);
  window.view3d.set(state ?? {});
  window.view3d.draw();
  const gl = canvas.getContext('webgl2');
  const { width, height } = canvas;
  const pixels = new Uint8Array(4 * width * height);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const fields = new Array(16 * 12 * 3).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const field = 3 * (Math.floor((12 * y) / height) * 16 + Math.floor((16 * x) / width));
      for (let c = 0; c < 3; c++) fields[field + c] += pixels[4 * (y * width + x) + c] / (width * height / 192);
    }
  }
  window.last = window.last?.length === pixels.length ? window.last : null;
  let changed = 0;
  if (state && window.last) for (let i = 0; i < pixels.length; i += 4) if (Math.abs(pixels[i] - window.last[i]) > 8) changed++;
  if (!state) window.last = pixels;
  return { error: gl.getError(), fields, changed };
}
const mean = (a) => a.reduce((sum, v) => sum + v, 0) / a.length;
const spread = (a) => Math.sqrt(mean(a.map((v) => (v - mean(a)) ** 2)));
const differ = (a, b) => mean(a.map((v, i) => Math.abs(v - b[i])));

/** Shows every PAGES-th level from `first` on, in a page of its own. */
async function showLevels(browser, first) {
  const page = await browser.newPage({ viewport: { width: 800, height: 700 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/view3d.html`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /Still needed/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#folder', path.resolve(app, 'Graphics'));
  await page.waitForFunction(() => !/Graphics/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#single', path.resolve(exe));
  const shown = (level) => page.waitForFunction((n) => document.body.dataset.shown === String(n)
    || /did not load/.test(document.getElementById('status').textContent), level, { timeout: 60000 });
  const picture = async (name) => {
    if (pictures) await page.locator('#view').screenshot({ path: path.join(pictures, `${name}.png`) });
  };
  for (let level = first; level < LEVELS; level += PAGES) {
    if (level) await page.selectOption('#level', String(level));
    await shown(level);
    const text = await page.textContent('#status');
    assert(/^Level \d+: \d castles, \d+ models, \d+ trees, \d+ textures\.( No texture for: 1599 \(castles\)\.)?$/.test(text), text);
    const far = await page.evaluate(look, { hour: 0x40, place: null });
    await picture(`${level}-far`);
    const burnt = await page.evaluate(look, { hour: 0x40, place: null, state: { trees: 2 } });
    assert(burnt.changed > 20 || / 0 trees/.test(text), `level ${level}: burnt trees change nothing`);
    // Along the ground, where the clouds are.
    await page.evaluate(look, { hour: 0x40, place: { pitch: 0.03 } });
    const wind = await page.evaluate(look, { hour: 0x40, place: null, state: { seconds: 60 } });
    assert(wind.changed > 20, `level ${level}: wind changes nothing`);
    await page.evaluate(look, { hour: 0xc0, place: null });
    await page.evaluate(() => window.view3d.stars(false));
    const starless = await page.evaluate(look, { hour: 0xc0, place: null, state: {} });
    await page.evaluate(() => window.view3d.stars(true));
    assert(starless.changed > 20, `level ${level}: no stars at night`);
    await page.click('#castles button');
    const near = await page.evaluate(look, { hour: 0x40, place: { yaw: 0.6, pitch: 0.35 } });
    await picture(`${level}-near`);
    // Changed pixels against the picture before, for each thing that can happen to a castle.
    const changes = { burnt: burnt.changed, wind: wind.changed, stars: starless.changed };
    const armed = await page.evaluate((first) => window.view3d.castles()[0].items.some((i) => i.type >= first), FIRST_WEAPON);
    for (const [name, state] of Object.entries(STATES)) {
      const p = await page.evaluate(look, { hour: 0x40, place: null, state });
      await picture(`${level}-${name}`);
      assert(p.error === 0, `level ${level} ${name}: WebGL error ${p.error}`);
      changes[name] = p.changed;
      assert(p.changed > 5 || (!armed && /aimed|fired/.test(name)), `level ${level}: ${name} changes nothing`);
    }
    const night = await page.evaluate(look, { hour: 0xc0, place: null });
    await picture(`${level}-night`);
    for (const [name, p] of Object.entries({ far, near, night })) assert(p.error === 0, `level ${level} ${name}: WebGL error ${p.error}`);
    const numbers = { far: spread(far.fields), near: spread(near.fields), moved: differ(far.fields, near.fields),
      night: mean(near.fields) - mean(night.fields) };
    console.log(`level ${String(level).padStart(2)}: ${Object.entries(numbers).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ')}`);
    console.log(`          pixels changed: ${Object.entries(changes).map(([k, n]) => `${k} ${n}`).join(', ')}`);
    assert(numbers.far > 5 && numbers.near > 5 && numbers.moved > 5 && numbers.night > 5, `level ${level}: picture too plain`);
    assert(errors.length === 0, `level ${level}: ${errors.join(' | ')}`);
  }
}

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  try {
    await Promise.all(Array.from({ length: PAGES }, (_, first) => showLevels(browser, first)));
    console.log(`all ${LEVELS} levels drawn, no page or WebGL error`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1); });
