// Headless check of the player's zeppelin on the page (P8.3qd): real mouse or touch input buys one, loads it, sends it to the
// enemy palace, stops it there and drops the bomb; a ballista then aims at an enemy zeppelin by a click on it. Once on the 3D
// picture and once on the flat map, and the same orders by the buttons of the game's battle screen.
// Usage (after `npm run build`):
//   node scripts/zeppelin-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/zeppelin-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
  process.exit(2);
}
const ZEPPELIN = 0x34, FEUERBALLISTA = 0x2c, PALACE = 29;
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

async function open(browser, options, three, errors) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level00: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  if (three) await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  if (three) await page.waitForFunction(() => document.body.classList.contains('three'), null, { timeout: 60000 });
  await page.waitForFunction(() => !document.getElementById('start').disabled);
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');
  await page.evaluate(() => {
    // The enemy neither buys nor fires: this is about the player's zeppelin.
    const [me, cpu] = window.ballerburgPlay.game().match.sim.castles;
    me.research |= 1; // the menu shows the zeppelin after its research
    cpu.rules = { ...cpu.rules, buildings: 0, weapons: 0 };
    cpu.weapons.fill(undefined);
    cpu.weaponOrder.length = 0;
  });
  return page;
}

/** The zeppelin, the enemy palace, and how far they are apart in cells. */
const state = (page) => page.evaluate((palace) => {
  const { castles } = window.ballerburgPlay.game().match.sim;
  const slot = castles[0].weapons.findIndex((w) => w?.flight), f = castles[0].weapons[slot]?.flight;
  const cell = castles[1].cells.find((c) => c?.type === palace);
  const goal = [cell.x + cell.size / 2, cell.z + cell.size / 2];
  return { slot, ...(f && { pos: f.pos, loaded: f.loaded, moving: f.moving, heading: f.heading, want: f.wantHeading,
    far: Math.hypot(f.pos[0] - goal[0], f.pos[2] - goal[1]) / 1024 }), goal, hp: cell.durability, gold: castles[0].wealth.gold };
}, PALACE);
const run = (page, ticks) => page.evaluate((n) => window.ballerburgPlay.run(n), ticks);

/** CSS point of a world point: on the flat map, or in the 3D picture after the camera looks there. */
const pointOf = (page, [x, z], three, height) => page.evaluate(({ x, z, three, height }) => {
  const canvas = document.getElementById(three ? 'battle' : 'view'), box = canvas.getBoundingClientRect();
  if (!three) return { x: box.left + (x / 1024 + 64) / 128 * box.width, y: box.top + (z / 1024 + 64) / 128 * box.height };
  const stage = window.ballerburgPlay.stage(), { sim } = window.ballerburgPlay.game().match;
  stage.lookAtCastle(1); // from the side of the own castle, a little steeper than the page to see over the walls
  stage.camera.lookAt(x / 51.2, z / 51.2, 260);
  stage.camera.pitch = 0.6;
  const y = height ?? sim.castles[1].ground / 51.2;
  const m = stage.camera.matrix(canvas.clientWidth / canvas.clientHeight);
  const at = (r) => m[r] * x / 51.2 + m[4 + r] * y + m[8 + r] * z / 51.2 + m[12 + r];
  return { x: box.left + (at(0) / at(3) + 1) / 2 * canvas.clientWidth, y: box.top + (1 - at(1) / at(3)) / 2 * canvas.clientHeight };
}, { x, z, three, height });

async function play(browser, name, options, three, touch, errors) {
  const page = await open(browser, options, three, errors);
  const button = (id) => (touch ? page.tap(id) : page.click(id));
  const press = (at) => (touch ? page.touchscreen.tap(at.x, at.y) : page.mouse.click(at.x, at.y));
  const picture = async (part) => {
    if (three) await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    if (pictures) await page.screenshot({ path: path.join(pictures, `zeppelin-${name}-${part}.png`) });
  };
  await run(page, 1);
  if (await page.evaluate(() => document.body.classList.contains('hud'))) await page.click('#hudBtn'); // the plain panel
  await page.selectOption('#buy', String(ZEPPELIN));
  assert(!(await page.isVisible('#placeBtn')), 'a zeppelin needs no place');
  await button('#buyBtn');
  await run(page, 3);
  const born = await state(page);
  assert(born.slot >= 0, `no zeppelin: ${await page.textContent('#news')}`);
  await page.selectOption('#weapon', String(born.slot));
  await run(page, 1);
  assert(await page.textContent('#fireText') === 'Load bomb' && !(await page.isVisible('#flyBtn')), 'the button does not offer a bomb');
  await button('#fire');
  await run(page, 3);
  let now = await state(page);
  assert(now.loaded && now.gold < born.gold && await page.textContent('#fireText') === 'Drop bomb', 'no bomb on board');
  assert(await page.textContent('#flyBtn') === 'Fly', 'no button to fly');

  // The keys or buttons turn it.
  if (touch) await page.tap('[data-step="right"]');
  else await page.keyboard.press('ArrowRight');
  await run(page, 10);
  assert((await state(page)).heading === ((now.heading - 64) & 0xfff), 'it does not turn');

  // The course: a click on the enemy palace, again on the way because the first turn takes it off the line.
  for (let i = 0; i < 80; i++) {
    now = await state(page);
    if (now.far < 0.35) break;
    if (i % 4 === 0 || now.far < 3) await press(await pointOf(page, now.goal, three));
    await run(page, now.far > 12 ? 40 : now.far > 3 ? 16 : 6);
    if (i === 3) await picture('flying');
  }
  assert(now.far < 0.6, `it stays ${now.far} cells from the palace: ${await page.textContent('#news')}`);
  await button('#flyBtn');
  await run(page, 3);
  now = await state(page);
  assert(!now.moving && await page.textContent('#flyBtn') === 'Fly', 'it does not stop');
  if (three) await pointOf(page, now.goal, three);
  await picture('over-the-palace');
  await button('#fire');
  await run(page, 6);
  await picture('bomb');
  await run(page, 60);
  const after = await state(page);
  assert(after.hp < now.hp, `the palace still has ${after.hp}`);
  await run(page, 140); // half a turn takes 128 ticks
  const back = await state(page);
  assert(!back.loaded && back.moving && back.far > now.far, 'it does not fly home');
  assert(/on its way home/.test(await page.textContent('#hud')), await page.textContent('#hud'));

  if (three) {
    // The picture holds the zeppelin, and a ballista takes an enemy one as its target.
    const shown = await page.evaluate(() => window.ballerburgPlay.stage().counts().shown);
    await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    assert(shown.some((s) => s.startsWith(`w0 ${ZEPPELIN} `)), 'the picture has no zeppelin');
    await page.evaluate(({ slot, type }) => {
      const [me, cpu] = window.ballerburgPlay.game().match.sim.castles;
      const { flight } = me.weapons[slot];
      cpu.weapons[2] = { ...me.weapons[slot], flight: { ...flight, moving: false, prev: flight.pos, goal: [flight.pos[0], flight.pos[2]] } };
      me.weapons[slot] = undefined;
      me.weaponOrder.splice(me.weaponOrder.indexOf(slot), 1);
      me.weapons.find((w) => w).type = type;
    }, { slot: born.slot, type: FEUERBALLISTA });
    await page.evaluate(() => { document.getElementById('weapon').selectedIndex = 0; window.ballerburgPlay.stage().draw(1); });
    const enemy = await page.evaluate(() => window.ballerburgPlay.game().match.sim.castles[1].weapons[2].flight.pos);
    await press(await pointOf(page, [enemy[0], enemy[2]], true, enemy[1] / 51.2 - 4));
    await picture('ballista');
    assert(/power 127/.test(await page.textContent('#readout')), `no aim at the zeppelin: ${await page.textContent('#readout')}`);
  }
  assert(errors.length === 0, errors.join(' | '));
  await page.context().close();
  console.log(`${name}: bought, loaded, flown ${born.far.toFixed(0)} cells, dropped ${now.far.toFixed(2)} cells from the middle; palace ${now.hp} -> ${after.hp}`);
}

/** Buys, loads and steers a zeppelin with the battle screen (P8.4fh). */
async function battleScreen(browser) {
  const errors = [];
  const page = await open(browser, { viewport: { width: 1280, height: 900 } }, true, errors);
  const hud = (id) => `[data-hud="${id}"]`;
  const panel = async (id) => {
    const edge = await page.locator(hud('castleView')).boundingBox();
    await page.mouse.move(edge.x + 5, edge.y + edge.height / 2);
    await page.waitForTimeout(500);
    await page.click(hud(id));
  };
  const entry = '.gamehud .left button:not([hidden]):has-text("Zeppelin")';
  await page.evaluate(async () => {
    document.getElementById('stage').scrollIntoView();
    // The game's list sells it only to a castle with a Waffenschmiede and a Munitionsfabrik (P8.4fq).
    const { COUNTER_GROUP } = await import('../src/removal.js');
    for (const type of [0x15, 0x16]) window.ballerburgPlay.game().match.sim.castles[0].finished[COUNTER_GROUP[type]] += 1;
  });
  await run(page, 1);
  await panel('weapons');
  await page.mouse.move(400, 300);
  await page.click(entry);
  await run(page, 3);
  assert((await state(page)).slot >= 0, `no zeppelin from the battle screen: ${await page.textContent('#news')}`);
  await panel('castleView');
  await page.locator(entry).focus(); // slides the list in
  await page.waitForTimeout(500);
  await page.click(entry);
  // The original's switch right of the fire button (phrase 242, "Bombe laden") loads the bomb; the fire button drops it.
  assert((await page.locator(hud('reset')).getAttribute('aria-label')) === 'Bombe laden', 'the bar shows no load switch');
  await page.click(hud('reset'));
  await run(page, 3);
  const before = await state(page);
  assert(before.loaded, 'the load switch loads no bomb');
  assert((await page.locator(hud('reset')).isDisabled()) === true, 'the switch is off while the bomb is on board');
  await page.click(hud('left'));
  await run(page, 3);
  assert((await state(page)).want === ((before.want + 64) & 0xfff), 'the left arrow does not turn it');
  await page.click(hud('up'));
  await run(page, 3);
  assert((await state(page)).moving, 'the up arrow does not start it');
  await page.click(hud('down'));
  await run(page, 3);
  assert(!(await state(page)).moving, 'the down arrow does not stop it');
  await page.click(hud('enemyMap'), { position: { x: 80, y: 60 } });
  await run(page, 40);
  const flying = await state(page);
  assert(flying.moving && flying.far < before.far, 'a press on the enemy map sets no course');
  if (pictures) {
    await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    await page.screenshot({ path: path.join(pictures, 'zeppelin-battle-screen.png') });
  }
  assert(errors.length === 0, errors.join(' | '));
  await page.context().close();
  console.log('battle screen: bought, loaded, turned, started, stopped and sent to the enemy castle');
}

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const small = { viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true };
  try {
    for (const [name, options, three, touch] of [
      ['mouse 3D', { viewport: { width: 1000, height: 700 } }, true, false], ['touch 3D', small, true, true],
      ['mouse map', { viewport: { width: 1000, height: 1400 } }, false, false], ['touch map', small, false, true],
    ]) await play(browser, name.replace(' ', '-'), options, three, touch, []);
    await battleScreen(browser);
    console.log('no page or WebGL error');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1); });
