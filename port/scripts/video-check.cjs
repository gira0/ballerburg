// Headless check of the videos (P8.4g). Usage, after `npm run build` and `npm run assets`:
//   node scripts/video-check.cjs ../extracted_out/port/videos
// It shows the intro once, starts a mission with a weapon clip from the menu, skips it, and plays a chapter-end clip
// on the battle page to its end.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const videos = process.argv[2];
if (!videos) throw new Error('usage: video-check.cjs <videos folder>');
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
  const origin = `http://127.0.0.1:${server.address().port}`;
  /** Waits until the picture moves and returns the clip's size. */
  const playing = async () => {
    await page.waitForFunction(() => document.querySelector('#videoBox video')?.currentTime > 0.3);
    return page.$eval('#videoBox video', (v) => ({ width: v.videoWidth, height: v.videoHeight, seconds: Math.round(v.duration) }));
  };
  const gone = () => page.waitForSelector('#videoBox', { state: 'detached' });

  await page.goto(`${origin}/web/menu.html?plain`);
  await page.setInputFiles('#videos', videos);
  const intro = await playing();
  assert.deepEqual(intro, { width: 640, height: 360, seconds: 171 });
  // The volumes of the options do not act on a film (P8.5ib); only the port's master volume does (half: 0.25).
  assert.equal(await page.evaluate(async () => {
    const { settings } = await import('../src/settings.js');
    settings.update({ effects: 0, music: 0, speech: 0 });
    return document.querySelector('#videoBox video').volume;
  }), 0.25);
  await page.keyboard.press('Escape');
  await gone();
  await page.reload(); // the kept files are handed back; the intro must not come again
  await page.waitForFunction(() => /videos folder/.test(document.getElementById('kept').textContent));
  await page.waitForTimeout(500);
  assert.equal(await page.locator('#videoBox').count(), 0, 'the intro plays once per session');

  await page.fill('#name', 'Tester');
  await page.click('#new-profile button');
  await page.evaluate(async () => {
    const P = await import('../src/campaign/profiles.js');
    P.saveProfiles(localStorage, P.recordWin(P.loadProfiles(localStorage), { chapter: 1, level: 1 }, 100));
  });
  await page.reload();
  await page.locator('#campaigns button').nth(1).click(); // Wald, mission 2
  await page.click('#start');
  const weapon = await playing();
  assert.equal(weapon.seconds, 8);
  assert.ok(new URL(page.url()).pathname.endsWith('menu.html'), 'the battle page opens after the clip');
  await page.click('#videoSkip');
  await page.waitForURL(/index\.html\?/);
  await page.waitForFunction(() => /videos folder/.test(document.getElementById('kept').textContent));

  const end = await page.evaluate(async () => {
    const { mountVideos } = await import('../src/videoPlayer.js');
    const { chapterEndClip } = await import('../src/videos.js');
    const played = mountVideos(document.getElementById('videos')).play(chapterEndClip({ chapter: 1, level: 8 }));
    for (let n = 0; n < 100 && !document.querySelector('#videoBox video'); n++) await new Promise((r) => setTimeout(r, 50));
    document.querySelector('#videoBox video').playbackRate = 16;
    return played;
  });
  assert.equal(end, 'ended');
  assert.deepEqual(errors, []);
  console.log('videos ok: intro once, mission clip before the battle page and skippable, chapter-end clip to its end');
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
