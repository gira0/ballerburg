// Headless check of the 3D match (P8.4fa, P8.3pd): plays one match on the page with real mouse and touch input only for
// aiming, firing, placing, repairing and tearing down, then lets a script fire every weapon until a castle falls.
// Usage (after `npm run build`):
//   node scripts/match3d-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// Checks on the way: every drawn castle equals the match state, balls show while they fly, impacts, smoke and craters
// too (P8.4fg), the picture changes, and no page or WebGL error. The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/match3d-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
  process.exit(2);
}
const BARN = 18, CATAPULT = 0x22, WALL = 0, PALACE = 29;
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

/** Opens the page, chooses the files, starts a match and takes over the clock of the picture. */
async function open(browser, options, errors) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level00: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction(() => /in 3D\. Start|No 3D/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  assert(await page.evaluate(() => document.body.classList.contains('three')), await page.textContent('#status'));
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');
  // This check works the plain panel; the game's battle screen has battle-hud-check.cjs.
  if (await page.evaluate(() => document.body.classList.contains('hud'))) await page.click('#hudBtn');
  return page;
}

/** In the page: draws a frame and reads it back as 16 x 12 fields of mean brightness. */
function look() {
  window.ballerburgPlay.stage().draw(1);
  const canvas = document.getElementById('battle');
  const gl = canvas.getContext('webgl2');
  const { width, height } = canvas;
  const pixels = new Uint8Array(4 * width * height);
  gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  const fields = new Array(16 * 12).fill(0);
  for (let i = 0; i < width * height; i++) {
    const field = Math.floor((12 * Math.floor(i / width)) / height) * 16 + Math.floor((16 * (i % width)) / width);
    fields[field] += (pixels[4 * i] + pixels[4 * i + 1] + pixels[4 * i + 2]) / (width * height / 64);
  }
  return { error: gl.getError(), fields };
}
const differ = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;

/** In the page: canvas point (CSS pixels) where a grid point of the player's castle shows, or a castle cell's middle. */
async function pointOf(page, { side = 0, b, c }) {
  return page.evaluate(async ({ side, b, c }) => {
    const { castleGridToWorld } = await import('../src/castles.js');
    const { sim } = window.ballerburgPlay.game().match;
    const castle = sim.castles[side], canvas = document.getElementById('battle');
    const [x, z] = castleGridToWorld(castle.start, b, c).map((v) => v / 51.2), y = castle.ground / 51.2;
    window.ballerburgPlay.stage().draw(1); // the view may have changed since the last picture
    const m = window.ballerburgPlay.stage().camera.matrix(canvas.clientWidth / canvas.clientHeight);
    const at = (r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
    return { x: (at(0) / at(3) + 1) / 2 * canvas.clientWidth, y: (1 - at(1) / at(3)) / 2 * canvas.clientHeight };
  }, { side, b, c });
}

const state = (page) => page.evaluate(() => {
  const { sim } = window.ballerburgPlay.game().match;
  const me = sim.castles[0];
  return { ...window.ballerburgPlay.state(), counts: window.ballerburgPlay.stage().counts(),
    cells: me.cells.map((x) => x && { type: x.type, b: x.b, c: x.c, durability: x.durability, building: Boolean(x.construction) }),
    slots: me.weapons.map((w) => w && { type: w.type, b: w.b, c: w.c }) };
});
const run = (page, ticks) => page.evaluate((n) => window.ballerburgPlay.run(n), ticks);

/** Free grid corner for a type, far from the castle's rim, whose ground no building hides from the camera. */
const freeCorner = (page, type) => page.evaluate(async (type) => {
  const { fits } = await import('../src/sim/orders.js');
  const { footprint, GRID_ROWS, GRID_COLS } = await import('../src/removal.js');
  const { castleGridToWorld } = await import('../src/castles.js');
  const play = window.ballerburgPlay, castle = play.game().match.sim.castles[0], n = footprint(type);
  const canvas = document.getElementById('battle');
  for (let b = 0; b <= GRID_ROWS - n; b++) {
    for (let c = 0; c <= GRID_COLS - n; c++) {
      if (!fits(castle, type, b, c)) continue;
      const [x, z] = castleGridToWorld(castle.start, b + n / 2, c + n / 2).map((v) => v / 51.2), y = castle.ground / 51.2;
      const m = play.stage().camera.matrix(canvas.clientWidth / canvas.clientHeight);
      const at = (r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r];
      const px = (at(0) / at(3) + 1) / 2 * canvas.clientWidth, py = (1 - at(1) / at(3)) / 2 * canvas.clientHeight;
      if (px < 20 || py < 60 || px > canvas.clientWidth - 20 || py > canvas.clientHeight - 20) continue;
      if (document.elementFromPoint(px + canvas.getBoundingClientRect().left, py + canvas.getBoundingClientRect().top) !== canvas) continue;
      const hit = play.stage().pickAt(px, py);
      if (hit && Math.hypot(hit.at[0] / 51.2 - x, hit.at[1] / 51.2 - z) < 1.5) return { b, c, n, px, py };
    }
  }
  return null;
}, type);

/** Presses a point of the 3D picture with the mouse or a finger. */
async function press(page, at, touch) {
  const box = await page.locator('#battle').boundingBox();
  if (touch) await page.touchscreen.tap(box.x + at.x, box.y + at.y);
  else await page.mouse.click(box.x + at.x, box.y + at.y);
}
const button = (page, id, touch) => (touch ? page.tap(id) : page.click(id));

/** Buys a piece at a free place through the page and returns its record from the match. */
async function buyAt(page, type, touch) {
  await page.selectOption('#buy', String(type));
  await button(page, '#placeBtn', touch);
  const place = await freeCorner(page, type);
  assert(place, `no visible place for type ${type}`);
  const before = await state(page);
  await press(page, { x: place.px, y: place.py }, touch);
  if (touch) {
    assert((await state(page)).cash === before.cash, 'a tap on the place already bought');
    await page.tap('#confirmBtn');
  }
  const after = await state(page);
  assert(after.cash < before.cash, `type ${type}: not bought (${await page.textContent('#news')})`);
  // Placing ends with the piece; a finger, which has no Shift, goes on until Cancel.
  assert(await page.isVisible('#cancelBtn') === Boolean(touch), 'placing after the purchase');
  if (touch) await button(page, '#cancelBtn', touch);
  await run(page, 3);
  const list = type >= 0x22 ? (await state(page)).slots : (await state(page)).cells;
  assert(list.some((x) => x && x.type === type && x.b === place.b && x.c === place.c),
    `type ${type} does not stand at ${place.b}, ${place.c}`);
  return place;
}

/** Repairs and tears down through the page, on a barn at `place`. */
async function repairAndTear(page, place, touch) {
  // The enemy would hit the barn meanwhile, so its weapons stay unloaded until the repair is done.
  const quiet = (ticks) => page.evaluate((n) => {
    for (const w of window.ballerburgPlay.game().match.sim.castles[1].weapons) if (w) [w.state, w.countdown] = [2, n];
  }, ticks);
  await quiet(400);
  const at = { b: place.b + place.n / 2, c: place.c + place.n / 2 };
  const cellAt = async () => (await state(page)).cells.find((x) => x && x.b === place.b && x.c === place.c);
  await run(page, 160);
  assert(!(await cellAt()).building, 'the barn is still being built');
  // Damage comes from the match in play; here the check takes some points off, to have it at a known place.
  await page.evaluate(({ b, c }) => {
    const { cells } = window.ballerburgPlay.game().match.sim.castles[0];
    cells.find((x) => x && x.b === b && x.c === c).durability -= 5;
  }, place);
  const hurt = (await cellAt()).durability;
  await press(page, await pointOf(page, at), touch);
  assert(await page.isVisible('#repairBtn'), 'a press on the barn does not choose it');
  assert(/^Bauernhaus /.test(await page.textContent('#chosenText')), await page.textContent('#chosenText'));
  const gold = (await state(page)).cash;
  await button(page, '#repairBtn', touch);
  assert((await state(page)).cash < gold, 'the repair costs nothing');
  await run(page, 6 * 16);
  assert((await cellAt()).durability === hurt + 5, `repaired from ${hurt} to ${(await cellAt()).durability}`);
  await button(page, '#tearBtn', touch);
  assert(await cellAt(), 'the first press on Tear down already did it');
  await button(page, '#tearBtn', touch);
  await run(page, 2);
  assert(!(await cellAt()), 'the barn still stands');
}

/** Chooses a weapon and a target in the picture, fires, and follows the ball. */
async function shoot(page, touch) {
  const weapon = await page.evaluate(() => window.ballerburgPlay.weapons().find((w) => w.refusal === undefined).slot);
  const { b, c, type } = (await state(page)).slots[weapon];
  const half = await page.evaluate(async (t) => (await import('../src/removal.js')).footprint(t) / 2, type);
  await button(page, '[data-look="0"]', touch);
  await press(page, await pointOf(page, { b: b + half, c: c + half }), touch);
  assert(await page.inputValue('#weapon') === String(weapon), 'a press on the weapon does not choose it');
  await button(page, '[data-look="1"]', touch);
  const palace = await page.evaluate((t) => {
    const cell = window.ballerburgPlay.game().match.sim.castles[1].cells.find((x) => x && x.type === t);
    return { side: 1, b: cell.b + 2, c: cell.c + 2 };
  }, PALACE);
  await press(page, await pointOf(page, palace), touch);
  // The picture draws no flight path (the original has none), so the shot's end is asked of the match itself.
  const miss = await page.evaluate(async (slot) => {
    const { preview } = await import('../src/play.js');
    const track = preview(window.ballerburgPlay.game(), 0, slot)?.track, p = window.ballerburgPlay.game().match.sim.castles[1].cells.find((x) => x?.type === 29);
    return track ? Math.hypot(track.at(-1)[0] - p.x - 512, track.at(-1)[2] - p.z - 512) / 1024 : null;
  }, weapon);
  assert(miss !== null && miss < 4, `the aim ends ${miss} cells from the palace`);
  await page.selectOption('#buy', String(WALL)); // the panel must not swallow the next press
  await button(page, '#fire', touch);
  let balls = 0;
  for (let i = 0; i < 700 && balls === 0; i++) {
    await run(page, 1);
    balls = (await state(page)).counts.balls;
  }
  const s = await state(page);
  assert(s.fired[0] >= 1 && balls > 0, `fired ${s.fired[0]}, balls ${balls}`);
  return miss;
}

/** The last picture holds exactly the buildings and weapons of the match. */
async function checkShown(page) {
  // Drawn in the same step: the page's own clock keeps the match running between two calls.
  const { shown, wanted } = await page.evaluate(() => ({
    shown: (window.ballerburgPlay.stage().draw(1), [...window.ballerburgPlay.stage().counts().shown].sort()),
    wanted: window.ballerburgPlay.game().match.sim.castles.flatMap((castle, side) => [
      // types 0x1f to 0x21 are the platforms that weapons bring along
      ...castle.cells.filter((x) => x && !(x.type >= 0x1f && x.type <= 0x21)).map((x) => `c${side} ${x.type} ${x.b} ${x.c}`),
      ...castle.weapons.filter((x) => x).map((x) => `w${side} ${x.type} ${x.b} ${x.c}`),
    ]).sort(),
  }));
  assert(shown.length > 0 && shown.join() === wanted.join(), `the picture shows ${shown.length} pieces, the match has ${wanted.length}`);
}

/** Every weapon fires at the enemy palace until the round is over. Draws some frames on the way. */
async function toTheEnd(page) {
  let frames = 0, last = null, changed = 0;
  const most = { impacts: 0, smoke: 0, craters: 0, ruins: 0, burnt: 0, shaking: 0 };
  for (let i = 0; i < 400 && !(await state(page)).over; i++) {
    await page.evaluate(() => {
      const play = window.ballerburgPlay;
      for (let k = 0; k < 20 && !play.state().over; k++) {
        for (const w of play.weapons()) {
          if (w.refusal !== undefined) continue;
          play.aimAtCpu(w.slot);
          play.fire(w.slot);
        }
        play.run(16);
      }
    });
    const frame = await page.evaluate(look);
    assert(frame.error === 0, `WebGL error ${frame.error}`);
    await checkShown(page);
    const { counts } = await state(page);
    assert(counts.missing.length === 0, `not found: ${counts.missing.join(', ')}`);
    for (const key of Object.keys(most)) most[key] = Math.max(most[key], counts[key]);
    if (last && differ(last, frame.fields) > 0.05) changed++;
    last = frame.fields;
    frames++;
  }
  return { ...(await state(page)), frames, changed, most };
}

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const picture = async (page, name) => {
    if (!pictures) return;
    await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    await page.screenshot({ path: path.join(pictures, `${name}.png`) });
  };
  const play = async (name, options, touch) => {
    const page = await open(browser, options, errors);
    assert(!(await page.isVisible('#magic')), 'the magic menu shows');
    const first = await page.evaluate(look);
    assert(first.error === 0, `WebGL error ${first.error}`);
    await picture(page, `${name}-start`);
    const barn = await buyAt(page, BARN, touch);
    await picture(page, `${name}-barn`);
    await repairAndTear(page, barn, touch);
    await buyAt(page, CATAPULT, touch);
    const miss = await shoot(page, touch);
    await picture(page, `${name}-shot`);
    const end = await toTheEnd(page);
    await picture(page, `${name}-end`);
    assert(end.over, 'the match does not end');
    assert(end.changed > 0, 'the picture never changes');
    // Not every match hits a tree; match-day-check.cjs burns some on purpose.
    for (const [key, n] of Object.entries(end.most)) assert(n > 0 || key === 'burnt', `no ${key} in the picture`);
    assert(errors.length === 0, errors.join(' | '));
    await page.context().close();
    console.log(`${name}: placed, repaired, tore down, bought a Katapult; aim ${miss.toFixed(1)} cells from the palace; `
      + `${end.fired.join('/')} shots, ${end.tick} ticks, palace ${end.palaceHp.join('/')}, ${end.frames} frames, up to ${end.most.impacts} impacts, ${end.most.smoke} puffs of smoke, ${end.most.craters} craters, ${end.most.ruins} ruins, ${end.most.burnt} burnt trees, shake up to ${end.most.shaking}. ${end.result}`);
  };
  try {
    await play('mouse', { viewport: { width: 1000, height: 700 } }, false);
    await play('touch', { viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true }, true);
    console.log('no page or WebGL error');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1); });
