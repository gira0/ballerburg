// Headless test of the network match in the browser (P8.6ab): starts the relay with fast turns, opens the page in two
// tabs, loads the user's own converted folder and Ballerburg.exe in each, has one create a room and the other join it
// from the room list, and lets both attack until the match ends. Also checks that a third tab with another level
// is refused. Prints only counts and results.
// With the game's Graphics folder the first tab also shows the match in 3D (P8.6af): the run checks that castles and
// shots are drawn and that sounds start. A screenshot then shows game art: never commit or share it.
// Usage (after `npm run build`):
//   node scripts/lan-smoke.cjs <extracted_out/port/cpr> <Ballerburg.exe> [Graphics folder] [screenshot.png]
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const rest = process.argv.slice(2);
const [cprDir, exePath] = rest;
const graphics = rest.slice(2).find((a) => !a.endsWith('.png'));
const shot = rest.slice(2).find((a) => a.endsWith('.png'));
if (!cprDir || !exePath) {
  console.error('usage: node scripts/lan-smoke.cjs <cpr folder> <Ballerburg.exe> [Graphics folder] [screenshot.png]');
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
    if (graphics) {
      await first.setInputFiles('#graphics', graphics);
      await first.waitForFunction(() => /picture ready|still choose/.test(document.getElementById('graphicsNote').textContent));
    }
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
    if (graphics) await first.waitForFunction(() => window.ballerburgLan.three() !== null, null, { timeout: 120000 });
    if (graphics) {
      // A ball is in the air for a short time only: wait for one in the page itself, frame by frame.
      await first.evaluate(() => window.ballerburgLan.attack());
      await first.waitForFunction(() => window.ballerburgLan.three().balls > 0, null, { timeout: 60000, polling: 'raf' });
      if (shot) await first.screenshot({ path: shot.replace('.png', '-flight.png') });
    }
    const seen = { balls: 1, impacts: 0, drawn: 0, sounds: 0 };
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
      const picture = graphics && await first.evaluate(() => window.ballerburgLan.three());
      if (picture) {
        seen.balls = Math.max(seen.balls, picture.balls);
        seen.impacts = Math.max(seen.impacts, picture.impacts);
        seen.drawn = Math.max(seen.drawn, picture.shown.length);
        seen.sounds = Math.max(seen.sounds, picture.played);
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
      refusal, results, ticks: states.map((s) => s.tick), lost: states[0].lost, sameFinalHash: same, consoleErrors: errors, ...(graphics && { three: seen }),
    }, null, 2));
    const blank = graphics && (seen.drawn === 0 || seen.impacts === 0 || seen.sounds === 0);
    if (blank || !same || states.some((s) => s.desync) || errors.length > 0) process.exitCode = 1;
  } catch (err) {
    console.error(err.stack || String(err), errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    await relay.close();
  }
})();
