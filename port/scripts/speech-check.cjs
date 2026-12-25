// Headless check of the match speech (P8.4c, P8.4d, P8.4da, P8.4dc): every clip the page can ask for is on the disc and decodes, its length
// fits the game's table, and matches on the page say comparisons, chatter, hints and lines on hits and losses. Usage (after `npm run build`):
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
/** Clips that the disc has longer than the game's table says, by this many seconds: the game takes them to be over. */
const LONGER = { K10501: 0.7, H1043: 0.7, E5052: 0.9 };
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
    await page.addInitScript(() => {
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

    const clips = await page.evaluate(async (LONGER) => {
      const { clipFile, readSpeechTables, speechEvents } = await import('/src/speech.js');
      const { campaignEvents } = await import('/src/speechCampaign.js');
      const { orderEvents } = await import('/src/speechOrders.js');
      const { relativeKey } = await import('/src/assetFolder.js');
      const files = new Map([...document.querySelector('[data-sound="folder"]').files]
        .map((f) => [relativeKey(f.webkitRelativePath).toLowerCase(), f]));
      const tables = readSpeechTables(new Uint8Array(await document.getElementById('exe').files[0].arrayBuffer()));
      const ctx = new OfflineAudioContext(1, 1, 44100);
      const result = { events: 0, wanted: 0, decoded: 0, lengthFits: 0, odd: [], levels: {} };
      for (const event of [...speechEvents(), ...campaignEvents(), ...orderEvents()]) {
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
          if (duration > seconds - 3 && duration < seconds + (LONGER[`${event.name}${v + 1}`] ?? 0.2)) result.lengthFits += 1;
          else result.odd.push(`${event.name}${v + 1}: ${duration.toFixed(1)} s, table ${seconds} s`);
        }
      }
      return result;
    }, LONGER);
    check(clips.decoded === clips.wanted, 'not every clip was found and decoded');
    check(clips.lengthFits === clips.wanted, 'a clip is longer than the game table says, or much shorter');

    const spoken = () => page.evaluate(() => [...window.ballerburgPlay.sounds.speech.spoken]);
    const setSlider = (name, value) => page.$eval(`[data-speech="${name}"]`, (el, v) => {
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, value);
    const start = async () => {
      await page.click((await page.isVisible('#restart')) && !(await page.isDisabled('#restart')) ? '#restart' : '#start');
    };
    // Runs the match 16 ticks (one second of the game) at a time, much faster than real time, and notes the second in
    // which each line began. With `shoot` the player fires every loaded weapon at the computer's castle.
    const play = (seconds, shoot) => page.evaluate(([n, fire]) => {
      const p = window.ballerburgPlay;
      const { spoken: said } = p.sounds.speech;
      const heard = [];
      for (let i = 0; i < n && !p.state().over; i++) {
        if (fire) {
          for (const w of p.weapons()) {
            if (w.refusal !== undefined) continue;
            p.aimAtCpu(w.slot);
            p.fire(w.slot);
          }
        }
        const before = said.length;
        p.run(16);
        for (const path of said.slice(before)) {
          heard.push({ second: Math.floor(p.state().tick / 16), clip: path.split('/').pop().replace(/\.mp3$/, '') });
        }
      }
      return { heard };
    }, [seconds, shoot]);

    // Speech volume 0: not a word in two minutes.
    await setSlider('volume', '0');
    await start();
    await play(120, false);
    check((await spoken()).length === 0, 'a line at speech volume 0');

    // A player who only watches: hints at once, then one line after 80 s of quiet or more.
    await setSlider('volume', '4');
    await start();
    const watching = await play(600, false);
    const chatter = watching.heard.filter((l) => /^(c|f)/.test(l.clip));
    check(chatter.length >= 2, 'fewer than two comparison or chatter lines');
    check(watching.heard.some((l) => /^f20/.test(l.clip)), 'no idle line');
    let last = 0;
    for (const line of watching.heard) {
      if (/^(c|f)/.test(line.clip)) check(line.second - last >= 80, `${line.clip} only ${line.second - last} s after a line`);
      last = line.second;
    }

    // A player who fires: comments on hits and losses, over some matches.
    const fighting = [];
    for (let i = 0; i < 4; i++) {
      await start();
      fighting.push((await play(600, true)).heard.map((l) => `${l.second} ${l.clip}`));
    }
    const clipsOf = fighting.flat().map((l) => l.split(' ')[1]);
    check(clipsOf.some((c) => /^d[2-5]/.test(c)), 'no line about an enemy building or weapon');
    // Let one clip play.
    await page.waitForTimeout(1500);
    check(await page.evaluate(() => window.playing.includes('speech')), 'no speech clip played');
    check(errors.length === 0, 'console errors');
    console.log(JSON.stringify({
      status: await page.textContent('[data-speech="status"]'), clips, watching: watching.heard, fighting, errors, failures,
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
