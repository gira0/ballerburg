// Headless smoke test of the browser match (P8.5e): loads the page from dist/web, picks the user's own converted
// folder (npm run assets writes it) and Ballerburg.exe, plays a match to a palace removal and prints only counts.
// Usage (after `npm run build`):
//   node scripts/play-smoke.cjs <path to extracted_out/port/cpr> <path to Ballerburg.exe>
// Needs Playwright (the environment's copy works from any directory; otherwise `npm i -D playwright` first).
// Writes no game data: only the round summary and the console errors are printed.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cprDir, exePath] = process.argv.slice(2);
if (!cprDir || !exePath) {
  console.error('usage: node scripts/play-smoke.cjs <cpr folder> <Ballerburg.exe>');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`console ${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    await page.goto(`http://127.0.0.1:${port}/web/index.html`);
    await page.setInputFiles('#folder', cprDir);
    await page.waitForFunction(() => !document.getElementById('level').disabled);
    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => /Shot tables read/.test(document.getElementById('status').textContent));
    await page.click('#start');
    await page.waitForFunction(() => window.ballerburgPlay.state() !== null);

    const weapons = await page.evaluate(() => window.ballerburgPlay.weapons.map((w) => w.type));
    // Buy through the button once (the first choice in the menu), then check the log line.
    await page.click('#buyBtn');
    const bought = (await page.evaluate(() => window.ballerburgPlay.log())).some((l) => /^Bought type/.test(l));
    if (!bought) throw new Error('the Buy button did not buy anything');
    let shots = 0;
    let state = await page.evaluate(() => window.ballerburgPlay.state());
    while (!state.over && shots < 3000) {
      // Human turn: aim at the CPU palace with the next weapon and fire; the CPU plays inside the call.
      const weapon = weapons[shots % weapons.length];
      await page.evaluate((w) => window.ballerburgPlay.aimAtCpu(w), weapon);
      state = await page.evaluate((w) => window.ballerburgPlay.fire(w), weapon);
      shots += 1;
    }
    const log = await page.evaluate(() => window.ballerburgPlay.log());
    const hud = await page.textContent('#hud');
    const result = await page.textContent('#result');
    const buttonsAfter = await page.evaluate(() => ({
      fire: document.getElementById('fire').disabled, restart: document.getElementById('restart').disabled,
    }));
    console.log(JSON.stringify({
      over: state.over,
      turns: state.turn,
      salvosByYou: state.fired[0],
      salvosByCpu: state.fired[1],
      palaceHp: state.palaceHp,
      result,
      hud,
      logLines: log.length,
      fireDisabledAtEnd: buttonsAfter.fire,
      restartEnabledAtEnd: !buttonsAfter.restart,
      boughtByButton: bought,
      consoleErrors: errors,
    }, null, 2));
    if (!state.over) process.exitCode = 1;
    if (errors.length > 0) process.exitCode = 1;
  } catch (err) {
    console.error(err.stack || String(err));
    console.error('console errors so far:', errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    server.close();
  }
});
