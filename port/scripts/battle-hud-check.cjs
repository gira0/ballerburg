// Headless check of the game's battle screen on the match page (P8.4fh, P8.4fi): presses its buttons with the mouse on
// one level and checks what each one does to the match, and that texts, frames, message log, countdown, compass, maps and
// gauges are drawn with the fonts, pictures and colours of the game folder.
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

/** Images/Special/Gradients.raw of the converted archive. */
function gradients() {
  const { entries } = JSON.parse(fs.readFileSync(path.join(cpr, 'manifest.json'), 'utf8'));
  return fs.readFileSync(path.join(cpr, entries.find((e) => e.names?.some((n) => /Gradients\.raw$/i.test(n))).file));
}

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

  const plainView = '.gamehud .left button:has-text("Einfache Ansicht")';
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
  /** Colours of a drawn canvas with their share, the most frequent first. */
  const inks = (selector) => page.$eval(selector, (canvas) => {
    const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height);
    const seen = new Map();
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 200) continue;
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    return [...seen].sort((a, b) => b[1] - a[1]).map(([colour, n]) => ({ colour, n }));
  });
  const drawn = async (selector) => (await inks(selector)).reduce((n, ink) => n + ink.n, 0);
  await run(1);
  await snap('castle');

  // Every text is a picture in the game's fonts, with the widths of the font file and the words as fallback content.
  const texts = await page.$$eval('.gamehud canvas.line:not(.over)', (all) => all.filter((c) => c.textContent).map((c) => ({
    text: c.textContent, width: c.width, inked: c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v) => v > 0),
  })));
  assert(texts.length > 15 && texts.every((t) => t.inked && t.width > 5), `texts ${JSON.stringify(texts)}`);
  const plain = await page.$$eval('.gamehud *:not(canvas)', (all) => all.flatMap((el) =>
    [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim()).map((n) => n.data)));
  assert(plain.length === 0, `texts in the browser's font: ${plain}`);
  const own = await me();
  assert(texts.some((t) => t.text === `${own.gold} (${own.tax}%)`), `top bar: ${texts.slice(0, 3).map((t) => t.text)}`);

  // Compass: castles, wind and the four letters turn with the camera.
  assert((await page.textContent(hud('compass'))).split(' ').length === 4, 'four letters');
  const before = await page.$eval(hud('compass'), (c) => c.toDataURL());
  await page.evaluate(() => { window.ballerburgPlay.stage().camera.turn(0.6, 0); window.ballerburgPlay.run(1); });
  assert(before !== await page.$eval(hud('compass'), (c) => c.toDataURL()), 'the compass does not turn');
  await page.evaluate(() => { window.ballerburgPlay.stage().camera.turn(-0.6, 0); window.ballerburgPlay.run(1); });

  // Maps and gauges take their colours from the game's table.
  const tables = await page.evaluate(async ({ bytes }) => {
    const { colourTables } = await import('../src/ui/hudMaps.js');
    return colourTables(new Uint8Array(bytes));
  }, { bytes: [...gradients()] });
  const allowed = new Set([0, 0x404040, 0xf00000, ...tables.building, ...tables.weapon]);
  const strange = (await inks(hud('ownMap'))).filter((ink) => !allowed.has(ink.colour));
  assert(strange.length === 0, `own map colours ${JSON.stringify(strange)}`);
  assert((await inks(hud('ownMap'))).some((ink) => ink.colour === tables.building[255]), 'no sound building on the own map');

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
    await page.click(plainView);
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
  const start = await counters();
  for (let i = 0; i < 2; i++) await page.click(hud('left'));
  const turned = await counters();
  assert(turned.aim.heading !== start.aim.heading, 'left arrow did not turn');
  await page.click(hud('down'));
  assert((await counters()).value === turned.value - 1, `down arrow: ${turned.value} then ${(await counters()).value}`);
  await snap('weapon');
  assert(await drawn(hud('leftGauge')) > 1000 && await drawn(hud('rightGauge')) > 1000, 'gauges are empty');
  assert(/ Gold$/.test(await page.$eval(hud('leftGauge'), (c) => c.parentElement.textContent)), 'the price of a shot');

  // The second map shows the castle that the weapon points at, and no other.
  const point = (away) => page.evaluate(async (turn) => {
    const play = window.ballerburgPlay, [a, b] = play.game().match.sim.castles;
    const { castleGridToWorld } = await import('../src/castles.js');
    const [x0, z0] = castleGridToWorld(a.start, 16, 12), [x1, z1] = castleGridToWorld(b.start, 16, 12);
    play.setAim({ ...play.aim(), heading: (Math.round(Math.atan2(x1 - x0, z1 - z0) * 2048 / Math.PI) + turn + 8192) % 4096 });
    play.run(1);
  }, away);
  await point(2048);
  assert((await inks(hud('enemyMap'))).length === 1, 'a castle on the second map with the weapon turned away');
  await point(0);
  assert((await inks(hud('enemyMap'))).length > 2, 'no castle on the second map');
  await snap('aimed');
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
  // Zurücksetzen takes the aim of the last shot, not where the weapon points by then (P8.5ma).
  const shotAim = () => page.evaluate(async () => {
    const { lastShotAim } = await import('../src/play.js');
    return JSON.stringify(lastShotAim(window.ballerburgPlay.game(), Number(document.getElementById('weapon').value), 'button'));
  });
  const pointing = () => page.evaluate(() => JSON.stringify(window.ballerburgPlay.aim()));
  const shot = await shotAim();
  await page.evaluate(() => window.ballerburgPlay.setAim({ ...window.ballerburgPlay.aim(), power: window.ballerburgPlay.aim().power - 20 }));
  await page.click(hud('reset'));
  assert(JSON.parse(await pointing()).power === JSON.parse(shot).power, 'reset did not take the last shot');
  assert(JSON.parse(await pointing()).heading === JSON.parse(shot).heading, 'reset did not take the last shot');

  // The panel's rows follow the game's weapon list, newest first.
  const picked = await page.evaluate(() => document.getElementById('weapon').value);
  await page.click('.gamehud .left button:not([hidden])');
  const [first, order] = await page.evaluate(() => [Number(document.getElementById('weapon').value),
    window.ballerburgPlay.game().match.sim.castles[0].weaponOrder]);
  assert(first === order[0], 'the first row is not the newest weapon');
  await page.evaluate((value) => {
    const select = document.getElementById('weapon');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, picked);
  await run(1);

  // Shots of a weapon that reloads: the game's own words, and the log that opens from the info line.
  await page.evaluate(() => window.ballerburgPlay.fire(document.getElementById('weapon').value));
  const log = () => page.$$eval('.gamehud .bottom > canvas.line', (all) => all.map((c) => c.textContent).filter(Boolean));
  await page.click(hud('log'));
  assert(await page.isVisible(hud('messages')), 'the message log does not open');
  assert((await log()).some((line) => /nachgeladen/.test(line)), `message log: ${await log()}`);
  await page.waitForFunction(() => window.ballerburgPlay.sounds.played.some((p) => p.index === 0x39), null, { timeout: 5000 });
  assert(await drawn(hud('messages')) > 100000, 'the log has no paper');
  await snap('log');
  await page.click(hud('log'));
  assert(await page.isHidden(hud('messages')), 'the message log does not close');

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

  // Placing ends with the piece, unless Shift is held.
  for (const shiftKey of [true, false]) {
    await panel('buildings');
    await page.click('.gamehud .left button:has-text("Bauernhaus")');
    const bought = await page.evaluate(async (shiftKey) => {
      const { castleGridToWorld } = await import('../src/castles.js');
      const { controls } = window.ballerburgPlay.stage();
      const { start } = window.ballerburgPlay.game().match.sim.castles[0];
      window.ballerburgPlay.game().match.sim.castles[0].wealth.gold = 5000;
      for (let b = 0; b < 32; b++) {
        for (let c = 0; c < 24; c++) {
          controls.point(castleGridToWorld(start, b + 1, c + 1));
          if (controls.placing.at && controls.marks().at(-1).colour[1] === 1) {
            document.getElementById('confirmBtn').disabled = false;
            document.getElementById('confirmBtn').dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey }));
            return controls.placing !== undefined;
          }
        }
      }
      return 'no free place';
    }, shiftKey);
    assert(bought === shiftKey, `placing with Shift ${shiftKey}: ${bought}`);
    await run(1);
    assert(await page.isVisible(hud('turn')) === shiftKey, 'turn button after buying');
    if (shiftKey) await page.click(hud('back'));
  }

  // The countdown of a Superwaffe: badge and number.
  assert(await page.isHidden(hud('countdown')), 'a countdown without a Superwaffe');
  await page.evaluate(() => {
    const { sim } = window.ballerburgPlay.game().match;
    sim.actions.push({ state: 0, owner: 1, key: 9, index: 0xfe, type: 0x11, start: sim.clock - 1, end: sim.clock + 16 * 42 + 8, b: 0, c: 0, turn: 0, count: 0 });
    window.ballerburgPlay.redraw();
  });
  assert(await page.isVisible(hud('countdown')) && await page.textContent(hud('countdown')) === '42', 'no countdown');
  await snap('countdown');
  await page.evaluate(() => { window.ballerburgPlay.game().match.sim.actions.pop(); window.ballerburgPlay.redraw(); });

  // The support page: off without a Schatzkammer, else the other castles in their colours, with a window beside the entry.
  const entries = () => page.$$eval('.gamehud .left button:not([hidden])', (all) => all.map((b) => ({
    text: [...b.querySelectorAll('.line:not(.over)')].map((c) => c.textContent).join(''), on: b.getAttribute('aria-disabled') !== 'true',
  })));
  const treasury = (n, gold) => page.evaluate(([count, value]) => {
    const castle = window.ballerburgPlay.game().match.sim.castles[0];
    castle.finished[10] = count;
    castle.wealth.gold = value;
    window.ballerburgPlay.redraw();
  }, [n, gold]);
  await treasury(0, 5000);
  assert(await page.isDisabled(hud('support')), 'support without a Schatzkammer');
  await treasury(1, 500);
  await panel('support');
  let listed = await entries();
  assert(listed.length > 0 && listed.every((e) => /^an ./.test(e.text) && !e.on), `support page ${JSON.stringify(listed)}`);
  await treasury(1, 5000);
  listed = await entries();
  assert(listed.every((e) => e.on), 'support page stays off');
  await page.mouse.move(640, 300);
  assert(await page.isHidden(hud('buildWindow')), 'a window without the mouse');
  await page.hover(hud('entry0'));
  assert(await page.isVisible(hud('buildWindow')), 'the support window stays away');
  assert(/1000/.test(await page.textContent(hud('buildWindow'))), 'no price in the support window');
  await page.waitForFunction(() => {
    window.ballerburgPlay.stage().draw(1);
    const canvas = document.querySelector('[data-hud="buildModel"]');
    return canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v > 200);
  }, null, { timeout: 15000 });
  assert(await page.isVisible(`${hud('entry0')} canvas.fixed:has-text("an ")`), 'the name goes away under the mouse');
  await snap('support');
  await page.click(hud('entry0'));
  await run(2);
  const { gold } = await me();
  assert(gold > 3900 && gold < 4100, `gold ${gold} after sending 1000 of 5000`);
  assert((await entries()).every((e) => !/^an ./.test(e.text)), 'the support page stays open');
  assert(await page.isDisabled(hud('support')), 'a second Goldtransporter');

  // The options page and the sound options, which change the page's own settings.
  await panel('options');
  listed = await entries();
  assert(listed[0].text === 'Soundoptionen' && listed[1].text === 'Beenden', `options page ${JSON.stringify(listed)}`);
  await snap('options');
  await page.click(hud('entry0'));
  assert(await page.isVisible(hud('soundWindow')), 'no sound options');
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('ballerburg.options') ?? '{}'));
  const width = (name) => page.$eval(hud(`${name}Bar`), (el) => el.offsetWidth);
  const wide = await width('effects');
  await page.click(hud('effectsUp'));
  assert(await width('effects') > wide && (await stored()).effects === 5, 'the volume does not change');
  // Held down it goes on every 200 ms, to the end.
  const down = await page.locator(hud('musicDown')).boundingBox();
  await page.mouse.move(down.x + down.width / 2, down.y + down.height / 2);
  await page.mouse.down();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('ballerburg.options')).music === 0, null, { timeout: 5000 });
  await page.mouse.up();
  assert(await page.isDisabled(hud('musicDown')) && await width('music') === 0, 'music is not off');
  await page.click(hud('commentsDown'));
  assert((await stored()).comments === 4, 'the comments do not change');
  await snap('sound');
  await page.click(hud('back'));
  assert(await page.isHidden(hud('soundWindow')), 'back leaves the sound options open');
  await panel('options');
  await page.click(plainView);
  assert(await page.isVisible('#fire') && await page.isHidden('#gameHud'), 'no plain panel');
  assert(await page.isVisible('#giveBtn'), 'no give button in the plain panel');
  await page.click('#hudBtn');
  assert(await page.isVisible('#gameHud'), 'the game screen does not come back');
  // Too small a window keeps the plain panel.
  await page.setViewportSize({ width: 560, height: 700 });
  await page.waitForFunction(() => !document.body.classList.contains('hud'));
  assert(await page.isHidden('#gameHud'), 'game screen on a small window');

  assert(errors.length === 0, `page errors: ${errors.join('; ')}`);
  console.log('battle screen: texts, compass, colours, gauges, message log and sound, countdown, support page, options, sound options, tax, panel words, auto repair, weapon view, map aim, fire, build list, tear down, support, plain panel: ok');
  await browser.close();
  server.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
