// Headless check of the kept game files (P8.5fd). Usage, after `npm run build`:
//   node scripts/keep-files-check.cjs <cpr folder> <Ballerburg.exe> <Graphics folder> <Sound folder>
// Picks the files once in the menu, starts missions without another pick, and tries a reload, a new pick, a wrong
// folder, Forget and a browser without storage. Prints counts and times only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, exe, graphics, sound] = process.argv.slice(2);
if (!sound) throw new Error('usage: keep-files-check.cjs <cpr folder> <Ballerburg.exe> <Graphics folder> <Sound folder>');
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
  const web = `http://127.0.0.1:${server.address().port}/web`;
  const browser = await chromium.launch();
  const errors = [];
  async function newPage(setup) {
    const context = await browser.newContext();
    await context.addInitScript(() => localStorage.setItem('ballerburg.menu.plain', '1')); // the plain page, not the game's own menus
    if (setup) await context.addInitScript(setup);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GL Driver Message/.test(m.text())) errors.push(m.text()); });
    await page.goto(`${web}/menu.html`);
    await page.fill('#name', 'Tester');
    await page.click('#new-profile button');
    return page;
  }
  const idle = (page) => page.waitForFunction(() => document.getElementById('kept').dataset.busy === 'false');
  const keptText = (page) => page.textContent('#kept');
  const canStart = (page) => page.waitForFunction(() => !document.getElementById('start').disabled);

  const page = await newPage();
  // One choice in the menu, and Start at once: it has to wait until the files are stored.
  await page.setInputFiles('#folder', cpr);
  await page.setInputFiles('#exe', exe);
  await page.setInputFiles('#graphics', graphics);
  await page.setInputFiles('#sound', sound);
  await page.locator('#campaigns button').first().click();
  await page.waitForSelector('#brief li');
  const goals = await page.locator('#brief li').count();
  let from = Date.now();
  await page.click('#brief #start');
  await page.waitForURL(/index\.html\?/);
  const stored = Date.now() - from;

  // The battle page has all four without a pick: 3D picture, sounds, music, speech, and the mission's own castles.
  async function battleReady() {
    await page.waitForFunction(() => document.body.classList.contains('three'), null, { timeout: 60000 });
    await page.waitForFunction(() => /speech clips found/.test(document.getElementById('sound').textContent));
    const text = await page.textContent('#sound');
    assert.match(text, /[1-9]\d* sound effects found/);
    assert.match(text, /[1-9]\d* music and atmosphere files found/);
    assert.doesNotMatch(text, /silent until/);
    await page.click('#start');
    const { state, log } = await page.evaluate(() => {
      window.ballerburgPlay.run(64);
      return { state: window.ballerburgPlay.state(), log: window.ballerburgPlay.log().join() };
    });
    assert.ok(state.tick >= 64 && !state.over);
    assert.match(log, /castles from the level's own record/);
  }
  from = Date.now();
  await battleReady();
  const ready = Date.now() - from;
  await page.reload();
  await battleReady();

  // Back in the menu the goals are there, and the free play starts too.
  await page.click('#chosenLevel a');
  await page.waitForURL(/menu\.html$/);
  await page.waitForFunction(() => /loaded/.test(document.getElementById('status').textContent));
  await page.locator('#campaigns button').first().click();
  await page.waitForSelector('#brief li');
  assert.equal(await page.locator('#brief li').count(), goals);
  await page.locator('#modes button').nth(1).click();
  await page.waitForFunction(() => /Par time/.test(document.getElementById('brief').textContent));
  await page.click('#brief #start');
  await page.waitForURL(/index\.html\?/);
  await battleReady();

  // A new pick wins over the kept one, on this page and on the next. A wrong folder is not stored.
  await page.goto(`${web}/menu.html`);
  await page.waitForFunction(() => /loaded/.test(document.getElementById('status').textContent));
  await idle(page);
  const before = await keptText(page);
  await page.setInputFiles('#folder', path.join(__dirname, '..', 'web'));
  await page.waitForFunction(() => /No level records/.test(document.getElementById('status').textContent));
  assert.equal(await keptText(page), before);
  await page.setInputFiles('#folder', cpr);
  await page.waitForFunction(() => /loaded/.test(document.getElementById('status').textContent));
  await idle(page);

  // Forget deletes the copies: the battle page asks again. A plain link waits for the storage as well.
  await page.click('#forgetFiles');
  await page.click('p > a[href="index.html"]');
  await page.waitForURL(/index\.html$/);
  await idle(page);
  await page.waitForTimeout(500);
  assert.equal((await keptText(page)).trim(), 'Forget these files'); // the hidden button only
  assert.equal(await page.isVisible('#forgetFiles'), false);
  assert.equal(await page.isDisabled('#level'), true);
  // A pick on the battle page serves the menu.
  await page.setInputFiles('#folder', cpr);
  await page.setInputFiles('#exe', exe);
  await canStart(page);
  await idle(page);
  await page.goto(`${web}/menu.html`);
  await page.waitForFunction(() => /loaded/.test(document.getElementById('status').textContent));
  await page.context().close();
  assert.deepEqual(errors, []);

  // Without storage the pages work as before and say so.
  const bare = await newPage(() => { IDBFactory.prototype.open = () => { throw new Error('no storage'); }; });
  await bare.setInputFiles('#folder', cpr);
  await bare.waitForFunction(() => /could not store/.test(document.getElementById('kept').textContent));
  await bare.locator('#campaigns button').first().click();
  await bare.click('#brief #start');
  await bare.waitForURL(/index\.html\?/);
  await bare.setInputFiles('#folder', cpr);
  await bare.setInputFiles('#exe', exe);
  await canStart(bare);
  assert.deepEqual(errors, []);

  console.log(`kept files ok: one choice for a mission, a reload and a free play; Start waited ${stored} ms for the `
    + `storage, battle ready in 3D and running after ${ready} ms; forget, new pick, wrong folder and no storage ok`);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
