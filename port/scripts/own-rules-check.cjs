// Headless check of the free play with own rules (P8.5fb): from the menu to the form, the switches that pull others along,
// what is kept over a reload, and a match that starts with exactly these rules.
// Usage (after `npm run build`):
//   node scripts/own-rules-check.cjs <cpr folder> <Ballerburg.exe> [picture of the form]
// The picture shows only the port's own form, no game art. Needs Playwright (see play-smoke.cjs).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, exe, picture] = process.argv.slice(2);
if (!exe) throw new Error('usage: own-rules-check.cjs <cpr folder> <Ballerburg.exe> [picture]');
const dist = path.join(__dirname, '..', 'dist');
const server = http.createServer((req, res) => {
  const file = path.join(dist, path.normalize(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    res.writeHead(err ? 404 : 200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(err ? '' : body);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 760, height: 900 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  const site = `http://127.0.0.1:${server.address().port}/web/`;
  const amount = (name) => page.textContent(`[data-amount="${name}"]`);
  const on = (name) => page.isChecked(`[data-switch="${name}"]`);
  const flip = (name) => page.click(`[data-switch="${name}"]`);
  const step = async (name, times, dir = 'more') => { for (let i = 0; i < times; i++) await page.click(`[data-${dir}="${name}"]`); };
  const field = (player, name) => page.locator(`[data-player="${player}"] [data-field="${name}"]`);

  await page.goto(`${site}menu.html`);
  await page.click('#free a');
  await page.waitForURL(/own-rules\.html$/);
  assert.deepEqual([await amount('gold'), await amount('farms'), await amount('suddenDeath')], ['1500', '6', 'never']);
  await page.selectOption('[data-preset]', '1');
  assert.deepEqual([await amount('gold'), await amount('farms'), await on('treasury')], ['500', '3', false]);

  // More than 2000 gold needs a Schatzkammer; no building needs what is allowed to stand already.
  await step('gold', 4);
  assert.deepEqual([await amount('gold'), await on('treasury')], ['2500', true]);
  await flip('build');
  assert.deepEqual([await on('mason'), await on('tower'), await on('genius')], [true, true, true]);
  // One team only: no start. Then two against two.
  await field(1, 'team').selectOption('0');
  assert.ok(await page.isDisabled('[data-start]'));
  assert.match(await page.textContent('[data-problem]'), /one team/);
  for (const [player, level] of [[1, 2], [2, 6], [3, 9]]) await field(player, 'level').selectOption(String(level));
  await field(0, 'money').selectOption('6');
  await page.selectOption('[data-map]', '27');
  await step('suddenDeath', 7, 'less');
  assert.equal(await amount('suddenDeath'), '5 min');
  assert.ok(await page.isDisabled('[data-less="suddenDeath"]'));

  await page.reload();
  assert.deepEqual([await amount('gold'), await amount('suddenDeath'), await on('build'), await field(3, 'level').inputValue()], ['2500', '5 min', false, '9']);
  if (picture) await page.screenshot({ path: picture, fullPage: true });
  for (const width of [360, 760]) {
    await page.setViewportSize({ width, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `fits ${width} px`);
  }

  await page.click('[data-start]');
  await page.waitForURL(/index\.html\?rules=/);
  await page.setInputFiles('#exe', exe);
  await page.waitForFunction(() => /Shot tables read/.test(document.getElementById('status').textContent));
  await page.setInputFiles('#folder', cpr);
  await page.waitForFunction(() => !document.getElementById('start').disabled);
  await page.click('#start');
  const state = await page.evaluate(() => {
    window.ballerburgPlay.run(64);
    return window.ballerburgPlay.state();
  });
  assert.equal(await page.inputValue('#level'), 'Level27');
  assert.equal(state.names.length, 4);
  assert.equal(state.over, false);
  assert.ok(state.cash >= 7500 && state.cash < 8000, `three times the start gold and a little tax: ${JSON.stringify(state)}`);
  assert.match(await page.textContent('#chosenLevel'), /Your own rules \(Strategie\) against 3/);
  // A broken link falls back to the page without a choice.
  await page.goto(`${site}index.html?rules=0-1&players=0`);
  assert.deepEqual(errors, []);
  console.log(`own rules ok: form, switches, reload, and a match of 4 castles on Level27 with ${state.cash} gold`);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
