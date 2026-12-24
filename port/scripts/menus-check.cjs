// Headless check of the magic and research menus (P8.3rd, P8.3rg, P8.3qg): on the match page, with real mouse and touch input,
// learns, cancels and casts, starts and cancels a research, then finishes one and finds the new weapon in the buy menu.
// Usage (after `npm run build`):
//   node scripts/menus-check.cjs <cpr folder> <Ballerburg.exe> [Graphics folder] [folder for pictures]
// With the Graphics folder the match runs in 3D. The pictures show game art then: never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, exe, graphics, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/menus-check.cjs <cpr folder> <Ballerburg.exe> [Graphics folder] [folder for pictures]');
  process.exit(2);
}
const MAGE = 27, GENIUS = 26, RAIN = 0x70, FIRE_BALLISTA = 0x62, FIRE_BALLISTA_WEAPON = 0x2c;
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

const run = (page, ticks) => page.evaluate((n) => window.ballerburgPlay.run(n), ticks);
/** Gives the player gold, and keeps the enemy's weapons unloaded, so that nothing falls during the check. */
const quiet = (page) => page.evaluate(() => {
  const { castles } = window.ballerburgPlay.game().match.sim;
  castles[0].wealth.gold = 1900;
  for (const w of castles[1].weapons) if (w) [w.state, w.countdown] = [2, 4000];
});
const gold = (page) => page.evaluate(() => window.ballerburgPlay.state().cash);

async function play(browser, name, options, touch, errors) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); });
  const press = (selector) => (touch ? page.tap(selector) : page.click(selector));
  const picture = async (what) => {
    if (!pictures) return;
    if (graphics) await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    await page.screenshot({ path: path.join(pictures, `${name}-${what}.png`) });
  };
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level00: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  if (graphics) await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction((three) => (three ? /in 3D\. Start/ : /Shot tables/).test(document.getElementById('status').textContent),
    Boolean(graphics), { timeout: 60000 });
  if (graphics) await page.evaluate(() => window.ballerburgPlay.hold());
  assert(!(await page.isVisible('#magicBtn')), 'the menus show before the match');
  await press('#start');
  // The menus of the plain panel; with the game's battle screen up, switch to it first.
  if (await page.evaluate(() => document.body.classList.contains('hud'))) await press('#hudBtn');

  await quiet(page);
  await press('#magicBtn');
  assert(/Magierturm/.test(await page.textContent('#magic')), 'the menu does not ask for a Magierturm');
  for (const type of [MAGE, GENIUS]) {
    await quiet(page);
    if (!(await page.evaluate((t) => window.ballerburgPlay.game().match.sim.castles[0].cells.some((c) => c?.type === t), type))) {
      await page.selectOption('#buy', String(type));
      await press('#buyBtn');
      assert(await gold(page) < 1900, `type ${type} not bought: ${(await page.evaluate(() => window.ballerburgPlay.log())).at(-1)}`);
    }
  }
  await run(page, 50 * 16);
  await quiet(page);

  const row = (menu, key) => `#${menu} button[data-key="${key}"]`;
  await press(row('magic', 'learn'));
  assert(/learns a new spell/.test(await page.textContent('#magic')), 'the magician does not learn');
  assert(await page.isDisabled(row('magic', RAIN)), 'a spell can be cast while learning');
  await press(row('magic', 'stop'));
  assert(/ready/.test(await page.textContent('#magic')), 'learning does not stop');
  await press(row('magic', 'learn'));
  await run(page, 31 * 16);
  assert(await page.locator('#magic .rows button[data-key]').count() >= 2, 'no spell learnt');
  await quiet(page);
  await press(row('magic', RAIN));
  assert(await gold(page) === 1600, `the spell took ${1900 - await gold(page)} gold`);
  await run(page, 0x40 + 70);
  assert(/Rain:/.test(await page.textContent('#hud')), 'it does not rain');
  await picture('magic');

  await quiet(page);
  await press('#researchBtn');
  assert(!(await page.isVisible('#magic')), 'both menus are open');
  const buys = () => page.evaluate((t) => [...document.getElementById('buy').options].some((o) => o.value === String(t)), FIRE_BALLISTA_WEAPON);
  assert(!(await buys()), 'the Feuerballista can be bought before its research');
  await press(row('research', FIRE_BALLISTA));
  assert(/Feuerballista: \d+ s left/.test(await page.textContent('#research')), await page.textContent('#research'));
  await picture('research');
  const before = await gold(page);
  await press(row('research', 'stop'));
  await run(page, 1);
  await run(page, 1);
  const back = await gold(page) - before;
  assert(back >= 200 && /free/.test(await page.textContent('#research')), `${back} gold back`);
  await quiet(page);
  await press(row('research', FIRE_BALLISTA));
  await run(page, 70 * 16);
  assert(await buys(), 'the Feuerballista cannot be bought after its research');
  assert(errors.length === 0, errors.join(' | '));
  await context.close();
  console.log(`${name}: learnt, cancelled and cast; cancelled a research for ${back} gold and finished one`);
}

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  try {
    await play(browser, 'mouse', { viewport: { width: 1000, height: 700 } }, false, errors);
    await play(browser, 'touch', { viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true }, true, errors);
    console.log('no page error');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1); });
