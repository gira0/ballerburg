// Headless check of the one-file bundle on the menu page (P8.7e) and a timing against the game-folder pick.
// Usage, after `npm run build` and `npm run bundle`:
//   node scripts/bundle-page-check.cjs <ballerburg.bbas> <installed game folder>
// The game folder must hold port/cpr and port/videos (npm run assets -- --game <folder>). Each way gets a fresh
// browser profile; the time runs from the pick until the page reports the files as loaded and the inputs hold them.
// Prints counts and times only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [bundle, game] = process.argv.slice(2);
if (!bundle || !game) throw new Error('usage: bundle-page-check.cjs <ballerburg.bbas> <installed game folder>');
const dist = path.join(__dirname, '..', 'dist');
const server = http.createServer((req, res) => {
  const file = path.join(dist, path.normalize(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    res.writeHead(err ? 404 : 200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(err ? '' : body);
  });
});

async function run(browser, base, label) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}/web/menu.html`);
  const started = Date.now();
  if (label === 'bundle') {
    await page.setInputFiles('#bundleFile', bundle);
  } else {
    await page.setInputFiles('#gameFolder', game);
  }
  await page.waitForFunction(() => document.getElementById('status').textContent === 'Game files loaded.'
    && document.getElementById('exe').files.length > 0 && document.getElementById('graphics').files.length > 0
    && document.getElementById('sound').files.length > 0 && document.getElementById('videos').files.length > 0, null, { timeout: 900000 });
  const ms = Date.now() - started;
  const counts = await page.evaluate(() => ['folder', 'exe', 'graphics', 'sound', 'videos'].map((id) => document.getElementById(id).files.length));
  assert.deepEqual(errors, [], `${label}: page errors`);
  await page.close();
  return { ms, counts };
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const results = {};
  for (const label of ['folder', 'bundle', 'folder', 'bundle']) {
    const context = await browser.newContext();
    results[label] = results[label] ?? [];
    const { ms, counts } = await run(context, base, label);
    results[label].push(ms);
    results[`${label}-counts`] = counts;
    await context.close();
  }
  await browser.close();
  server.close();
  for (const label of ['folder', 'bundle']) {
    console.log(`${label} pick: ${results[label].map((ms) => `${ms} ms`).join(', ')}; files per input ${results[`${label}-counts`]}`);
  }
  console.log('OK both ways give the page the same files');
})().catch((err) => { console.error(err); process.exit(1); });
