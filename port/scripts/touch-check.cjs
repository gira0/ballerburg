// Headless check of the touch controls (P8.7b): opens the page as a phone (upright and sideways) and as a desktop,
// and aims, fires and buys with touch input only (real touch events through the DevTools protocol).
// Usage (after `npm run build`):
//   node scripts/touch-check.cjs <path to extracted_out/port/cpr> <path to Ballerburg.exe>
// Needs Playwright (see play-smoke.cjs). Prints counts only, writes no file and no game data.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const [cprDir, exePath] = process.argv.slice(2);
if (!cprDir || !exePath) {
  console.error('usage: node scripts/touch-check.cjs <cpr folder> <Ballerburg.exe>');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

/** Heading, elevation (degrees) and power from the page's readout line. */
async function readAim(page) {
  const m = /heading ([\d.]+)°, elevation ([\d.]+)°, power (\d+)/.exec(await page.textContent('#readout'));
  assert(m, 'no aim in the readout');
  return { heading: Number(m[1]), elevation: Number(m[2]), power: Number(m[3]) };
}
const state = (page) => page.evaluate(() => window.ballerburgPlay.state());

async function openPage(browser, options, errors) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`console ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  await page.setInputFiles('#folder', cprDir);
  await page.waitForFunction(() => document.getElementById('status').textContent.startsWith('Level00: '));
  await page.setInputFiles('#exe', exePath);
  await page.waitForFunction(() => /Shot tables read/.test(document.getElementById('status').textContent));
  return page;
}

/** Heading in degrees from one view cell to another, worked out here and not with the port's code. */
const degreesTo = ([c0, r0], [c, r]) => ((Math.atan2(c - c0, r - r0) * 180) / Math.PI + 360) % 360;
const angleGap = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

async function checkPhone(browser, name, options, errors) {
  const page = await openPage(browser, options, errors);
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });

  // Layout: everything reachable, every control large enough, nothing wider than the screen.
  assert(await page.isVisible('#touch'), `${name}: no touch bar`);
  const layout = await page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect();
    const all = [...document.querySelectorAll('#touch button, #touch select')]
      .filter((e) => e.getClientRects().length > 0); // the 3D match has more buttons
    return {
      count: all.length,
      small: all.filter((e) => box(e).height < 44 || box(e).width < 44).map((e) => e.id || e.dataset.step),
      outside: all.filter((e) => box(e).left < 0 || box(e).right > innerWidth || box(e).top < 0 || box(e).bottom > innerHeight)
        .map((e) => e.id || e.dataset.step),
      wide: document.documentElement.scrollWidth > innerWidth,
    };
  });
  assert(layout.count === 10, `${name}: ${layout.count} controls`);
  assert(layout.small.length === 0, `${name}: too small: ${layout.small}`);
  assert(layout.outside.length === 0, `${name}: off screen: ${layout.outside}`);
  assert(!layout.wide, `${name}: the page scrolls sideways`);

  await page.tap('#start');
  let s = await state(page);
  assert(s !== null, `${name}: the match did not start`);
  const box = await page.locator('#view').boundingBox();
  const bar = await page.locator('#touch').boundingBox();
  assert(box.y >= -1 && (box.y + box.height <= bar.y + 1 || box.x + box.width <= bar.x + 1),
    `${name}: the bar covers the level after the start`);

  // Aim: a drag on the level turns toward the finger, from the player's own castle. It neither fires nor scrolls.
  const castleLayout = await import(path.join(dist, 'src', 'castleLayout.js'));
  const doc = castleLayout.parseLayoutDoc(JSON.parse(fs.readFileSync(path.join(cprDir, 'castle_layouts.json'), 'utf8')));
  const castles = castleLayout.castlesForLevel(doc, 0);
  const from = await page.evaluate(() => window.ballerburgPlay.weapons()[0].cell);
  const at = ([c, r]) => ({ x: box.x + ((c + 0.5) / 128) * box.width, y: box.y + ((r + 0.5) / 128) * box.height });
  const cellOf = ({ x, y }) => [Math.floor(((x - box.x) / box.width) * 128), Math.floor(((y - box.y) / box.height) * 128)];
  const scroll = await page.evaluate(() => scrollY);
  await touch('touchStart', [at([20, 20])]);
  let drags = 0;
  for (const cell of [[40, 20], [64, 30], [90, 40], [100, 63], [100, 100], [20, 110]]) {
    const p = at(cell);
    await touch('touchMove', [p]);
    // the browser hands moves to the page once per frame
    await page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    const { heading } = await readAim(page);
    const want = degreesTo(from, cellOf(p));
    assert(angleGap(heading, want) < 1, `${name}: finger at ${cell}: heading ${heading}, expected ${want.toFixed(1)}`);
    drags += 1;
  }
  await touch('touchEnd', []);
  await page.touchscreen.tap(at([90, 60]).x, at([90, 60]).y); // a short tap aims too
  assert((await state(page)).fired[0] === 0, `${name}: touching the level fired`);
  assert(await page.evaluate(() => scrollY) === scroll, `${name}: the drag scrolled the page`);

  // Aim buttons: one tap is one step, holding repeats, letting go stops.
  // A weapon turns in half degrees and stays within its own elevations, so the elevation buttons may do nothing.
  for (const [step, key, size] of [['left', 'heading', -5.625], ['right', 'heading', 5.625], ['up', 'elevation', 1.40625],
    ['down', 'elevation', -1.40625], ['weaker', 'power', -1], ['stronger', 'power', 1]]) {
    const before = await readAim(page);
    await page.tap(`[data-step=${step}]`);
    const after = await readAim(page);
    const moved = after[key] - before[key];
    assert(Math.abs(moved - size) < 0.6 || (key === 'elevation' && moved === 0), `${name}: ${step}: ${before[key]} to ${after[key]}`);
  }
  const plus = await page.locator('[data-step=stronger]').boundingBox();
  const before = await readAim(page);
  await touch('touchStart', [{ x: plus.x + plus.width / 2, y: plus.y + plus.height / 2 }]);
  await page.waitForTimeout(900);
  await touch('touchEnd', []);
  const held = await readAim(page);
  assert(held.power - before.power >= 4, `${name}: holding P+ gave ${held.power - before.power} steps`);
  await page.waitForTimeout(300);
  assert((await readAim(page)).power === held.power, `${name}: the button repeats after letting go`);

  // Buy, then fire: each by one tap.
  const gold = (await state(page)).cash;
  await page.tap('#buyBtn');
  await page.waitForFunction((n) => window.ballerburgPlay.state().cellsAlive[0] === n + 1, s.cellsAlive[0], { timeout: 5000 });
  s = await state(page);
  assert(s.cash < gold, `${name}: Buy did not buy (${gold} to ${s.cash} gold)`);
  const spent = gold - s.cash;
  assert(/Gold \d+\./.test(await page.textContent('#hud')), `${name}: no gold in the bar`);
  // The shot leaves the weapon the drag aimed: it turns to the palace, fires once and comes down.
  await page.evaluate(() => window.ballerburgPlay.aimAtCpu(window.ballerburgPlay.weapons()[0].slot));
  await page.tap('#fire');
  await page.waitForFunction(() => window.ballerburgPlay.state().fired[0] === 1, null, { timeout: 30000 });
  await page.waitForFunction(() => window.ballerburgPlay.log().some((l) => /^You (hit|shot)/.test(l)), null, { timeout: 30000 });
  s = await state(page);
  assert(s.fired[0] === 1, `${name}: one tap on Fire gave ${s.fired[0]} shots`);
  await page.context().close();
  return { controls: layout.count, drags, heldSteps: held.power - before.power, goldSpent: spent, shots: s.fired };
}

/** Desktop: no touch bar, and the mouse aims and fires as before. */
async function checkDesktop(browser, errors) {
  const page = await openPage(browser, { viewport: { width: 1280, height: 900 } }, errors);
  assert(!(await page.isVisible('#touch')), 'desktop: the touch bar is shown');
  await page.click('#start');
  await page.locator('#view').hover({ position: { x: 400, y: 100 } });
  const a = await readAim(page);
  await page.locator('#view').hover({ position: { x: 100, y: 100 } });
  assert((await readAim(page)).heading !== a.heading, 'desktop: moving the mouse does not aim');
  assert((await state(page)).fired[0] === 0, 'desktop: moving fired');
  await page.locator('#view').click({ position: { x: 400, y: 200 } });
  await page.waitForFunction(() => window.ballerburgPlay.state().fired[0] === 1, null, { timeout: 30000 });
  const { power } = await readAim(page);
  await page.keyboard.press(']');
  assert((await readAim(page)).power === power + 1, 'desktop: key ] does not add power');
  await page.context().close();
}

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const small = { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true };
    const out = {
      pixel7: await checkPhone(browser, 'pixel7', devices['Pixel 7'], errors),
      small: await checkPhone(browser, 'small', small, errors),
      sideways: await checkPhone(browser, 'sideways', devices['Pixel 7 landscape'], errors),
    };
    await checkDesktop(browser, errors);
    assert(errors.length === 0, `console: ${errors.join('; ')}`);
    console.log(JSON.stringify({ ...out, desktop: 'ok', consoleErrors: 0 }, null, 2));
  } catch (err) {
    console.error(err.stack || String(err), errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
});
