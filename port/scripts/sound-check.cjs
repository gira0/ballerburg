// Headless check of the page's sounds (P8.4b): loads the page from dist/web with the user's own files, decodes every
// effect the page finds, plays a match, and checks what was started and that it reached the output.
// Usage (after `npm run build`):
//   node scripts/sound-check.cjs <extracted_out/port/cpr> <Ballerburg.exe> <Sound folder of the disc>
// Prints counts, sound indices and file names only; no audio is written.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cprDir, exePath, soundDir] = process.argv.slice(2);
if (!cprDir || !exePath || !soundDir) {
  console.error('usage: node scripts/sound-check.cjs <cpr folder> <Ballerburg.exe> <Sound folder>');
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
    // Listen at the output: whatever is connected to the speakers also goes to an analyser.
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (target, ...rest) {
        if (target instanceof AudioDestinationNode) {
          const tap = target.context.createAnalyser();
          connect.call(this, tap);
          const data = new Float32Array(tap.fftSize);
          window.outputPeak = 0;
          setInterval(() => {
            tap.getFloatTimeDomainData(data);
            for (const v of data) window.outputPeak = Math.max(window.outputPeak, Math.abs(v));
          }, 20);
        }
        return connect.call(this, target, ...rest);
      };
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
    const status = () => page.textContent('[data-sound="status"]');

    // Without any file the page stays silent and works.
    await page.click('h1');
    check(await page.evaluate(() => window.ballerburgPlay.sounds.played.length === 0), 'a sound without files');

    await page.setInputFiles('#folder', cprDir);
    await page.waitForFunction(() => /\d+ sound effects/.test(document.querySelector('[data-sound="status"]').textContent), null, { timeout: 60000 });
    await page.waitForFunction(() => !document.getElementById('level').disabled);
    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => !document.getElementById('start').disabled);
    await page.setInputFiles('[data-sound="folder"]', soundDir);
    await page.waitForFunction(() => /music and atmosphere/.test(document.querySelector('[data-sound="status"]').textContent), null, { timeout: 60000 });

    // Every effect file must decode in the browser.
    const decoded = await page.evaluate(async () => {
      const { soundFiles } = await import('/src/sounds.js');
      const { cprRecords, relativeKey } = await import('/src/assetFolder.js');
      const files = new Map([...document.getElementById('folder').files].map((f) => [relativeKey(f.webkitRelativePath), f]));
      const wanted = soundFiles(cprRecords(JSON.parse(await files.get('manifest.json').text())));
      const ctx = new OfflineAudioContext(1, 1, 44100);
      let ok = 0;
      for (const file of wanted.values()) {
        const sound = await ctx.decodeAudioData(await files.get(file).arrayBuffer());
        if (sound.duration > 0) ok += 1;
      }
      return { wanted: wanted.size, ok };
    });
    check(decoded.wanted === 98 && decoded.ok === 98, 'not all 98 effects were found and decoded');

    const track = () => page.evaluate(() => window.ballerburgPlay.sounds.track());
    const trackIs = (name) => page.waitForFunction((n) => window.ballerburgPlay.sounds.track() === n, name, { timeout: 10000 })
      .catch(() => check(false, `track is not ${name}`));
    await page.click('h1');
    await trackIs('Menue.mp3');
    await page.click('#start');
    await trackIs('Level0107.mp3');
    const setMusic = (v) => page.$eval('[data-sound="music"]', (el, value) => {
      el.value = value;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }, v);
    await setMusic('0');
    await trackIs('WaldAtmo.mp3');
    await setMusic('4');

    // One shot of the player, in real time: launch, flight and impact.
    await page.waitForTimeout(500);
    check(await page.evaluate(() => window.ballerburgPlay.sounds.played.some((p) => p.index === 0x4f)), 'no start button sound');
    const before = await page.evaluate(() => window.ballerburgPlay.sounds.played.length);
    await page.evaluate(() => {
      window.outputPeak = 0;
      const { slot } = window.ballerburgPlay.weapons()[0];
      window.ballerburgPlay.aimAtCpu(slot);
      window.ballerburgPlay.fire(slot);
    });
    await page.waitForFunction(() => window.ballerburgPlay.log().some((l) => /^You (hit|shot)/.test(l)), null, { timeout: 40000 });
    await page.waitForTimeout(200);
    const firstShot = await page.evaluate((n) => window.ballerburgPlay.sounds.played.slice(n), before);
    await page.waitForTimeout(1500);
    const peak = await page.evaluate(() => window.outputPeak);
    check(peak > 0.001, 'no signal at the output');

    // To the end of the round, without waiting for the sounds in between. The page only remembers the newest sounds, so
    // they are collected on the way.
    const state = await page.evaluate(async () => {
      const play = window.ballerburgPlay;
      window.heard = new Set();
      window.collect = () => { for (const p of play.sounds.played) window.heard.add(p.index); };
      for (let i = 0; !play.state().over && i < 6000; i++) {
        for (const w of play.weapons()) {
          if (w.refusal !== undefined) continue;
          play.aimAtCpu(w.slot);
          play.fire(w.slot);
        }
        play.run(16);
        if (i % 16 === 0) await new Promise((r) => { setTimeout(r); });
        window.collect();
      }
      return play.state();
    });
    check(state.over, 'the round did not end');
    await trackIs('Menue.mp3');
    await page.waitForTimeout(500);
    const heard = await page.evaluate(() => { window.collect(); return [...window.heard].sort((a, b) => a - b); });
    check(heard.includes(0x3d), 'no collapse sound at the lost palace');
    check(errors.length === 0, 'console errors');
    console.log(JSON.stringify({
      status: await status(), decoded,
      firstShot: firstShot.map((p) => `0x${p.index.toString(16)} at ${p.at.toFixed(2)} s`),
      peak: Number(peak.toFixed(3)), ticks: state.tick, heard: heard.map((i) => `0x${i.toString(16)}`),
      lastTrack: await track(), errors, failures,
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
