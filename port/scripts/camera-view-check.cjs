// Headless check of the camera views on the match page (P8.4i): real mouse and touch input goes through the castle, weapon,
// impact, placing, magic tower and zeppelin views of the game and the port's free view over the map.
// Usage (after `npm run build`):
//   node scripts/camera-view-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/camera-view-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
  process.exit(2);
}
const ZEPPELIN = 0x34, MAGIC_TOWER = 27, BARN = 18, RAIN = 0x70;
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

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
  await page.waitForFunction(() => document.body.classList.contains('three'), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.getElementById('start').disabled);
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');
  await page.evaluate(() => {
    // The enemy neither buys nor fires: this is about the player's views.
    const [me, cpu] = window.ballerburgPlay.game().match.sim.castles;
    me.research |= 1; // the menu shows the zeppelin after its research
    me.wealth.gold = 20000;
    cpu.rules = { ...cpu.rules, buildings: 0, weapons: 0 };
    cpu.weapons.fill(undefined);
    cpu.weaponOrder.length = 0;
  });
  return page;
}

/** The view on the stage after a fresh picture: its name, and the camera's place and angles. */
const look = (page) => page.evaluate(() => {
  const stage = window.ballerburgPlay.stage();
  stage.draw(1);
  const { at, pitch, yaw } = stage.camera.current();
  return { name: stage.views.name, at: [...at], pitch, yaw };
});
const run = (page, ticks) => page.evaluate((n) => window.ballerburgPlay.run(n), ticks);
const way = (a, b) => Math.hypot(...a.at.map((v, k) => v - b.at[k]));
const same = (a, b) => a.name === b.name && way(a, b) < 1e-3 && Math.abs(a.pitch - b.pitch) < 1e-6;

/** Presses the pointer on the picture and moves it. `button`: left or right. */
async function drag(page, [dx, dy], button = 'left') {
  const { width, height } = page.viewportSize(), x = width / 2, y = height * 0.45;
  await page.mouse.move(x, y);
  await page.mouse.down({ button });
  await page.mouse.move(x + dx, y + dy, { steps: 6 });
  const held = await look(page);
  await page.mouse.up({ button });
  return held;
}

async function expectView(page, name, step) {
  const now = await look(page);
  assert(now.name === name, `${step}: the view is ${now.name}, not ${name}`);
  return now;
}

async function snap(page, name) {
  if (!pictures) return;
  await look(page);
  await page.screenshot({ path: path.join(pictures, `camera-${name}.png`) });
}

/** The free look over the map, and the way back by a button. */
async function plainButtons(page, press) {
  await press('#mapLook');
  await expectView(page, 'free', 'Map');
  await snap(page, 'map');
  await press('#weaponLook');
  await expectView(page, 'weapon', 'Weapon');
  await press('[data-look="1"]');
  await expectView(page, 'castle', 'Enemy');
  await snap(page, 'enemy');
  await press('[data-look="0"]');
  return expectView(page, 'castle', 'My castle');
}

async function mouse(browser, errors) {
  const page = await open(browser, { viewport: { width: 1280, height: 900 } }, errors);
  const hud = (id) => `[data-hud="${id}"]`;
  await page.waitForSelector('#gameHud', { state: 'visible' });
  await page.evaluate(() => document.getElementById('stage').scrollIntoView());
  const panel = async (id) => {
    const edge = await page.locator(hud('castleView')).boundingBox();
    await page.mouse.move(edge.x + 5, edge.y + edge.height / 2);
    await page.waitForTimeout(400);
    await page.click(hud(id));
  };
  await run(page, 1);
  const start = await expectView(page, 'castle', 'start');
  await snap(page, 'castle');

  // Both buttons turn the castle view, and its place stays when other views come between.
  await drag(page, [120, 30], 'right');
  await drag(page, [60, -40]);
  const turned = await expectView(page, 'castle', 'drag');
  assert(Math.abs(turned.yaw - start.yaw) > 0.5, 'a drag does not turn the castle view');
  await page.mouse.wheel(0, 400);
  const farther = await look(page);
  assert(way(farther, turned) > 5, 'the wheel does not zoom');

  await panel('weaponView');
  const weapon = await expectView(page, 'weapon', 'weapon view');
  await snap(page, 'weapon');
  const around = await drag(page, [80, 0], 'right');
  assert(Math.abs(around.yaw - weapon.yaw) > 0.1 && same(await look(page), weapon), 'the look around does not go back');
  await page.click(hud('left'));
  assert(Math.abs((await look(page)).yaw - weapon.yaw) > 1e-4, 'the view does not follow the aim');

  // The impact view lasts as long as the button is held.
  assert(await page.isDisabled(hud('hitView')), 'an impact view before any shot');
  for (let i = 0; i < 100 && (await page.isDisabled(hud('fire'))); i++) await run(page, 15);
  await page.click(hud('fire'));
  await run(page, 200);
  const before = await expectView(page, 'weapon', 'after the shot');
  const at = await page.locator(hud('hitView')).boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  const hit = await expectView(page, 'impact', 'Trefferansicht');
  assert(Math.abs(hit.pitch - 0.35) < 1e-6, `pitch ${hit.pitch} at the impact`);
  await snap(page, 'impact');
  await page.mouse.up();
  assert(same(await look(page), before), 'the impact view stays');

  await panel('castleView');
  assert(same(await look(page), farther), 'the castle view has moved');

  // Placing looks straight down, and the view before it comes back.
  await page.evaluate((type) => window.ballerburgPlay.stage().controls.startPlacing(type), BARN);
  const down = await expectView(page, 'placing', 'placing');
  assert(Math.abs(down.pitch - Math.PI / 2) < 1e-6, 'placing does not look down');
  await snap(page, 'placing');
  await page.keyboard.press('Escape');
  assert(same(await look(page), farther), 'placing does not go back');

  // A spell for a rival opens the look from the magic tower.
  await page.evaluate(async ({ tower, spell }) => {
    const { buy } = await import('../src/play.js');
    const game = window.ballerburgPlay.game(), me = game.match.sim.castles[0];
    if (!me.cells.some((c) => c?.type === tower)) {
      const bought = buy(game, tower);
      if (!bought.ok) throw new Error(bought.reason);
    }
    game.match.sim.magic.players[0].magician.known |= 1 << (spell - 0x6e);
  }, { tower: MAGIC_TOWER, spell: RAIN });
  await run(page, 1500);
  const directed = await page.evaluate(async () => {
    const { SPELLS } = await import('../src/spells.js');
    const { magician } = window.ballerburgPlay.game().match.sim.magic.players[0];
    magician.known |= 1 << (SPELLS.find((s) => s.target === 'directed').id - 0x6e);
    return window.ballerburgPlay.game().match.sim.castles[0].cells.some((c) => c?.type === 27);
  });
  assert(directed, 'no magic tower');
  // On the battle screen the look goes out when a spell for a rival is chosen on the magic page.
  await panel('magic');
  await page.waitForTimeout(400);
  // The page lists the spells the castle knows by the game's own words; the directed one added above is Blitz.
  await page.locator(hud('entry0')).waitFor();
  const entry = page.locator('[data-hud^="entry"]', { hasText: /Blitz/ });
  assert(await entry.count() === 1, 'no lightning spell on the magic page');
  await entry.click();
  await expectView(page, 'tower', 'spell chosen');
  await snap(page, 'tower');
  await page.click(hud('back'));
  await expectView(page, 'castle', 'spell dropped');
  await page.click(hud('back'));

  // Behind the zeppelin, near and wide.
  await page.evaluate(async (type) => {
    const { buy } = await import('../src/play.js');
    buy(window.ballerburgPlay.game(), type);
  }, ZEPPELIN);
  await run(page, 3);
  const slot = await page.evaluate(() => window.ballerburgPlay.game().match.sim.castles[0].weapons.findIndex((w) => w?.flight));
  assert(slot >= 0, 'no zeppelin');
  await page.selectOption('#weapon', String(slot), { force: true });
  await panel('weaponView');
  const close = await expectView(page, 'weapon', 'zeppelin');
  await snap(page, 'zeppelin');
  await page.click(hud('hitView'));
  const wide = await look(page);
  assert(Math.abs(close.pitch - 0.4) < 1e-6 && Math.abs(wide.pitch - 0.63) < 1e-6, `pitch ${close.pitch} and ${wide.pitch} behind the zeppelin`);
  await snap(page, 'zeppelin-wide');

  // Shift and a drag go over the map; the plain panel has buttons for every view.
  await page.keyboard.down('Shift');
  await drag(page, [100, 50]);
  await page.keyboard.up('Shift');
  await expectView(page, 'free', 'shift and drag');
  await page.evaluate(() => document.getElementById('hudBtn').click());
  const home = await plainButtons(page, (id) => page.click(id));
  assert(same(home, farther), 'the castle view has moved after the free view');

  // The way from one view to the next takes a second.
  const glide = await page.evaluate(async () => {
    const stage = window.ballerburgPlay.stage(), heights = [];
    stage.still = false;
    stage.draw(1);
    stage.controls.startPlacing(18);
    for (let i = 0; i < 16; i++) {
      stage.draw(1);
      heights.push(-stage.camera.current().at[1]);
      await new Promise((done) => setTimeout(done, 90));
    }
    stage.controls.stopPlacing();
    return heights;
  });
  const steps = new Set(glide.map((h) => h.toFixed(1))).size;
  assert(steps >= 4 && glide.every((h, i) => i === 0 || h >= glide[i - 1] - 0.01), `glide ${glide.map(Math.round)}`);
  await page.context().close();
  return `mouse: castle, weapon, impact, placing, tower, zeppelin, free view; glide in ${steps} steps`;
}

async function touch(browser, errors) {
  const page = await open(browser, { viewport: { width: 412, height: 860 }, hasTouch: true, isMobile: true }, errors);
  const cdp = await page.context().newCDPSession(page);
  await run(page, 1);
  const { x: left, y: top, width, height } = await page.locator('#battle').boundingBox();
  const [x, y] = [left + width / 2, top + height / 2];
  /** Moves fingers from places to places, given from the middle of the picture. */
  const fingers = async (from, to) => {
    const points = (part) => from.map(([fx, fy], id) => ({ id, x: x + fx + (to[id][0] - fx) * part, y: y + fy + (to[id][1] - fy) * part }));
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points(0) });
    for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: points(i / 8) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(50);
  };
  const start = await expectView(page, 'castle', 'start');
  await snap(page, 'touch-castle');
  await fingers([[0, 0]], [[90, 0]]);
  const turned = await expectView(page, 'castle', 'one finger');
  assert(Math.abs(turned.yaw - start.yaw) > 0.1, 'one finger does not turn');
  await fingers([[-30, 0], [30, 0]], [[-120, 0], [120, 0]]);
  const nearer = await expectView(page, 'castle', 'two fingers apart');
  assert(way(nearer, turned) > 10, 'two fingers do not zoom');
  await fingers([[-30, 0], [30, 0]], [[60, 80], [120, 80]]);
  const moved = await expectView(page, 'free', 'two fingers together');
  assert(way(moved, nearer) > 5, 'two fingers do not move the view');
  await plainButtons(page, (id) => page.tap(id));
  await page.context().close();
  return 'touch: turn, zoom, move over the map, buttons';
}

server.listen(0, '127.0.0.1', async () => {
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  let failed = false;
  for (const part of [mouse, touch]) {
    try {
      console.log(await part(browser, errors));
    } catch (err) {
      failed = true;
      console.error(`FAIL ${part.name}: ${err.message}`);
    }
  }
  if (errors.length > 0) console.error('page errors:', errors.slice(0, 5));
  else console.log('no page or WebGL error');
  await browser.close();
  server.close();
  process.exitCode = failed || errors.length > 0 ? 1 : 0;
});
