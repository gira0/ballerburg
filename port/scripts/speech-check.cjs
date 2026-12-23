// Headless check of the shot comments (P8.4c): every clip the page can ask for is on the disc and decodes, its length
// fits the game's table, and a match on the page says lines at the impacts. Usage (after `npm run build`):
//   node scripts/speech-check.cjs <extracted_out/port/cpr> <Ballerburg.exe> <Sound folder of the disc>
// Prints counts and clip names only; no audio is written.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cprDir, exePath, soundDir] = process.argv.slice(2);
if (!cprDir || !exePath || !soundDir) {
  console.error('usage: node scripts/speech-check.cjs <cpr folder> <Ballerburg.exe> <Sound folder>');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const failures = [];
const check = (ok, what) => { if (!ok) failures.push(what); };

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
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  try {
    const page = await browser.newPage();
    page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`); });
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    // The check moves the page's clock forward instead of waiting for the quiet time between two lines.
    await page.addInitScript(() => {
      const now = performance.now.bind(performance);
      window.skipped = 0;
      performance.now = () => now() + window.skipped;
      window.playing = [];
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        this.addEventListener('playing', () => window.playing.push(this.loop ? 'track' : 'speech'), { once: true });
        return play.call(this);
      };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
    await page.setInputFiles('#folder', cprDir);
    await page.waitForFunction(() => !document.getElementById('level').disabled, null, { timeout: 60000 });
    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => !document.getElementById('start').disabled);
    await page.setInputFiles('[data-sound="folder"]', soundDir);
    await page.waitForFunction(() => /\d+ speech/.test(document.querySelector('[data-speech="status"]').textContent), null, { timeout: 60000 });

    const clips = await page.evaluate(async () => {
      const { clipFile, readSpeechTables, speechEvents } = await import('/src/speech.js');
      const { relativeKey } = await import('/src/assetFolder.js');
      const files = new Map([...document.querySelector('[data-sound="folder"]').files]
        .map((f) => [relativeKey(f.webkitRelativePath).toLowerCase(), f]));
      const tables = readSpeechTables(new Uint8Array(await document.getElementById('exe').files[0].arrayBuffer()));
      const ctx = new OfflineAudioContext(1, 1, 44100);
      const result = { events: 0, wanted: 0, decoded: 0, lengthFits: 0, levels: {} };
      for (const event of speechEvents()) {
        result.events += 1;
        const level = tables.level(event.id);
        result.levels[level] = (result.levels[level] ?? 0) + 1;
        for (let v = 0; v < event.variants; v += 1) {
          result.wanted += 1;
          const file = files.get(clipFile(event, v));
          if (!file) continue;
          const { duration } = await ctx.decodeAudioData(await file.arrayBuffer());
          if (duration > 0) result.decoded += 1;
          // The table holds whole seconds of 16 ticks, rounded up, and up to 2 s more for a few clips.
          // The decoder may add a frame or two of padding.
          const seconds = tables.length(event.id + v) / 16;
          if (duration > seconds - 3 && duration < seconds + 0.1) result.lengthFits += 1;
        }
      }
      return result;
    });
    check(clips.decoded === clips.wanted, 'not every clip was found and decoded');
    check(clips.lengthFits === clips.wanted, 'a clip is longer than the game table says, or much shorter');

    const spoken = () => page.evaluate(() => [...window.ballerburgPlay.sounds.speech.spoken]);
    const weapons = await page.evaluate(() => window.ballerburgPlay.weapons.map((w) => w.type));
    const fire = (w) => page.evaluate((type) => { window.ballerburgPlay.aimAtCpu(type); return window.ballerburgPlay.fire(type); }, w);
    const setSlider = (name, value) => page.$eval(`[data-speech="${name}"]`, (el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    const start = async () => {
      await page.click((await page.isVisible('#restart')) && !(await page.isDisabled('#restart')) ? '#restart' : '#start');
      await page.evaluate(() => { window.skipped += 60000; });
    };

    // Speech volume 0: a turn without a word.
    await setSlider('volume', '0');
    await start();
    await fire(weapons[0]);
    await page.waitForTimeout(9000);
    check((await spoken()).length === 0, 'a line at speech volume 0');

    // Turns at the pace of a listener: the lines come at the impacts.
    await setSlider('volume', '4');
    let state;
    for (let i = 0; i < 4 && !state?.over; i += 1) {
      await page.evaluate(() => { window.skipped += 60000; });
      state = await fire(weapons[0]);
      await page.waitForTimeout(9000);
    }
    const lines = await spoken();
    check(lines.length > 0, 'no line in four turns');
    check(await page.evaluate(() => window.playing.includes('speech')), 'no speech clip played');
    check(errors.length === 0, 'console errors');
    console.log(JSON.stringify({
      status: await page.textContent('[data-speech="status"]'), clips, lines, errors, failures,
    }, null, 2));
  } catch (err) {
    console.error(err.stack || String(err));
    console.error('console errors so far:', errors);
    failures.push('stopped');
  } finally {
    await browser.close();
    server.close();
    process.exitCode = failures.length > 0 ? 1 : 0;
  }
});
