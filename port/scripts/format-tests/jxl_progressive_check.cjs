// Tests whether a browser shows a JPEG XL image before the whole file has arrived (progressive / partial display).
// Serves one encoded file in chunks with pauses (the test file is chosen by the caller), loads it into an <img>, and
// every 200 ms records: how many bytes were sent, whether the img has a size, and the mean absolute pixel error of
// what is drawn against the fully decoded image (0 = final picture; 255 = blank). Chromium only (Playwright).
// Usage: node scripts/format-tests/jxl_progressive_check.cjs <manifest.json> <item-index> [keyA,keyB,...]
// Output: one JSON line per variant with the timeline. Files are read from the manifest folder under /tmp only.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const manifestFile = process.argv[2] ?? '/tmp/fmt/jxl/manifest.json';
const index = Number(process.argv[3] ?? 0);
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const item = manifest.items[index];
const keys = (process.argv[4] ?? Object.keys(item.formats).join(',')).split(',');
// chunk schedule: fraction of the file sent, then a pause in ms before the next chunk
const SCHEDULE = [[0.15, 1500], [0.4, 1500], [0.7, 1500], [1.0, 0]];

const files = Object.fromEntries(keys.map((k) => [k, fs.readFileSync(item.formats[k].file)]));
const pngBytes = fs.readFileSync(item.png_file);

const server = http.createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, 'http://x').pathname.slice(1));
  if (name === 'page') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body style="margin:0"></body>'); return; }
  const key = name.replace(/^f\//, '');
  if (!files[key]) { res.writeHead(404); res.end(); return; }
  const data = files[key];
  res.writeHead(200, { 'content-type': 'image/jxl', 'content-length': data.length, 'cache-control': 'no-store' });
  let sent = 0;
  for (const [frac, pause] of SCHEDULE) {
    const to = Math.round(data.length * frac);
    res.write(data.subarray(sent, to));
    sent = to;
    if (pause) await new Promise((r) => setTimeout(r, pause));
  }
  res.end();
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const out = { browser: browser.version(), item: item.name, bytes: {}, timelines: {} };
  for (const key of keys) {
    out.bytes[key] = files[key].length;
    const page = await browser.newPage();
    await page.goto(`${base}/page`);
    // the reference: the same file decoded in one piece (ref bitmap in an <img> at natural size)
    const timeline = await page.evaluate(async ([baseUrl, k, schedule]) => {
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const ref = await (async () => {
        const img = new Image();
        img.src = `${baseUrl}/f/${k}`;
        // reference: wait for the full picture (the server pauses only in the timed run, so this may be slow)
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0);
        return { w: c.width, h: c.height, data: x.getImageData(0, 0, c.width, c.height).data };
      })();
      const img = new Image();
      const samples = [];
      const t0 = performance.now();
      img.src = `${baseUrl}/f/${k}?timed=1`; // a new URL, so the image is not taken from the cache
      const sampleOnce = () => {
        const c = document.createElement('canvas');
        const w = ref.w, h = ref.h;
        c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });
        const drawable = img.naturalWidth > 0 ? img.naturalWidth : 0;
        if (drawable) x.drawImage(img, 0, 0, w, h);
        const d = x.getImageData(0, 0, w, h).data;
        let se = 0;
        for (let i = 0; i < d.length; i += 4) {
          for (let j = 0; j < 3; j++) se += Math.abs(d[i + j] - ref.data[i + j]);
        }
        return { t: Math.round(performance.now() - t0), size: drawable, mae: +(se / (w * h * 3)).toFixed(2) };
      };
      while (performance.now() - t0 < 20000) {
        samples.push(sampleOnce());
        if (samples.length > 2 && samples[samples.length - 1].mae === 0 && samples[samples.length - 2].mae === 0) break;
        await sleep(200);
      }
      return samples;
    }, [base, key, SCHEDULE]);
    out.timelines[key] = timeline;
    await page.close();
  }
  await browser.close();
  server.close();
  console.log(JSON.stringify(out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
