// Headless check of the menu page (P8.5f). Usage, after `npm run build`:
//   node scripts/menu-check.cjs <cpr folder>
// It adds a player, records wins through the page's own module, reloads, and reads every mission and mode briefing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const cpr = process.argv[2];
if (!cpr) throw new Error('usage: menu-check.cjs <cpr folder>');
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
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const url = `http://127.0.0.1:${server.address().port}/web/menu.html`;
  await page.goto(url);
  await page.fill('#name', 'Tester');
  await page.click('#new-profile button');
  const levels = () => page.locator('#campaigns button').count();
  assert.equal(await levels(), 4);
  // Win all 32 in order, as the battle page will once it is wired in.
  await page.evaluate(async () => {
    const P = await import('../src/campaign/profiles.js');
    const { MISSIONS } = await import('../src/campaign/missions.js');
    let p = P.loadProfiles(localStorage);
    for (const m of MISSIONS) p = P.recordWin(p, m, 100);
    P.saveProfiles(localStorage, p);
  });
  await page.reload();
  assert.equal(await levels(), 32);
  await page.setInputFiles('#folder', cpr);
  await page.waitForFunction(() => document.getElementById('status').textContent === 'Game files loaded.');
  const briefing = async (button, title) => {
    await button.click();
    await page.waitForFunction((t) => document.getElementById('brief-title').textContent === t, title);
    return page.locator('#brief li').allTextContents();
  };
  const names = ['Wald', 'Wüsten', 'Eis', 'Vulkan'];
  let lines = 0;
  for (let i = 0; i < 32; i++) {
    const rows = await briefing(page.locator('#campaigns button').nth(i), `${names[i >> 3]}, mission ${(i % 8) + 1}`);
    assert.ok(rows.length >= 2, `mission ${i}`);
    lines += rows.length;
  }
  for (const [i, mode] of ['Action', 'Schnellspiel', 'Taktik', 'Strategie'].entries()) {
    assert.equal((await briefing(page.locator('#modes button').nth(i), mode)).length, 5);
  }
  assert.deepEqual(errors, []);
  console.log(`menu ok: 32 missions, 4 modes, ${lines} goal lines, progress kept over a reload`);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
