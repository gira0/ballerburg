// Headless check of "Give up" on the game's battle screen in a network match (P8.4fs): two tabs on the page's own relay,
// the first gives up from the options page of the battle screen, and the other tab's match must end with that castle lost. The HotSeat turn
// clock is checked by hotseat-check.cjs.
// Usage (after `npm run build`):
//   node scripts/lan-giveup-check.cjs <extracted_out/port/cpr> <Ballerburg.exe> <Graphics folder>
const path = require('node:path');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const [cprDir, exePath, graphics] = process.argv.slice(2);
if (!graphics) {
  console.error('usage: node scripts/lan-giveup-check.cjs <cpr folder> <Ballerburg.exe> <Graphics folder>');
  process.exit(2);
}

(async () => {
  const dist = path.resolve(__dirname, '..', 'dist');
  const { startRelay } = await import(pathToFileURL(`${dist}/server/relay.js`));
  const relay = await startRelay({ root: dist, turnMs: 2, pollMs: 2 });
  const browser = await chromium.launch({ args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const open = async () => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 830 } });
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${relay.port}/`);
    await page.setInputFiles('#folder', cprDir);
    await page.waitForFunction(() => !document.getElementById('level').disabled);
    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => !document.getElementById('create').disabled);
    return page;
  };
  try {
    const first = await open();
    await first.setInputFiles('#graphics', graphics);
    await first.waitForFunction(() => /picture ready|still choose/.test(document.getElementById('graphicsNote').textContent), null, { timeout: 60000 });
    await first.click('#create');
    await first.waitForFunction(() => /1 of 2/.test(document.getElementById('status').textContent));
    const second = await open();
    await second.click('#lanFind');
    await second.click('#rooms button');
    for (const page of [first, second]) {
      await page.waitForFunction(() => document.querySelectorAll('#roster li').length === 2);
      await page.click('#ready');
    }
    for (const page of [first, second]) await page.waitForFunction(() => window.ballerburgLan.state() !== null);
    await first.waitForSelector('.gamehud', { state: 'visible', timeout: 120000 });
    const giveUp = async () => {
      const edge = await first.locator('[data-hud="weaponView"]').boundingBox();
      await first.mouse.move(edge.x + 5, edge.y + edge.height / 2); // the panel slides in
      await first.waitForTimeout(500);
      await first.click('[data-hud="options"]');
      await first.click('.gamehud .left button:has-text("ufgeben")');
    };
    await giveUp();
    assert.match(await first.textContent('#status'), /once more/, 'the first press asks');
    assert.equal(await first.evaluate(() => window.ballerburgLan.state().over), false);
    await giveUp();
    // The one who gives up leaves the relay; the other one's match ends.
    await second.waitForFunction(() => window.ballerburgLan.state()?.over, null, { timeout: 40000 });
    const theirs = await second.evaluate(() => window.ballerburgLan.state());
    assert.equal(theirs.lost[0], true, 'the one who gave up has lost');
    assert.equal(theirs.lost[1], false);
    assert.deepEqual(errors, []);
    console.log(`give up ok: over at tick ${theirs.tick}, lost ${JSON.stringify(theirs.lost)}; "${await second.textContent('#result')}"`);
  } finally {
    await browser.close();
    await relay.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
