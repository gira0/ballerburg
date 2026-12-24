// Headless check of the options (P8.5i): the options page keeps what is chosen, and the match page takes it over:
// sliders, keys (also a rebound one), the box over a running match, and picture detail with textures and canvas size.
// Usage (after `npm run build`):
//   node scripts/options-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [picture of the options page]
// The picture shows only the port's own form, no game art. Needs Playwright (see play-smoke.cjs).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, picture] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/options-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [picture]');
  process.exit(2);
}
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const context = await browser.newContext({ viewport: { width: 900, height: 700 }, deviceScaleFactor: 2 });
  const errors = [];
  const open = async (name) => {
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(`${name}: ${m.text()}`); });
    await page.goto(`http://127.0.0.1:${server.address().port}/web/${name}`);
    return page;
  };
  const slide = (page, selector, value) => page.$eval(selector, (el, v) => {
    el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, String(value));
  const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ballerburg.options')));
  const keyText = (page, action) => page.textContent(`[data-key="${action}"]`);

  // The options page.
  const options = await open('options.html');
  await slide(options, '[data-option="music"]', 6);
  await slide(options, '[data-option="speech"]', 0);
  await options.selectOption('[data-option="detail"]', 'medium');
  await options.click('[data-key="fire"]');
  await options.keyboard.press('f');
  await options.click('[data-key="weaker"]');
  await options.keyboard.press('Escape');
  assert.equal(await keyText(options, 'weaker'), '[', 'Escape keeps the key');
  await options.click('[data-key="stronger"]');
  await options.keyboard.press('q'); // in use: the two swap
  assert.equal(await keyText(options, 'turnLeft'), ']');
  await options.reload();
  assert.equal(await keyText(options, 'fire'), 'F');
  assert.equal(await keyText(options, 'stronger'), 'Q');
  assert.equal(await options.inputValue('[data-option="music"]'), '6');
  if (picture) await options.screenshot({ path: picture, fullPage: true });

  // The match page takes them over.
  const page = await open('index.html');
  assert.equal(await page.inputValue('[data-sound="music"]'), '6');
  assert.equal(await page.inputValue('[data-speech="volume"]'), '0');
  assert.equal(await page.textContent('[data-keyname="fire"]'), 'F');
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level00: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction(() => /in 3D\. Start|No 3D/.test(document.getElementById('status').textContent), null, { timeout: 120000 });
  assert(await page.evaluate(() => document.body.classList.contains('three')), await page.textContent('#status'));
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');
  if (await page.evaluate(() => document.body.classList.contains('hud'))) await page.click('#hudBtn');

  /** Draws a frame: canvas pixels per CSS pixel, and the sum of its brightness. */
  const look = () => page.evaluate(() => {
    window.ballerburgPlay.stage().draw(1);
    const canvas = document.getElementById('battle'), gl = canvas.getContext('webgl2');
    const pixels = new Uint8Array(4 * canvas.width * canvas.height);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += pixels[i] + pixels[i + 1] + pixels[i + 2];
    return { ratio: canvas.width / canvas.clientWidth, mean: sum / (pixels.length / 4) / 3, error: gl.getError() };
  });
  const medium = await look();

  // Keys: the turn keys aim, the new fire key fires, and the old one no longer does.
  const readout = () => page.textContent('#readout');
  const shots = () => page.evaluate(() => window.ballerburgPlay.game().match.sim.actions.length
    + window.ballerburgPlay.game().waiting.size);
  await page.focus('#battle');
  const before = await readout();
  await page.keyboard.press('ArrowLeft');
  assert.notEqual(await readout(), before, 'the arrow turns the weapon');
  const power = () => readout().then((t) => Number(/power (\d+)/.exec(t)[1]));
  const was = await power();
  await page.keyboard.press('Shift+Q');
  assert.equal(await power(), was + 1, 'the rebound key gives more power');
  const idle = await shots();
  await page.keyboard.press('Space');
  assert.equal(await shots(), idle, 'Space no longer fires');
  await page.keyboard.press('f');
  assert((await shots()) > idle, 'F fires');

  // The original's keys (P8.5m): Ctrl goes eight times as far, the number pad doubles, R and P.
  const at = await power();
  await page.keyboard.press('Control+ArrowUp');
  assert.equal(await power(), at + 8, 'Ctrl and up: eight units of powder');
  await page.keyboard.press('Numpad2');
  assert.equal(await power(), at + 7, 'the pad 2 takes one away');
  const chosen = () => page.inputValue('#weapon');
  const first = await chosen();
  await page.keyboard.press('PageDown');
  assert.notEqual(await chosen(), first, 'Page Down takes the next weapon');
  await page.keyboard.press('1');
  const head = await page.evaluate(() => { const c = window.ballerburgPlay.game().match.sim.castles[0]; return String(c.weaponOrder.find((at) => c.weapons[at])); });
  assert.equal(await chosen(), head, "1 takes the first weapon of the game's list");
  await page.keyboard.press('p');
  const stopped = await page.evaluate(() => window.ballerburgPlay.game().match.sim.clock);
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.ballerburgPlay.game().match.sim.clock), stopped, 'P pauses');
  await page.keyboard.press('p');
  await page.waitForFunction((t) => window.ballerburgPlay.game().match.sim.clock > t, stopped);
  await page.keyboard.press('F5'); // the page must not reload
  assert(await page.evaluate(() => window.ballerburgPlay.game() !== null));
  await page.keyboard.press('Escape'); // in the plain panel: nothing to leave, so the options
  if (await page.isVisible('dialog [data-option="detail"]')) await page.keyboard.press('Escape');

  // The battle screen: an F key works when its button does, and a right click goes back.
  const screen = () => page.evaluate(() => [...document.querySelectorAll('.gamehud .left.open')].length);
  await page.click('#hudBtn');
  assert(await page.evaluate(() => document.body.classList.contains('hud')), 'the battle screen is on');
  await page.keyboard.press('F1');
  await page.keyboard.press('F3');
  assert.equal(await screen(), 1, 'F3 opens the building list');
  await page.click('#battle', { button: 'right', position: { x: 450, y: 250 } });
  assert.equal(await screen(), 0, 'a right click goes back');
  await page.keyboard.press('F4');
  assert.equal(await screen(), 1, 'F4 opens the weapon list');
  await page.keyboard.press('Escape');
  assert.equal(await screen(), 0, 'Escape goes back');
  await page.keyboard.press('F10');
  assert(await page.isVisible('.gamehud .window'), 'F10 opens the options of the battle screen');
  await page.keyboard.press('Escape');
  assert(!(await page.isVisible('.gamehud .window')), 'Escape closes them');
  const logged = () => page.evaluate(() => document.querySelector('.gamehud').innerHTML);
  const shut = await logged();
  await page.keyboard.press('i');
  assert.notEqual(await logged(), shut, 'I opens the message log');
  await page.keyboard.press('i');
  await page.click('.gamehud [data-hud="castleView"]');
  const before2 = await readout();
  await page.keyboard.press('ArrowLeft');
  assert.equal(await readout(), before2, 'in the castle view the arrows turn the view, not the weapon');

  // The box over the match: keys do nothing behind it, the match waits, detail changes at once.
  await page.click('#optionsBtn');
  assert(await page.isVisible('dialog [data-option="detail"]'));
  const tick = () => page.evaluate(() => window.ballerburgPlay.game().match.sim.clock);
  const [aimBehind, tickBehind] = [await readout(), await tick()];
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(600);
  assert.equal(await readout(), aimBehind, 'no key acts behind the box');
  assert.equal(await tick(), tickBehind, 'the match waits');
  await page.selectOption('dialog [data-option="detail"]', 'low');
  const low = await look();
  await page.selectOption('dialog [data-option="detail"]', 'high');
  const high = await look();
  await slide(page, 'dialog [data-option="effects"]', 2);
  assert.equal(await page.inputValue('[data-sound="effects"]'), '2');
  await page.keyboard.press('Escape');
  assert(!(await page.isVisible('dialog [data-option="detail"]')), 'Escape closes the box');
  assert.equal((await stored(page)).effects, 2);
  assert.deepEqual([low.ratio, medium.ratio, high.ratio].map((r) => r.toFixed(2)), ['0.75', '1.00', '2.00']);
  for (const [name, l] of Object.entries({ low, medium, high })) {
    assert.equal(l.error, 0, `${name}: WebGL error`);
    assert(Math.abs(l.mean - high.mean) < 8 && l.mean > 20, `${name}: the picture is not there (${l.mean} against ${high.mean})`);
  }

  // A change in another tab arrives at once.
  await options.click('[data-reset]');
  await page.waitForFunction(() => document.querySelector('[data-keyname="fire"]').textContent === 'Space');

  // The network page has the same box and keys.
  const lan = await open('lan.html');
  await lan.click('#optionsBtn');
  assert(await lan.isVisible('dialog [data-key="fire"]'));

  assert.deepEqual(errors, []);
  console.log(`options ok: canvas pixels per CSS pixel low ${low.ratio.toFixed(2)}, medium ${medium.ratio.toFixed(2)}, high ${high.ratio.toFixed(2)}`);
  await browser.close();
  server.close();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
