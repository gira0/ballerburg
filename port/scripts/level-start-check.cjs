// Headless check of chosen levels (P8.5fa). Usage, after `npm run build`:
//   node scripts/level-start-check.cjs <cpr folder> <Ballerburg.exe>
// It starts every mission and every free-play mode with the menu's own Start button, plays the first mission to its
// end, reloads the menu and expects the next mission to be open. Prints counts only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, exe] = process.argv.slice(2);
if (!cpr || !exe) throw new Error('usage: level-start-check.cjs <cpr folder> <Ballerburg.exe>');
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
  const context = await browser.newContext(); // all tabs share the player profiles
  const errors = [];
  async function newTab() {
    const tab = await context.newPage();
    tab.on('pageerror', (e) => errors.push(e.message));
    tab.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
    return tab;
  }
  const page = await newTab();
  const menu = `http://127.0.0.1:${server.address().port}/web/menu.html?plain`;
  const missionsOf = (tab) => tab.locator('#campaigns button');
  const missions = missionsOf(page);

  /** From an open briefing to a running match. */
  async function start(page) {
    await page.click('#brief #start');
    await page.waitForURL(/index\.html\?/);
    await page.setInputFiles('#exe', exe);
    await page.waitForFunction(() => /Shot tables read/.test(document.getElementById('status').textContent));
    await page.setInputFiles('#folder', cpr);
    await page.waitForFunction(() => !document.getElementById('start').disabled);
    await page.click('#start');
    return page.evaluate(() => {
      window.ballerburgPlay.run(64);
      return { state: window.ballerburgPlay.state(), log: window.ballerburgPlay.log(), goals: document.querySelectorAll('#chosenLevel li').length };
    });
  }

  await page.goto(menu);
  await page.fill('#name', 'Tester');
  await page.click('#new-profile button');
  assert.equal(await missions.count(), 4);

  // The first mission, played with the page's own calls: raze what the mission asks for, but not the enemy's palace.
  await missions.nth(0).click();
  const first = await start(page);
  assert.equal(first.state.over, false);

  // A level being read again (the folder picked again, or the kept copies handed back late) ends the running match.
  // Start waits for it, so that a match started right then is not lost.
  await page.evaluate(() => {
    const status = document.getElementById('status');
    window.levelLoads = 0;
    window.blobText = Blob.prototype.text; // slow reads, so that the click below falls into the load on any machine
    Blob.prototype.text = function () { return new Promise((r) => setTimeout(r, 500)).then(() => window.blobText.call(this)); };
    new MutationObserver(() => {
      if (status.textContent.startsWith('loading ')) window.levelLoads += 1;
    }).observe(status, { childList: true });
  });
  await page.setInputFiles('#folder', cpr);
  await page.click('#start');
  await page.waitForFunction(() => window.levelLoads > 0 && !document.getElementById('status').textContent.startsWith('loading '));
  assert.ok(await page.evaluate(() => window.ballerburgPlay.state() !== null), 'the match started during a load is gone');
  await page.evaluate(() => { Blob.prototype.text = window.blobText; });
  await page.click('#taxLess');
  assert.equal((await page.evaluate(() => window.ballerburgPlay.state())).tax, 25);
  const end = await page.evaluate(() => {
    const play = window.ballerburgPlay;
    // The computer can win too, so there are several tries. Each starts at another tick and so goes another way.
    for (const wait of [17, 40, 70, 77, 90, 101]) {
      play.start();
      play.run(wait);
      while (!play.state().over) {
        for (const w of play.weapons()) {
          if (w.refusal !== undefined) continue;
          play.aimAtCpu(w.slot, [18, 19, 20, 21, 25]); // the building types of the goal
          play.fire(w.slot);
        }
        play.run(16);
      }
      if (play.state().result === 'You have won.') break;
    }
    return { ...play.state(), outcome: document.getElementById('levelOutcome').textContent };
  });
  assert.equal(end.result, 'You have won.', JSON.stringify(end));
  assert.equal(end.outcome, 'Mission 2 is open now.');
  await page.click('#chosenLevel a');
  await page.waitForURL(/menu\.html$/);
  await page.reload();
  assert.equal(await missions.count(), 5, 'mission 2 is open after a reload');

  // Open the rest, then start each.
  await page.evaluate(async () => {
    const P = await import('../src/campaign/profiles.js');
    const { MISSIONS } = await import('../src/campaign/missions.js');
    let p = P.loadProfiles(localStorage);
    for (const m of MISSIONS) p = P.recordWin(p, m, 100);
    P.saveProfiles(localStorage, p);
  });
  let castles = 0;
  async function startMission(tab, i) {
    await missionsOf(tab).nth(i).click();
    const { state, log, goals } = await start(tab);
    assert.ok(state.names.length >= 2 && /castles from the level's own record/.test(log.join()), `mission ${i}: ${log}`);
    assert.ok(goals >= 2 && !state.over, `mission ${i}`);
    castles += state.names.length;
  }
  async function startMode(tab, mode) {
    const enemies = (mode % 3) + 1;
    await tab.selectOption('#enemies', String(enemies));
    await tab.selectOption('#cpu', '3');
    if (mode === 3) await tab.selectOption('#map', { value: '27' });
    await tab.locator('#modes button').nth(mode).click();
    const { state } = await start(tab);
    assert.equal(state.names.length, enemies + 1);
    assert.equal(state.over, false);
    if (mode === 3) assert.equal(await tab.inputValue('#level'), 'Level27');
    await tab.click('#restart');
    assert.equal((await tab.evaluate(() => window.ballerburgPlay.state())).names.length, enemies + 1);
  }
  const jobs = [...Array.from({ length: 32 }, (_, i) => (tab) => startMission(tab, i)),
    ...[0, 1, 2, 3].map((mode) => (tab) => startMode(tab, mode))];
  await Promise.all([page, await newTab(), await newTab()].map(async (tab) => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await tab.goto(menu);
      await job(tab);
    }
  }));
  assert.deepEqual(errors, []);
  console.log(`levels ok: mission 1 won after ${end.tick} ticks and ${end.fired[0]} shots, mission 2 open after a reload; `
    + `32 missions (${castles} castles) and 4 modes started from the menu`);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
