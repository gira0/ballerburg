// Headless check of the build window on the match page's battle screen (P8.4fq): goes through buildings, weapons, magic and
// research, holds the mouse over every entry and compares name, price, number and description with the game folder's own
// texts and the match, looks for the turning model, and tries locked entries, buying, learning, casting and research.
// Usage (after `npm run build`):
//   node scripts/build-window-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/build-window-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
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

/** Names and descriptions of the game folder: 2 k and 2 k + 1. */
function tooltips() {
  const { entries } = JSON.parse(fs.readFileSync(path.join(cpr, 'manifest.json'), 'utf8'));
  const read = (name) => fs.readFileSync(path.join(cpr, entries.find((e) => e.names?.some((n) => n.toLowerCase() === name)).file));
  const text = read('data\\ml_tooltips.dat'), at = read('data\\ml_tooltipspointer.dat');
  const decoder = new TextDecoder('windows-1252');
  return Array.from({ length: at.length >> 2 }, (_, i) => {
    const from = at.readUInt32LE(4 * i);
    return decoder.decode(text.subarray(from, text.indexOf(0, from)));
  });
}

async function main() {
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.setDefaultTimeout(10000);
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

  const texts = tooltips();
  const hud = (id) => `[data-hud="${id}"]`;
  const run = (n) => page.evaluate((ticks) => window.ballerburgPlay.run(ticks), n);
  const frame = () => page.evaluate(() => window.ballerburgPlay.stage().draw(1));
  const snap = async (name) => {
    if (!pictures) return;
    await frame();
    await page.screenshot({ path: path.join(pictures, `${name}.png`) });
  };
  const open = async (id) => {
    const edge = await page.locator(hud('castleView')).boundingBox();
    await page.mouse.move(edge.x + 5, edge.y + edge.height / 2);
    await page.waitForTimeout(450);
    await page.click(hud(id));
    await page.mouse.move(400, 100);
    await page.waitForTimeout(450);
  };
  /** Changes the player's castle; the function runs in the page. */
  const change = (what, arg) => page.evaluate(([code, value]) => {
    const game = window.ballerburgPlay.game();
    // eslint-disable-next-line no-new-func
    new Function('sim', 'castle', 'value', code)(game.match.sim, game.match.sim.castles[0], value);
    window.ballerburgPlay.redraw();
  }, [what, arg]);
  const entries = (name) => page.evaluate(async (wanted) => {
    const { buyEntries } = await import('../src/ui/buildMenu.js');
    return buyEntries(window.ballerburgPlay.game().match.sim, 0, wanted);
  }, name);
  const windowNow = () => page.evaluate(() => {
    const root = document.querySelector('[data-hud="buildWindow"]');
    const lines = [...root.querySelectorAll('canvas.line')].map((c) => c.textContent);
    return { open: !root.hidden, lines, help: root.querySelector('[data-hud="buildHelp"]').textContent };
  });
  /** The model canvas after a new picture: its pixels, those that changed since the last one, and those cut off at the edge. */
  const model = async () => {
    await frame();
    return page.evaluate(() => {
      const canvas = document.querySelector('[data-hud="buildModel"]'), { width, height } = canvas;
      const now = canvas.getContext('2d').getImageData(0, 0, width, height).data;
      const last = window.lastModel ?? now;
      window.lastModel = now;
      let drawn = 0, moved = 0, edge = 0;
      for (let i = 0; i < now.length; i += 4) {
        const x = (i >> 2) % width, y = Math.floor((i >> 2) / width);
        if (now[i + 3] > 0) drawn++;
        if (now[i + 3] > 0 && (x === 0 || y === 0 || x === width - 1 || y === height - 1)) edge++;
        // The light of the hour changes a little too.
        if (Math.abs(now[i + 3] - last[i + 3]) > 60 || Math.abs(now[i] - last[i]) + Math.abs(now[i + 1] - last[i + 1]) + Math.abs(now[i + 2] - last[i + 2]) > 30) moved++;
      }
      return { drawn, moved, edge };
    });
  };

  // A castle that has every building the pages ask for.
  await change('castle.wealth.gold = 90000');
  await page.evaluate(async () => {
    const { buy } = await import('../src/play.js');
    const game = window.ballerburgPlay.game();
    for (const type of [0x14, 0x16, 0x15, 0x1a, 0x1b]) {
      const result = buy(game, type);
      if (!result.ok) throw new Error(`type ${type}: ${result.reason}`);
      for (let i = 0; i < 100 && !game.match.sim.castles[0].cells.some((c) => c?.type === type && c.flags === 0); i++) window.ballerburgPlay.run(20);
    }
    window.ballerburgPlay.run(200);
  });
  await change('castle.wealth.gold = 90000; sim.magic.players[0].magician.known = 0xf; sim.magic.players[0].magician.rest = 0xff;');

  // The entries of an edge panel slide one after the other, 400 ms in all.
  const slides = await page.$$eval('.gamehud .right > button', (all) => all.map((el) => {
    const { transitionDelay, transitionDuration } = getComputedStyle(el);
    return [1000 * parseFloat(transitionDelay), 1000 * parseFloat(transitionDuration)];
  }));
  assert(slides[0][0] === 0 && slides[1][0] === 16 && Math.max(...slides.map(([a, b]) => a + b)) === 400, `slide ${JSON.stringify(slides)}`);

  const seen = {};
  for (const name of ['buildings', 'weapons', 'magic', 'research']) {
    await open(name);
    const list = await entries(name);
    seen[name] = list.length;
    const shown = await page.$$eval('.gamehud .left > button:not([hidden])', (all) => all.map((b) => b.textContent));
    assert(JSON.stringify(shown) === JSON.stringify(list.map((e) => texts[2 * e.text])), `${name}: ${shown} instead of ${list.map((e) => e.name)}`);
    assert(!(await windowNow()).open, `${name}: a window without the mouse on an entry`);
    for (const [i, entry] of list.entries()) {
      await page.hover(hud(`entry${i}`));
      const now = await windowNow();
      const what = `${name}, ${entry.name}: ${JSON.stringify(now)}`;
      assert(now.open && now.lines[0] === texts[2 * entry.text], what);
      assert(now.lines[1] === (entry.cost === undefined ? '' : `Kosten: ${entry.cost} Gold`), what);
      assert(now.lines[2] === (entry.stock === undefined ? '' : `Vorhanden: ${entry.stock}`), what);
      assert(now.lines[3] === (entry.locked ? 'NICHT' : '') && now.lines[4] === (entry.locked ? 'VERFÜGBAR' : ''), what);
      assert(now.help === texts[2 * entry.text + 1].replace(/@n/g, ' ').replace(/@./g, ''), what);
      let first = await model();
      for (let n = 0; n < 20 && first.drawn < 500; n++) { // the book and the signs are loaded on demand
        await page.waitForTimeout(100);
        first = await model();
      }
      assert(first.edge === 0, `${name}, ${entry.name}: the model is cut off ${JSON.stringify(first)}`);
      assert(first.drawn > 500, `${name}, ${entry.name}: no model ${JSON.stringify(first)}`);
      await page.waitForTimeout(60);
      const second = await model();
      const still = entry.piece.kind === 'spell' && entry.piece.id === 0;
      assert(still ? second.moved === 0 : second.moved > 20, `${name}, ${entry.name}: ${still ? 'turns' : 'does not turn'} ${JSON.stringify(second)}`);
      if (pictures) await snap(`${name}-${String(i).padStart(2, '0')}`);
    }
    await page.mouse.move(600, 80);
    assert(!(await windowNow()).open, `${name}: the window stays`);
    await page.click(hud('back'));
  }

  // Poor: everything that costs gold is locked, still opens its window, and a press does nothing.
  await open('buildings');
  await change('value = castle.wealth.gold; castle.wealth.gold = 0; castle.wealth.account = 0;');
  await page.hover(hud('entry0'));
  assert((await windowNow()).lines[3] === 'NICHT', 'no red words over a locked entry');
  assert(await page.$eval(hud('entry0'), (el) => el.classList.contains('locked')), 'a locked entry looks like the others');
  await page.click(hud('entry0'), { force: true }); // Playwright waits for ever for an aria-disabled button
  assert(await page.isHidden(hud('turn')), 'a locked building can be placed');
  await snap('locked');
  await change('castle.wealth.gold = 90000');
  await page.click(hud('entry0'));
  assert(await page.isVisible(hud('turn')) && !(await windowNow()).open, 'the window hides the castle while placing');
  await page.click(hud('back'));

  // Magic: learning and cancelling, a spell for the own castle, one for a rival by way of the opponent view.
  const magician = () => page.evaluate(() => {
    const { magic, actions } = window.ballerburgPlay.game().match.sim;
    return { ...magic.players[0].magician, spells: actions.filter((a) => a.spell && a.owner === 0).map((a) => [a.type, a.spell.target]) };
  });
  const press = async (name, key) => {
    const at = (await entries(name)).findIndex((e) => e.key === key);
    assert(at >= 0, `${name} has no ${key}`);
    await page.click(hud(`entry${at}`));
  };
  await change('sim.magic.players[0].magician.known = 0x7');
  await open('magic');
  await press('magic', 'learn');
  await run(2);
  assert((await magician()).research > 0, 'learning did not start');
  assert((await entries('magic')).every((e) => e.locked === (e.key !== 'stop')), 'spells stay open while the magician learns');
  await press('magic', 'stop');
  await run(2);
  assert((await magician()).research === 0, 'learning did not stop');
  await change('sim.magic.players[0].magician.known = 0x17; sim.magic.players[0].magician.rest = 0xff');
  await press('magic', String(0x72));
  assert(await page.isVisible(hud('cast')) && await page.isHidden(hud('taxUp')), 'no opponent view for a directed spell');
  assert((await magician()).spells.length === 0, 'cast without a target');
  await snap('target');
  await page.click(hud('back'));
  assert(await page.isHidden(hud('cast')) && await page.$eval('.gamehud .left', (el) => el.classList.contains('open')), 'back leads to the spells');
  await press('magic', String(0x72));
  await page.click(hud('cast'));
  const cast = await magician();
  assert(JSON.stringify(cast.spells) === '[[114,1]]', `spell on the rival: ${JSON.stringify(cast)}`);
  assert(await page.isHidden(hud('cast')) && await page.isVisible(hud('taxUp')), 'the opponent view stays after the spell');

  // Research: one starts, locks the rest, and can be cancelled.
  await run(2);
  await open('research');
  const [first] = await entries('research');
  await press('research', first.key);
  await run(2);
  const busy = await entries('research');
  assert(busy.at(-1).key === 'stop' && busy.slice(0, -1).every((e) => e.locked), `research ${JSON.stringify(busy)}`);
  await press('research', 'stop');
  await run(3);
  assert((await entries('research')).some((e) => !e.locked && e.key === first.key), 'research was not cancelled');

  assert(errors.length === 0, `page errors: ${errors.join('; ')}`);
  console.log(`build window: ${Object.entries(seen).map(([name, n]) => `${n} ${name}`).join(', ')} with name, price, number, description and model; slide, locks, placing, learning, casting, research: ok`);
  await browser.close();
  server.close();
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
