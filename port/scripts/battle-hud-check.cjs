// Headless check of the game's battle screen on the match page (P8.4fh): presses its buttons with the mouse on one level
// and checks what each one does to the match.
// Usage (after `npm run build`):
//   node scripts/battle-hud-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/battle-hud-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const assert = (ok, message) => { if (!ok) throw new Error(message); };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

async function main() {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level00: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction(() => /in 3D\. Start|No 3D/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');
  await page.waitForSelector('#gameHud', { state: 'visible' });
  await page.evaluate(() => document.getElementById('stage').scrollIntoView());

  const hud = (id) => `[data-hud="${id}"]`;
  const me = () => page.evaluate(() => {
    const { sim } = window.ballerburgPlay.game().match;
    const c = sim.castles[0];
    return { tax: c.tax, gold: c.wealth.gold, cells: c.cells.filter(Boolean).length, weapons: c.weapons.filter(Boolean).length };
  });
  const run = (n) => page.evaluate((ticks) => window.ballerburgPlay.run(ticks), n);
  const snap = async (name) => {
    if (!pictures) return;
    await page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    await page.screenshot({ path: path.join(pictures, `${name}.png`) });
  };
  const panel = async (id) => {
    const edge = await page.locator(hud('castleView')).boundingBox();
    await page.mouse.move(edge.x + 5, edge.y + edge.height / 2);
    await page.waitForTimeout(500);
    await page.click(hud(id));
  };
  await run(1);
  await snap('castle');

  // The automatic repair window (P8.3t): the panel button, one priority, the gold reserve, the way back.
  async function repairWindow() {
    const state = () => page.evaluate(async () => {
      const { count } = await import('../src/sim/state.js');
      const c = window.ballerburgPlay.game().match.sim.castles[0];
      return { masons: count(c, 20), priority: c.autoRepair.priority, keep: c.autoRepair.keep };
    });
    if ((await state()).masons === 0) {
      assert(await page.isDisabled(hud('autorepair')), 'auto repair without a Steinmetz');
      await page.evaluate(async () => {
        const { buy } = await import('../src/play.js');
        const game = window.ballerburgPlay.game();
        game.match.sim.castles[0].wealth.gold += 5000;
        const result = buy(game, 20);
        if (!result.ok) throw new Error(`no Steinmetz: ${result.reason}`);
      });
      for (let i = 0; i < 200 && (await state()).masons === 0; i++) await run(20);
    }
    await run(1);
    await panel('autorepair');
    assert(await page.isVisible(hud('repairWindow')), 'no repair window');
    assert(await page.isVisible(hud('back')) && await page.isHidden(hud('repair')), 'bar of the repair window');
    await page.mouse.move(400, 300);
    await snap('autorepair');
    const before = await state();
    await page.click(hud('repairUp4'));
    await page.click(hud('reserveDown'));
    await run(2);
    const after = await state();
    assert(after.keep === before.keep - 1, `gold reserve ${before.keep} then ${after.keep}`);
    assert((after.priority[2] & 3) === 2, `weapons priority ${after.priority}`);
    await page.click(hud('back'));
    assert(await page.isHidden(hud('repairWindow')), 'back does not close the repair window');
    // The same in the plain panel.
    await panel('options');
    await page.click(hud('panel'));
    await page.click('#autoRepairBtn');
    await page.click('[data-repair="row1+"]');
    await page.click('[data-repair="gold+"]');
    await run(2);
    const plain = await state();
    assert((plain.priority[0] & 3) === 2 && plain.keep === before.keep, `plain form ${JSON.stringify(plain)}`);
    await snap('autorepair-plain');
    await page.click('#autoRepairBtn');
    assert(await page.isHidden('#autoRepair'), 'the form does not close');
    await page.click('#hudBtn');
  }

  // Tax arrows.
  const { tax } = await me();
  await page.click(hud('taxUp'));
  await run(2);
  assert((await me()).tax === tax + 5, `tax ${(await me()).tax} after one step up from ${tax}`);

  // The right panel has the game's ten words; auto repair needs a finished Steinmetz.
  const words = await page.$$eval('.gamehud .right button', (all) => all.map((b) => b.textContent));
  assert(words.length === 10 && words.every(Boolean), `panel words ${words}`);
  await repairWindow();

  // Weapon view: the counters follow the arrows, fire shoots.
  await panel('weaponView');
  assert(await page.isVisible(hud('fire')), 'no fire button');
  const counters = () => page.evaluate(async () => {
    const { counters: read } = await import('../src/ui/hudModel.js');
    const play = window.ballerburgPlay, sim = play.game().match.sim, c = sim.castles[0];
    const slot = Number(document.getElementById('weapon').value);
    return { ...read(play.aim(), c.weapons[slot].type, c.start.type), aim: play.aim() };
  });
  const before = await counters();
  for (let i = 0; i < 2; i++) await page.click(hud('left'));
  const turned = await counters();
  assert(turned.aim.heading !== before.aim.heading, 'left arrow did not turn');
  await page.click(hud('down'));
  assert((await counters()).value === turned.value - 1, `down arrow: ${turned.value} then ${(await counters()).value}`);
  await snap('weapon');
  // A press on the other castle's map aims there.
  const aimed = await counters();
  await page.click(hud('enemyMap'), { position: { x: 60, y: 60 } });
  assert(JSON.stringify((await counters()).aim) !== JSON.stringify(aimed.aim), 'enemy map did not aim');
  const shots = (await page.evaluate(() => window.ballerburgPlay.state())).fired[0];
  for (let i = 0; i < 1500 && (await page.isDisabled(hud('fire'))); i += 15) await run(15);
  await page.click(hud('fire'));
  await run(300);
  assert((await page.evaluate(() => window.ballerburgPlay.state())).fired[0] > shots, 'fire did not shoot');
  assert(await page.isEnabled(hud('hitView')), 'no hit view after a shot');
  await page.click(hud('hitView'));
  await snap('hit');
  await page.click(hud('reset'));

  // Build list on the left edge: buy a building and put it down with the mouse.
  await panel('buildings');
  await page.mouse.move(400, 300);
  const rows = await page.$$eval('.gamehud .left button:not([hidden])', (all) => all.map((b) => b.textContent));
  assert(rows.length > 3 && rows.some((r) => r.startsWith('Bauernhaus')), `build list ${rows}`);
  await page.click('.gamehud .left button:has-text("Bauernhaus")');
  assert(await page.isVisible(hud('turn')), 'no turn button while placing');
  await snap('build');
  await page.click(hud('back'));
  assert(await page.isHidden(hud('turn')), 'back does not end placing');

  // A building on the own map can be repaired or torn down, after asking once more.
  await panel('castleView');
  const spot = await page.evaluate(async () => {
    const { MAPS } = await import('../src/ui/hudLayout.js');
    const castle = window.ballerburgPlay.game().match.sim.castles[0];
    const cell = castle.cells.find((c) => c && c.type === 18) ?? castle.cells.find(Boolean);
    return { x: 3 + cell.b * MAPS.cell, y: 3 + (cell.c + MAPS.down) * MAPS.cell };
  });
  const cells = (await me()).cells;
  const box = await page.locator(hud('ownMap')).boundingBox();
  const scale = box.width / 161;
  await page.mouse.click(box.x + spot.x * scale, box.y + spot.y * scale);
  if (await page.isHidden(hud('fire'))) {
    assert(await page.isEnabled(hud('tearDown')), 'nothing chosen on the own map');
    await page.click(hud('tearDown'));
    assert((await me()).cells === cells, 'torn down without asking');
    await page.click(hud('tearDown'));
    await run(20);
    assert((await me()).cells < cells, 'not torn down');
  }

  // The support window sends gold, or the order says why not.
  await panel('support');
  await page.click(hud('give1'));
  await run(2);
  await page.click(hud('close'));
  await panel('options');
  await snap('options');
  await page.click(hud('panel'));
  assert(await page.isVisible('#fire') && await page.isHidden('#gameHud'), 'no plain panel');
  assert(await page.isVisible('#giveBtn'), 'no give button in the plain panel');
  await page.click('#hudBtn');
  assert(await page.isVisible('#gameHud'), 'the game screen does not come back');
  // Too small a window keeps the plain panel.
  await page.setViewportSize({ width: 560, height: 700 });
  await page.waitForFunction(() => !document.body.classList.contains('hud'));
  assert(await page.isHidden('#gameHud'), 'game screen on a small window');

  assert(errors.length === 0, `page errors: ${errors.join('; ')}`);
  console.log('battle screen: tax, panel words, auto repair, weapon view, map aim, fire, build list, tear down, support, plain panel: ok');
  await browser.close();
  server.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
