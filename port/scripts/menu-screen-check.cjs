// Headless check of the game's own menus on the menu page (P8.4h): mouse, touch and keys, and the plain page without files.
// Usage (after `npm run build`):
//   node scripts/menu-screen-check.cjs <cpr folder> <Ballerburg.exe> [folder for pictures]
// The pictures show game art: never commit or share them. Needs Playwright (see play-smoke.cjs).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/menu-screen-check.cjs <cpr folder> <Ballerburg.exe> [folder for pictures]');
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
const PAGE = { main: 0, start: 3, remove: 5, campaigns: 6, wald: 7, players: 9, extras: 0x18, options: 0x19, movies: 0x1f, confirm: 0x20, quit: 0x0d, medals: 0x201, records: 0x202, times: 0x203, credits: 0x204, freePlay: 0x105, newPlayer: 0x113 };
const errors = [];
let base = '';

/** One browser context with the menu page and short names for what a player does. */
async function open(browser, name, options, touch) {
  const context = await browser.newContext(options);
  await context.route('**/sw.js', (r) => r.abort()); // nothing cached between the parts of this check
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  const view = () => page.evaluate(() => {
    const v = window.ballerburgMenu?.menu?.view;
    return v && { ...v, shown: window.ballerburgMenu.menu.shown };
  });
  const at = async (key) => page.evaluate(async (wanted) => {
    const { controlsOf } = await import('../src/menu/menuPages.js');
    const { view: v, canvas } = window.ballerburgMenu.menu;
    const c = controlsOf(v).filter((x) => x.key === wanted && (!x.off || x.w > 100)).pop();
    if (!c) throw new Error(`no control ${wanted} on page ${v.page}`);
    const box = canvas.getBoundingClientRect();
    return [box.left + ((c.x + c.w / 2) * box.width) / 800, box.top + ((c.y + c.h / 2) * box.height) / 600];
  }, key);
  const press = async (key) => { const [x, y] = await at(key); await (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); };
  const on = async (pageId) => {
    await page.waitForFunction((id) => window.ballerburgMenu?.menu?.shown && window.ballerburgMenu.menu.canvas.dataset.page === String(id), pageId, { timeout: 20000 })
      .catch(async () => { throw new Error(`${name}: page ${pageId} did not come, view is ${JSON.stringify(await view())}`); });
  };
  const picture = async (what) => { if (pictures) await page.screenshot({ path: path.join(pictures, `${name}-${what}.png`) }); };
  const choose = async () => {
    await page.setInputFiles('#folder', path.resolve(cpr));
    await page.waitForSelector('#gameMenuBtn:visible', { timeout: 20000 });
    assert.ok(!(await view())?.shown, 'the menus wait for the program');
    await page.setInputFiles('#exe', path.resolve(exe));
  };
  const battle = async () => {
    await page.waitForURL(/index\.html/, { timeout: 20000 });
    const search = new URL(page.url()).search;
    return page.evaluate(async (s) => (await import('../src/campaign/setup.js')).parseChoice(s), search);
  };
  return { context, page, view, at, press, on, picture, choose, battle };
}

async function withoutFiles(browser) {
  const { page, context } = await open(browser, 'plain', {});
  await page.goto(`${base}/web/menu.html`);
  assert.ok(await page.isVisible('#campaign') && await page.isVisible('#modes button'));
  assert.ok(!(await page.isVisible('#gameMenuBtn')) && await page.locator('#gameMenu').count() === 0);
  await context.close();
}

async function mouse(browser) {
  const { page, context, view, at, press, on, picture, choose, battle } = await open(browser, 'mouse', { viewport: { width: 1280, height: 720 } });
  await page.goto(`${base}/web/menu.html`);
  await choose();
  await on(PAGE.start);
  await press('row 0');
  await on(PAGE.newPlayer);
  await page.keyboard.type('Bärbel ~1');
  assert.equal((await view()).typed, 'Bärbel 1');
  await press('emblem +');
  await press('emblem +');
  await picture('new-player');
  await press('ok');
  await on(PAGE.main);
  assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('ballerburg.profiles.v1')).list), [{ name: 'Bärbel 1', mask: 0, best: {}, emblem: 2 }]);
  // The pointer finds every control of every page, at three window sizes.
  let found = 0;
  for (const size of [{ width: 1280, height: 720 }, { width: 700, height: 900 }, { width: 1024, height: 768 }]) {
    await page.setViewportSize(size);
    for (const id of Object.values(PAGE).filter((p) => p !== PAGE.remove && p !== PAGE.confirm)) {
      await page.evaluate((p) => { const m = window.ballerburgMenu.menu; m.show(m.view.profiles, p); }, id);
      await on(id);
      const keys = await page.evaluate(async () => (await import('../src/menu/menuPages.js')).controlsOf(window.ballerburgMenu.menu.view).filter((c) => !c.off).map((c) => c.key));
      for (const key of new Set(keys)) {
        await page.mouse.move(...await at(key));
        assert.equal((await view()).hover, key);
        found += 1;
      }
    }
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate((p) => { const m = window.ballerburgMenu.menu; m.show(m.view.profiles, p); }, PAGE.main);
  // The Extras screens show what is kept.
  await page.evaluate(() => {
    localStorage.setItem('ballerburg.records.v1', JSON.stringify({ missions: { 9: { units: 754, points: 321, name: 'Kept' } },
      lists: [[{ value: 77, holders: [{ name: 'Kept', team: 1 }, { name: 'Other', team: 2 }] }], []] }));
  });
  await page.reload();
  await on(PAGE.main);
  await press('row 4'); await on(PAGE.extras); await picture('extras');
  await press('row 0'); await on(PAGE.medals);
  await page.mouse.move(...await at('medal 8')); await picture('medals');
  await press('back'); await on(PAGE.extras);
  await press('row 1'); await on(PAGE.records); await picture('records');
  assert.equal((await view()).records.lists[0][0].value, 77);
  await press('tab 1'); assert.equal((await view()).tab, 1);
  await press('back'); await on(PAGE.extras);
  await press('row 2'); await on(PAGE.times); await press('tab 1'); await picture('times');
  assert.deepEqual((await view()).records.missions[9], { units: 754, points: 321, name: 'Kept' });
  await press('back'); await on(PAGE.extras);
  await press('row 3'); await on(PAGE.credits);
  await page.waitForFunction(() => window.ballerburgMenu.menu.view.seconds > 7, null, { timeout: 30000 });
  await picture('credits');
  await press('back'); await on(PAGE.extras);
  await press('row 4'); await on(PAGE.movies); await picture('movies');
  await press('row 0');
  await page.waitForFunction(() => /videos folder/.test(document.querySelector('#gameMenu .note').textContent));
  await press('back'); await on(PAGE.extras);
  await press('back'); await on(PAGE.main); await picture('main');
  // A second player, then the first one is deleted.
  await press('row 5'); await on(PAGE.options); await picture('options');
  // The values beside the list change the options that the match pages read.
  const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('ballerburg.options')));
  await page.mouse.move(...await at('row 4')); await picture('sound');
  await press('set 1 +'); await press('set 2 -');
  assert.deepEqual([(await stored()).music, (await stored()).speech], [5, 3]);
  await page.mouse.move(...await at('row 2'));
  await press('set 0 -');
  assert.equal((await stored()).detail, 'medium');
  await page.mouse.move(...await at('row 1')); await picture('resolution');
  await page.mouse.move(...await at('row 0'));
  await press('row 0'); await on(PAGE.players);
  await press('row 0'); await on(PAGE.newPlayer);
  await page.keyboard.type('Zwei');
  await page.keyboard.press('Enter'); await on(PAGE.main);
  await press('row 5'); await on(PAGE.options);
  await press('row 0'); await on(PAGE.players); await picture('players');
  await press('row 3'); await on(PAGE.remove);
  await press('row 0'); await on(PAGE.confirm); await picture('confirm');
  await press('row 0'); await on(PAGE.players);
  assert.deepEqual((await view()).profiles.list.map((p) => p.name), ['Zwei']);
  // The question before leaving: "no" stays, the own rules of free play have their page.
  await press('back'); await on(PAGE.options); await press('back'); await on(PAGE.main);
  await press('back'); await on(PAGE.quit); await picture('quit');
  await press('row 1'); await on(PAGE.main);
  await press('row 2'); await on(PAGE.freePlay);
  await press('own rules');
  await page.waitForURL(/own-rules\.html/);
  await page.goBack();
  await on(PAGE.main).catch(() => on(PAGE.freePlay));
  await page.evaluate((p) => { const m = window.ballerburgMenu.menu; m.show(m.view.profiles, p); }, PAGE.main);
  await press('back'); await on(PAGE.quit);
  await press('row 0');
  await page.waitForSelector('#gameMenu', { state: 'hidden' });
  await page.click('#gameMenuBtn');
  await on(PAGE.main);
  // Leaving for the plain page is remembered, and the button brings the menus back.
  await page.click('#gameMenu .leave');
  assert.ok(await page.isVisible('#campaign') && !(await page.isVisible('#gameMenu')));
  await page.waitForFunction(() => document.getElementById('kept').dataset.busy === 'false');
  await page.reload();
  await page.waitForSelector('#gameMenuBtn:visible');
  assert.ok(!(await page.isVisible('#gameMenu')));
  await page.click('#gameMenuBtn');
  await on(PAGE.main);
  await page.reload(); // the kept files open them at once now
  await on(PAGE.main);
  await press('row 1'); await on(PAGE.campaigns); await picture('campaigns');
  await press('row 0'); await on(PAGE.wald); await picture('levels');
  await press('row 0');
  assert.deepEqual(await battle(), { kind: 'mission', mission: { chapter: 1, level: 1 } });
  await context.close();
  return found;
}

async function keys(browser) {
  const { page, context, view, on, picture, choose, battle } = await open(browser, 'keys', { viewport: { width: 1024, height: 768 } });
  await page.addInitScript(() => {
    if (!localStorage.getItem('ballerburg.profiles.v1')) localStorage.setItem('ballerburg.profiles.v1', JSON.stringify({ list: [{ name: 'Key', mask: 0xffffffff, best: {} }], active: 0 }));
  });
  await page.goto(`${base}/web/menu.html`);
  await choose();
  await on(PAGE.start);
  const key = async (...names) => { for (const n of names) await page.keyboard.press(n); };
  await key('ArrowDown', 'ArrowDown', 'Enter'); await on(PAGE.main);
  await key('ArrowDown', 'ArrowDown', 'Enter'); await on(PAGE.campaigns);
  await key('Enter'); await on(PAGE.wald);
  await key('End');
  assert.deepEqual([(await view()).row, (await view()).scroll], [7, 2]);
  await picture('levels-end');
  await key('Escape'); await on(PAGE.campaigns);
  await key('Escape'); await on(PAGE.main);
  await key('ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter'); await on(PAGE.freePlay);
  await key('ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter'); // Taktik
  await key('ArrowDown', 'ArrowDown', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowRight', 'ArrowRight');
  await key('ArrowDown', 'Enter');
  assert.equal((await view()).open, 'map');
  await key(...Array(14).fill('ArrowDown'));
  await picture('landscapes');
  await key('Enter');
  const free = (await view()).free;
  assert.deepEqual(free, { mode: 2, enemies: 2, level: 3, map: 14, queen: 0 });
  await picture('free-play');
  await key('ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown');
  await page.evaluate(() => { window.held = window.ballerburgMenu.menu.view.hover; });
  while ((await view()).hover !== 'start') await key('ArrowUp');
  await key('Enter');
  assert.deepEqual(await battle(), { kind: 'free', mode: 2, enemies: 2, cpuLevel: 3, map: 15 });
  await context.close();
}

async function touch(browser, name, viewport) {
  const { page, context, view, at, press, on, picture, choose, battle } = await open(browser, name, { viewport, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, true);
  await page.goto(`${base}/web/menu.html`);
  await choose();
  await on(PAGE.start);
  await press('row 0'); await on(PAGE.newPlayer);
  await page.touchscreen.tap(...await page.evaluate(() => { const b = document.querySelector('#gameMenu input').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; }));
  await page.keyboard.type('Finger');
  await press('ok'); await on(PAGE.main); await picture('main');
  await press('row 2'); await on(PAGE.freePlay);
  await press('mode 3');
  await press('level +');
  await press('list queen'); await press('item 4');
  await press('list map');
  const from = await at('item 9'), to = await at('item 1');
  const cdp = await context.newCDPSession(page);
  const finger = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [{ x: point[0], y: point[1] }] : [] });
  await finger('touchStart', from);
  for (let i = 1; i <= 8; i++) await finger('touchMove', [from[0], from[1] + ((to[1] - from[1]) * i) / 8]);
  await finger('touchEnd');
  const { scroll, open: list } = await view();
  assert.ok(list === 'map' && scroll >= 3, `swiped to ${scroll}`);
  await picture('list');
  await press('item 2');
  const { free } = await view();
  assert.deepEqual(free, { mode: 3, enemies: 1, level: 2, map: scroll + 2, queen: 4 });
  // Just beside the small arrow still counts for a finger.
  const box = await page.evaluate(() => window.ballerburgMenu.menu.canvas.getBoundingClientRect().width);
  const [x, y] = await at('enemies +');
  await page.touchscreen.tap(x, y + (13 * box) / 800 + 8);
  assert.equal((await view()).free.enemies, 2);
  await press('start');
  const choice = await battle();
  assert.deepEqual([choice.mode, choice.enemies, choice.cpuLevel, choice.queen], [3, 2, 2, 3]);
  await context.close();
}

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;
  if (pictures) fs.mkdirSync(pictures, { recursive: true });
  const browser = await chromium.launch();
  try {
    const [, found] = await Promise.all([
      withoutFiles(browser), mouse(browser), keys(browser),
      touch(browser, 'phone', { width: 844, height: 390 }), touch(browser, 'upright', { width: 390, height: 844 }),
    ]);
    assert.deepEqual(errors, []);
    console.log(`menus of the game: mouse (${found} controls found at three window sizes), keys, touch lying and upright, and the plain page without files: ok`);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });
