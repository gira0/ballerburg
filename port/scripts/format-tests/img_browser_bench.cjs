// Decodes the encoded sample (img_encode.py, manifest in /tmp/fmt/img) in a real browser with createImageBitmap, times
// the decode (median of 7, each a fresh decode), and compares the pixels with the PNG of the same image, decoded by the
// same browser. Reports per format: bytes, decode time, support, exact pixels, PSNR over the visible pixels (alpha>0
// in either image). Usage: node scripts/format-tests/img_browser_bench.cjs [manifest]
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const manifestFile = process.argv[2] ?? '/tmp/fmt/img/manifest.json';
const manifest = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
const root = path.resolve(path.dirname(manifestFile));
const server = http.createServer((req, res) => {
  // Only a plain file name directly inside the manifest folder is served: no separators, no dot names.
  let name;
  try { name = decodeURIComponent(req.url.slice(1)); } catch { res.writeHead(400); res.end(); return; }
  if (!/^[A-Za-z0-9._-]+$/.test(name) || name.startsWith('.')) { res.writeHead(404); res.end(); return; }
  const file = path.join(root, path.basename(name));
  if (path.dirname(file) !== path.resolve(root) || !fs.existsSync(file)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': name.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});

// The page: decode, time, and pixel-compare. Runs in the browser.
const PAGE = `<!doctype html><script>
async function load(name) {
  const bytes = new Uint8Array(await (await fetch('/' + encodeURIComponent(name))).arrayBuffer());
  return bytes;
}
async function decodeOnce(bytes, type) {
  const blob = new Blob([bytes], { type });
  const t = performance.now();
  // same options for the reference and the encoded file: no alpha premultiplication, no colour conversion
  const bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const dt = performance.now() - t;
  return { bmp, dt };
}
async function pixels(bmp) {
  const c = new OffscreenCanvas(bmp.width, bmp.height);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  return { w: bmp.width, h: bmp.height, data: ctx.getImageData(0, 0, bmp.width, bmp.height).data };
}
window.benchOne = async (refName, fileName, type) => {
  const refBytes = await load(refName);
  const ref = await decodeOnce(refBytes, 'image/png');
  const refPx = await pixels(ref.bmp);
  const bytes = await load(fileName);
  const times = [];
  let last = null;
  for (let i = 0; i < 7; i++) {
    const r = await decodeOnce(bytes, type);
    times.push(r.dt);
    if (last) last.bmp.close();
    last = r;
  }
  const px = await pixels(last.bmp);
  if (px.w !== refPx.w || px.h !== refPx.h) return { error: 'size ' + px.w + 'x' + px.h + ' vs ' + refPx.w + 'x' + refPx.h, times };
  let exact = true, se = 0, n = 0, maxd = 0;
  for (let i = 0; i < px.data.length; i += 4) {
    if (px.data[i + 3] === 0 && refPx.data[i + 3] === 0) continue; // hidden in both
    n++;
    let d = 0;
    for (let k = 0; k < 4; k++) { const e = Math.abs(px.data[i + k] - refPx.data[i + k]); if (e > d) d = e; se += e * e; }
    if (d > maxd) maxd = d;
    if (d) exact = false;
  }
  const mse = se / (n * 4);
  times.sort((a, b) => a - b);
  return { median_ms: +times[3].toFixed(2), min_ms: +times[0].toFixed(2), exact, maxdiff: maxd, psnr: exact ? null : +(10 * Math.log10(255 * 255 / mse)).toFixed(1), visible: n };
};
</script>`;

const MIME = { 'webp': 'image/webp', 'avif': 'image/avif', 'jxl': 'image/jxl' };

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  fs.writeFileSync(path.join(root, 'bench.html'), PAGE);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(`${base}/bench.html`);
  const version = browser.version();
  const formats = Object.keys(manifest.items[0].formats);
  const table = {};
  // the support question first: does this browser create a bitmap from each format at all?
  for (const key of formats) table[key] = { ok: 0, fail: 0, bytes: 0, median: [], psnr: [], exact: 0, visible: 0, errors: [] };
  table.png = { ok: 0, bytes: 0, median: [] };
  for (const item of manifest.items) {
    table.png.bytes += item.png_bytes;
    const refName = path.basename(item.png_file);
    for (const key of formats) {
      const f = item.formats[key];
      const name = path.basename(f.file);
      const type = MIME[key.split('-')[0]];
      table[key].bytes += f.bytes;
      let r;
      try { r = await page.evaluate(([a, b, c]) => window.benchOne(a, b, c), [refName, name, type]); }
      catch (e) { r = { error: String(e.message || e).split('\n')[0] }; }
      if (r.error) { table[key].fail++; table[key].errors.push(r.error); continue; }
      table[key].ok++;
      table[key].median.push(r.median_ms);
      if (r.exact) table[key].exact++;
      if (r.psnr !== null) table[key].psnr.push(r.psnr);
      table[key].visible++;
    }
    const pngR = await page.evaluate(([a]) => window.benchOne(a, a, 'image/png'), [refName]);
    if (!pngR.error) { table.png.ok++; table.png.median.push(pngR.median_ms); }
  }
  await browser.close();
  server.close();
  fs.unlinkSync(path.join(root, 'bench.html'));
  const med = (xs) => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b); return +s[Math.floor(s.length / 2)].toFixed(2); };
  const out = { browser: version, items: manifest.items.length, formats: {} };
  for (const key of ['png', ...formats]) {
    const t = table[key];
    out.formats[key] = { bytes: t.bytes, decodable: t.ok, failed: t.fail, median_decode_ms_per_image: med(t.median),
      exact_images: t.exact ?? null, min_psnr_db: t.psnr && t.psnr.length ? Math.min(...t.psnr) : null,
      median_psnr_db: t.psnr && t.psnr.length ? med(t.psnr) : null, errors: t.errors ? [...new Set(t.errors)].slice(0, 2) : [] };
  }
  console.log(JSON.stringify(out, null, 1));
})().catch((e) => { console.error(e); process.exit(1); });
