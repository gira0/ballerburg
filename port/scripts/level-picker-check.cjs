// Headless check of the web level picker (P8.7ad): loads the page from dist/web, picks the user's own converted
// folder, chooses every level in the menu and compares what the page read and drew with the files the manifest names.
// Usage (after `npm run build`):
//   node scripts/level-picker-check.cjs <path to extracted_out/port/cpr> <path to Ballerburg.exe>
// Per level: the two files read (Level\LevelNN.pln and .hmm, by path and size), the status line, all 16384 canvas
// pixels, one shot against flight() in node, and every building of a started match against castle_layouts.json.
// Then: a fast switch through all levels, picking the parent folder, and two broken pages that must fail the check.
// Needs Playwright (see play-smoke.cjs). Prints counts only, writes no file and no game data.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cprArg, exePath] = process.argv.slice(2);
if (!cprArg || !exePath) {
  console.error('usage: node scripts/level-picker-check.cjs <cpr folder> <Ballerburg.exe>');
  process.exit(2);
}
const cprDir = path.resolve(cprArg);
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const LEVELS = 28;
const GRID_SIZE = 65540;
const FLAGS_SIZE = 4096;
const CELLS = 128 * 128;

const assert = (ok, message) => { if (!ok) throw new Error(message); };

/** Serves dist/; `edit` may change the page's HTML (for the broken pages). */
function serve(edit) {
  const server = http.createServer((req, res) => {
    const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
    if (path.extname(file) === '.html') res.end(edit(fs.readFileSync(file, 'utf8')));
    else fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => { server.listen(0, '127.0.0.1', () => resolve(server)); });
}

/** What each level must show, from the manifest's names and the files themselves (not from assetFolder.ts). */
async function expectations() {
  const load = (name) => import(path.join(dist, 'src', `${name}.js`));
  const [levelFiles, levelView, collision, aim, shots, castles, castleLayout, play] = await Promise.all(
    ['levelFiles', 'levelView', 'collision', 'aim', 'shotPhysics', 'castles', 'castleLayout', 'play'].map(load));
  const { records } = JSON.parse(fs.readFileSync(path.join(cprDir, 'manifest.json'), 'utf8'));
  const layoutDoc = castleLayout.parseLayoutDoc(JSON.parse(fs.readFileSync(path.join(cprDir, 'castle_layouts.json'), 'utf8')));
  const tables = shots.readShotTables(new Uint8Array(fs.readFileSync(exePath)));
  const fileOf = (name) => {
    const hits = records.filter((r) => r.name === name && r.status === 'entry');
    assert(hits.length === 1, `manifest: ${hits.length} entries named ${name}`);
    return hits[0].file;
  };
  const ids = records.map((r) => /^Level\\(Level\d+)\.pln$/.exec(r.name)?.[1]).filter(Boolean).sort();
  return ids.map((id) => {
    const gridFile = fileOf(`Level\\${id}.pln`);
    const flagsFile = fileOf(`Level\\${id}.hmm`);
    const grid = new Uint8Array(fs.readFileSync(path.join(cprDir, gridFile)));
    const flags = new Uint8Array(fs.readFileSync(path.join(cprDir, flagsFile)));
    assert(grid.length === GRID_SIZE && flags.length === FLAGS_SIZE, `${id}: sizes ${grid.length}, ${flags.length}`);
    let fills = 0;
    for (let i = 0; i < CELLS; i++) if (grid[32772 + 2 * i] === 0xcd && grid[32773 + 2 * i] === 0xcd) fills += 1;
    // the picture, with the start cell on top as the page paints it
    const pixels = Buffer.from(levelView.levelToRgba(levelFiles.parseHmm(grid)));
    const [c, r] = aim.START_CELL;
    pixels.set([0xff, 0xd2, 0x1f, 0xff], (r * 128 + c) * 4);
    const terrain = collision.loadCollisionTables(grid, flags);
    const shot = aim.flight(tables, terrain, { heading: 2048, elevation: 300, power: 20 });
    const game = play.newGame(terrain, tables, 1, castleLayout.castlesForLevel(layoutDoc, castles.levelNumber(id)));
    // the centre of every building in canvas pixels (4 per view cell, 256 world units each)
    // the building under the chosen weapon is marked in yellow, so it is left out
    const [marked] = play.weaponsOf(game);
    const under = marked && game.match.sim.castles[0].weapons[marked.slot];
    const castleCells = [0, 1].map((side) => play.cellsOf(game, side)
      .filter((x) => !(side === 0 && under && x.b === under.b && x.c === under.c))
      .map((x) => ({ palace: x.type === 29, at: [x.x, x.z].map((v) => (v + x.size / 2) / 256 + 256).map(Math.floor) })));
    return { id, gridFile, flagsFile, fills, pixels, shot, castleCells };
  });
}

/** The canvas (512 x 512) as RGBA, read back at `size` x `size` pixels. */
const canvasPixels = (page, size = 128) => page.evaluate((n) => {
  // read from a copy, so that the page's own canvas gives no readback warning
  const copy = new OffscreenCanvas(n, n).getContext('2d', { willReadFrequently: true });
  copy.imageSmoothingEnabled = false;
  copy.drawImage(document.getElementById('view'), 0, 0, n, n);
  let s = '';
  for (const b of copy.getImageData(0, 0, n, n).data) s += String.fromCharCode(b);
  return btoa(s);
}, size).then((b64) => Buffer.from(b64, 'base64'));

const statusText = (page) => page.textContent('#status');
const settled = (page, id) => page.waitForFunction(
  (want) => {
    const t = document.getElementById('status').textContent;
    return t.startsWith(`${want}: `) || t.startsWith(`No ${want} loaded`);
  }, id, { timeout: 10000 });

async function openPage(browser, server, errors) {
  const page = await browser.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errors.push(`console ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript(() => {
    window.readLog = [];
    const read = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = async function arrayBuffer() {
      const bytes = await read.call(this);
      window.readLog.push([this.webkitRelativePath, bytes.byteLength]);
      return bytes;
    };
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  return page;
}

const pickFolder = async (page, dir) => {
  await page.setInputFiles('#folder', dir);
  await page.waitForFunction(() => !document.getElementById('level').disabled, null, { timeout: 30000 });
};

/** Chooses one level in the menu and checks the files read, the status line and every pixel. */
async function checkLevel(page, want, prefix) {
  // choose another level first when this one is already selected, else no change event is sent
  if (await page.inputValue('#level') === want.id) {
    const other = want.id === 'Level01' ? 'Level02' : 'Level01';
    await page.selectOption('#level', other);
    await settled(page, other);
  }
  await page.evaluate(() => { window.readLog.length = 0; });
  await page.selectOption('#level', want.id);
  await settled(page, want.id);
  const status = await statusText(page);
  assert(status.startsWith(`${want.id}: 128 x 128 cells, ${want.fills} fill cells, terrain loaded.`),
    `${want.id}: status "${status}"`);
  const read = (await page.evaluate(() => window.readLog)).map(([p, n]) => `${p} ${n}`).sort();
  const expected = [`${prefix}${want.gridFile} ${GRID_SIZE}`, `${prefix}${want.flagsFile} ${FLAGS_SIZE}`].sort();
  assert(JSON.stringify(read) === JSON.stringify(expected), `${want.id}: read ${read}, expected ${expected}`);
  assert((await canvasPixels(page)).equals(want.pixels), `${want.id}: canvas differs from the grid file`);
}

/** Fires one shot and starts a match on the loaded level (needs the EXE). */
async function checkPlay(page, want) {
  await page.keyboard.press('Space');
  const ends = { hit: 'hit the terrain', 'left-view': 'left the view', 'max-ticks': 'ran out of ticks' };
  const text = `Last shot: ${want.shot.cells.length} cells, ${ends[want.shot.end]} after ${want.shot.ticks} ticks.`;
  const readout = await page.textContent('#readout');
  assert(readout.includes(text), `${want.id}: readout "${readout}", expected "${text}"`);
  await page.click('#start');
  const log = await page.evaluate(() => window.ballerburgPlay.log());
  assert(log.some((l) => l.includes("the game's own layouts")), `${want.id}: match without castle_layouts.json`);
  const pixels = await canvasPixels(page, 512);
  const at = ([c, r]) => pixels.subarray((r * 512 + c) * 4, (r * 512 + c) * 4 + 3).toString('hex');
  want.castleCells.forEach((cells, side) => {
    for (const cell of cells) {
      const colour = (cell.palace ? ['cfe0ff', 'ffd0cd'] : ['4f8cff', 'e0524c'])[side];
      assert(colour === at(cell.at), `${want.id}: side ${side} building at ${cell.at} has colour ${at(cell.at)}`);
    }
  });
}

/** The whole picker on one page: menu, then every level. */
async function checkPicker(browser, server, wants, errors) {
  const page = await openPage(browser, server, errors);
  await pickFolder(page, cprDir);
  const options = await page.$$eval('#level option', (os) => os.map((o) => o.value));
  assert(JSON.stringify(options) === JSON.stringify(wants.map((w) => w.id)), `menu: ${options}`);
  await settled(page, 'Level00');
  for (const want of wants) await checkLevel(page, want, `${path.basename(cprDir)}/`);
  return page;
}

async function main() {
  const wants = await expectations();
  assert(wants.length === LEVELS, `manifest: ${wants.length} levels, expected ${LEVELS}`);
  assert(new Set(wants.map((w) => w.pixels.toString('latin1'))).size === LEVELS, 'two levels have the same picture');
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const servers = [];
  const start = async (edit) => { const s = await serve(edit); servers.push(s); return s; };
  try {
    const errors = [];
    const server = await start((html) => html);
    const page = await checkPicker(browser, server, wants, errors);

    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => /Shot tables read/.test(document.getElementById('status').textContent));
    for (const want of wants) {
      await page.selectOption('#level', want.id);
      await settled(page, want.id);
      await checkPlay(page, want);
    }

    // A fast switch through all levels without waiting: the last choice must win.
    const last = wants[LEVELS - 1];
    const quick = await openPage(browser, server, errors);
    await pickFolder(quick, cprDir);
    await quick.evaluate(() => {
      const select = document.getElementById('level');
      for (const o of select.options) { select.value = o.value; select.dispatchEvent(new Event('change')); }
    });
    await settled(quick, last.id);
    await quick.waitForTimeout(300); // late loads would overwrite the picture here
    assert((await statusText(quick)).startsWith(`${last.id}: `), 'fast switch: status is not the last level');
    assert((await canvasPixels(quick)).equals(last.pixels), 'fast switch: picture is not the last level');

    // The parent folder (extracted_out/port) works too: its cpr/ holds the levels.
    const parentDir = path.dirname(cprDir);
    const parent = await openPage(browser, server, errors);
    await pickFolder(parent, parentDir);
    assert(await parent.locator('#level option').count() === LEVELS, 'parent folder: wrong number of levels');
    await settled(parent, 'Level00');
    await checkLevel(parent, wants[8], `${path.basename(parentDir)}/${path.basename(cprDir)}/`);

    // The check must fail on a page with the old field names, and on one that swaps grid and flags.
    const broken = {
      oldFieldNames: (h) => h.replaceAll('pair.grid', 'pair.hmm').replaceAll('pair.flags', 'pair.him'),
      swapped: (h) => h.replace('readEntry(pair.grid), readEntry(pair.flags)', 'readEntry(pair.flags), readEntry(pair.grid)'),
    };
    const rejected = {};
    const html = fs.readFileSync(path.join(dist, 'web', 'index.html'), 'utf8');
    for (const [name, edit] of Object.entries(broken)) {
      assert(edit(html) !== html, `${name}: the edit changed nothing`);
      const message = await checkPicker(browser, await start(edit), wants, []).then(() => null, (e) => e.message);
      assert(message !== null && /status "No Level/.test(message), `${name}: not rejected as expected (${message})`);
      rejected[name] = message;
    }
    assert(errors.length === 0, `console: ${errors.join('; ')}`);

    const ends = {};
    for (const w of wants) ends[w.shot.end] = (ends[w.shot.end] ?? 0) + 1;
    console.log(JSON.stringify({
      levels: wants.length,
      filesRead: wants.length * 2,
      pixelsCompared: wants.length * CELLS,
      fillCellsPerLevel: [...new Set(wants.map((w) => w.fills))],
      shotEnds: ends,
      buildingsCompared: wants.reduce((n, w) => n + w.castleCells.flat().length, 0),
      fastSwitch: 'last level wins',
      parentFolder: 'ok',
      brokenPagesRejected: rejected,
      consoleErrors: errors,
    }, null, 2));
  } finally {
    await browser.close();
    for (const s of servers) s.close();
  }
}

main().catch((err) => { console.error(err.stack || String(err)); process.exitCode = 1; });
