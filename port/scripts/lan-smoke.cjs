// Headless test of the network match in the browser (P8.6ab): starts the relay with fast turns, opens the page in two
// tabs, loads the user's own converted folder and Ballerburg.exe in each, has one create a room and the other join it
// from the room list, and lets both attack until the match ends. Also checks that a third tab with another level
// is refused. Prints only counts and results.
// Usage (after `npm run build`): node scripts/lan-smoke.cjs <extracted_out/port/cpr> <Ballerburg.exe> [screenshot.png]
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const [cprDir, exePath, shot] = process.argv.slice(2);
if (!cprDir || !exePath) {
  console.error('usage: node scripts/lan-smoke.cjs <cpr folder> <Ballerburg.exe> [screenshot.png]');
  process.exit(2);
}

(async () => {
  const dist = path.resolve(__dirname, '..', 'dist');
  const { startRelay } = await import(pathToFileURL(`${dist}/server/relay.js`));
  const relay = await startRelay({ root: dist, turnMs: 4 });
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  const open = async () => {
    const page = await browser.newPage();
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
    await first.selectOption('#level', 'Level00');
    await first.click('#create');
    await first.waitForFunction(() => /1 of 2/.test(document.getElementById('status').textContent));

    const other = await open();
    await other.selectOption('#level', 'Level01');
    await other.click('#create'); // same room name, another level
    await other.waitForFunction(() => /Refused/.test(document.getElementById('status').textContent));
    const refusal = await other.textContent('#status');

    const second = await open();
    await second.click('#refresh');
    await second.click('#rooms button');
    const tabs = [first, second];
    for (const page of tabs) await page.waitForFunction(() => window.ballerburgLan.state() !== null);
    const started = Date.now();
    let states;
    for (;;) {
      states = [];
      for (const page of tabs) {
        states.push(await page.evaluate(() => {
          window.ballerburgLan.attack();
          return window.ballerburgLan.state();
        }));
      }
      if (states.every((s) => s.over) || states.some((s) => s.desync)) break;
      if (Date.now() - started > 600000) throw new Error(`not over after 10 minutes: ${JSON.stringify(states)}`);
      await first.waitForTimeout(200);
    }
    if (shot) await first.screenshot({ path: shot, fullPage: true });
    const results = [];
    for (const page of tabs) results.push(await page.textContent('#result'));
    const same = states[0].hash === states[1].hash;
    console.log(JSON.stringify({
      refusal, results, ticks: states.map((s) => s.tick), lost: states[0].lost, sameFinalHash: same, consoleErrors: errors,
    }, null, 2));
    if (!same || states.some((s) => s.desync) || errors.length > 0) process.exitCode = 1;
  } catch (err) {
    console.error(err.stack || String(err), errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    await relay.close();
  }
})();
