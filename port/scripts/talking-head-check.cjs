// Headless check of the talking head in the compass (P8.4j): starts a match, runs it until somebody speaks and looks
// whether the compass shows a moving picture for as long as the line, and nothing afterwards or without the clips.
// Usage (after `npm run build`):
//   node scripts/talking-head-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder> <Videos folder> [folder for pictures]
// The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, sound, videos, pictures] = process.argv.slice(2);
if (!videos) {
  console.error('usage: node scripts/talking-head-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder> <Videos folder> [folder for pictures]');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

async function run(browser, withClips) {
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' && /talking|speech/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level00: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction(() => /in 3D\. Start|No 3D/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('[data-sound="folder"]', path.resolve(sound));
  await page.waitForFunction(() => /\d+ speech/.test(document.querySelector('[data-speech="status"]').textContent), null, { timeout: 60000 });
  if (withClips) await page.setInputFiles('#heads', path.resolve(videos));
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');
  await page.waitForSelector('#gameHud', { state: 'visible' });
  await page.evaluate(() => document.getElementById('stage').scrollIntoView());
  const head = page.locator('[data-hud="head"]');
  assert(await head.count() === 1 && await head.isHidden(), 'a head before anybody spoke');

  // One second of the game at a time until the first line.
  const clip = await page.evaluate(() => {
    const p = window.ballerburgPlay;
    for (let i = 0; i < 600 && p.sounds.speech.spoken.length === 0 && !p.state().over; i++) p.run(16);
    return p.sounds.speech.spoken.at(-1);
  });
  assert(clip, 'nobody spoke');
  const seen = new Set();
  let shown = 0;
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(90);
    if (!await head.isVisible()) continue;
    shown += 1;
    seen.add(await head.evaluate((c) => c.toDataURL()));
  }
  if (!withClips) {
    assert(shown === 0, 'a head without the clips');
  } else {
    assert(shown >= 8 && seen.size >= 4, `the compass showed ${seen.size} different pictures in ${shown} looks`);
    if (pictures) {
      await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
      await page.screenshot({ path: path.join(pictures, 'talking-head.png') });
    }
    const colours = await head.evaluate((c) => new Set(new Uint32Array(c.getContext('2d').getImageData(20, 20, 96, 96).data.buffer)).size);
    assert(colours > 100, `only ${colours} colours in the head`);
    await head.waitFor({ state: 'hidden', timeout: 90000 });
  }
  assert(errors.length === 0, errors.join('\n'));
  await page.close();
  console.log(withClips ? `ok: ${clip} showed ${seen.size} pictures and the head left with the line` : `ok: without clips ${clip} is only heard`);
}

async function main() {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
  await run(browser, true);
  await run(browser, false);
  await browser.close();
  server.close();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
