// Headless check of the offline start (P8.7c). Usage, after `npm run build`:
//   node scripts/offline-check.cjs <cpr folder> <Ballerburg.exe>
// One visit of the menu with the relay running, then the relay is stopped and the browser is taken off the network. A
// mission is started from the menu and a free match from the battle page, both never opened before. It also checks that
// the offline cache holds our built files and nothing else. Prints counts only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, exe] = process.argv.slice(2);
if (!exe) throw new Error('usage: offline-check.cjs <cpr folder> <Ballerburg.exe>');
const dist = path.join(__dirname, '..', 'dist');

(async () => {
  const { startRelay } = await import('../dist/server/relay.js');
  const relay = await startRelay({ root: dist });
  const top = `http://127.0.0.1:${relay.port}`;
  const browser = await chromium.launch();
  const context = await browser.newContext();
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) errors.push(m.text()); });

  // The one visit: the menu only.
  await page.goto(`${top}/web/menu.html?plain`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.fill('#name', 'Tester');
  await page.click('#new-profile button');
  await page.setInputFiles('#folder', cpr);
  await page.setInputFiles('#exe', exe);
  await page.waitForFunction(() => document.getElementById('kept').dataset.busy === 'false');
  const manifest = await context.newCDPSession(page).then((s) => s.send('Page.getAppManifest'));
  assert.equal(manifest.url, `${top}/web/app.webmanifest`);
  assert.deepEqual(manifest.errors, []);

  const cached = await page.evaluate(async () => {
    const names = await caches.keys();
    const keys = await Promise.all(names.map(async (n) => (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname)));
    return { names, paths: keys.flat().sort() };
  });
  const listed = JSON.parse(/const FILES = (\[.*\]);/.exec(fs.readFileSync(path.join(dist, 'sw.js'), 'utf8'))[1]);
  assert.equal(cached.names.length, 1);
  assert.deepEqual(cached.paths, listed.map((file) => `/${file}`).sort());
  assert.ok(cached.paths.every((p) => /^\/(web\/[\w.-]+|src\/[\w./-]+\.js)$/.test(p)));

  // Off the network, with the server gone too.
  await relay.close();
  await context.setOffline(true);
  await assert.rejects(fetch(`${top}/web/menu.html?plain`));

  async function startMatch() {
    await page.waitForFunction(() => !document.getElementById('start').disabled, null, { timeout: 60000 });
    await page.click('#start');
    return page.evaluate(() => {
      window.ballerburgPlay.run(64);
      return window.ballerburgPlay.state();
    });
  }
  await page.reload();
  await page.waitForFunction(() => /loaded/.test(document.getElementById('status').textContent));
  await page.locator('#campaigns button').first().click();
  await page.click('#brief #start');
  await page.waitForURL(/index\.html\?/);
  const mission = await startMatch();
  assert.ok(mission.tick >= 64 && !mission.over);
  await page.goto(`${top}/web/index.html`);
  const free = await startMatch();
  assert.ok(free.tick >= 64 && !free.over);
  await page.goto(`${top}/`);
  await page.waitForURL(/web\/menu\.html$/);
  assert.deepEqual(errors, []);
  await browser.close();
  console.log(`offline ok: one visit, ${cached.paths.length} files of ours cached; without server and network a mission `
    + `ran ${mission.tick} ticks and a match on the battle page ${free.tick} ticks`);
})().catch((e) => { console.error(e); process.exit(1); });
