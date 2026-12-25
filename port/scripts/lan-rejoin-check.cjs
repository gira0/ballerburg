// Headless test of coming back into a network match (P8.6ac): two tabs play, the relay cuts the socket of the second,
// which must return by itself; then that page is reloaded and must return with "Back into the match" and the state from
// the other tab. The two chat. Then the relay is restarted on its stored matches and both pages are reloaded, so that
// only the relay still has the match (P8.6ag). Both then attack until the match ends with equal states.
// Prints only counts and results.
// Usage (after `npm run build`): node scripts/lan-rejoin-check.cjs <extracted_out/port/cpr> <Ballerburg.exe>
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const [cprDir, exePath] = process.argv.slice(2);
if (!cprDir || !exePath) {
  console.error('usage: node scripts/lan-rejoin-check.cjs <cpr folder> <Ballerburg.exe>');
  process.exit(2);
}

(async () => {
  const dist = path.resolve(__dirname, '..', 'dist');
  const { startRelay } = await import(pathToFileURL(`${dist}/server/relay.js`));
  const { fileStore } = await import(pathToFileURL(`${dist}/server/fileStore.js`));
  const roomsDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rooms-'));
  const options = { root: dist, turnMs: 20 };
  let relay = await startRelay({ ...options, store: fileStore(roomsDir) });
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  const pick = async (page) => {
    await page.setInputFiles('#folder', cprDir);
    await page.waitForFunction(() => !document.getElementById('level').disabled);
    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => !document.getElementById('create').disabled);
  };
  const open = async () => {
    const page = await browser.newPage();
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${relay.port}/`);
    await pick(page);
    return page;
  };
  const status = (page, pattern) =>
    page.waitForFunction((p) => new RegExp(p).test(document.getElementById('status').textContent), pattern);
  const state = (page) => page.evaluate(() => window.ballerburgLan.state());
  const attack = (page) => page.evaluate(() => window.ballerburgLan.attack());
  const passes = (page, ticks) => page.waitForFunction((t) => window.ballerburgLan.state()?.tick > t, ticks);
  try {
    const first = await open();
    await first.click('#create');
    await status(first, '1 of 2');
    const before = new Set(relay.sockets());
    const second = await open();
    await second.click('#create');
    for (const page of [first, second]) await page.click('#ready');
    for (const page of [first, second]) await status(page, 'You are player');
    await attack(first);
    await passes(second, 300);

    [...relay.sockets()].find((s) => !before.has(s)).terminate();
    await status(second, 'Trying to get back');
    await status(first, 'has a minute');
    await status(second, 'You are player 2');
    const cutTick = (await state(second)).tick;
    await passes(second, cutTick + 300);

    const reloadTick = (await state(second)).tick;
    await second.reload();
    await status(first, 'has a minute');
    await pick(second);
    await second.click('#back');
    await status(second, 'You are player 2');
    await passes(second, reloadTick + 300);
    const back = await state(second);

    const say = async (page, text) => {
      await page.fill('#chat input', text);
      await page.press('#chat input', 'Enter');
    };
    const heard = (page, text) => page.waitForFunction((t) => document.getElementById('chat').textContent.includes(t), text);
    await say(first, '<i>good luck</i>');
    await heard(second, 'Player 1 (blue): <i>good luck</i>');
    await say(second, 'you too');
    await heard(first, 'Player 2 (red): you too');
    const markup = await second.locator('#chat i').count();

    // The relay process ends; the pages keep trying until the new one is there.
    const restartTick = (await state(first)).tick;
    const { port } = relay;
    await relay.close();
    for (const page of [first, second]) await status(page, 'Trying to get back');
    relay = await startRelay({ ...options, port, store: fileStore(roomsDir) });
    for (const page of [first, second]) await status(page, 'You are player');
    await passes(first, restartTick + 300);

    // Both pages are reloaded: nobody but the relay has the match.
    const bothTick = (await state(first)).tick;
    for (const page of [first, second]) await page.reload();
    for (const page of [first, second]) {
      await pick(page);
      await page.click('#back');
    }
    for (const page of [first, second]) await status(page, 'You are player');
    for (const page of [first, second]) await passes(page, bothTick + 300);

    const started = Date.now();
    let states;
    for (;;) {
      await attack(first);
      await attack(second);
      states = [await state(first), await state(second)];
      if (states.every((s) => s.over) || states.some((s) => s.desync)) break;
      if (Date.now() - started > 300000) throw new Error(`not over: ${JSON.stringify(states)}`);
      await first.waitForTimeout(200);
    }
    const results = [await first.textContent('#result'), await second.textContent('#result')];
    const same = states[0].hash === states[1].hash;
    await first.close({ runBeforeUnload: false });
    await second.reload();
    const canGoBack = await second.isVisible('#backRow');
    await new Promise((next) => setTimeout(next, 1000));
    const rooms = relay.relay.roomCount;
    console.log(JSON.stringify({
      cutTick, reloadTick, restartTick, bothReloadTick: bothTick, chatAsMarkup: markup, backAtTick: back.tick, lostAfterReturn: back.lost, finalTicks: states.map((s) => s.tick), results,
      sameFinalHash: same, roomsAfterwards: rooms, offeredFinishedMatch: canGoBack, consoleErrors: errors,
    }, null, 2));
    if (!same || back.lost.includes(true) || states.some((s) => s.desync) || rooms > 0 || canGoBack || markup > 0 || errors.length > 0) process.exitCode = 1;
  } catch (err) {
    console.error(err.stack || String(err), errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    await relay.close();
    fs.rmSync(roomsDir, { recursive: true, force: true });
  }
})();
