// Headless check of the tutorials (P8.5g): from the menu through all three to their end cards and back to the menu, with real
// mouse or touch input for every step, once on the 3D picture and once on the flat map.
// Usage (after `npm run build`):
//   node scripts/tutorial-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder> [folder for pictures]
// Checks on the way: the tasks go on one by one, the hints of a step come in their order and at most once each, the last one
// opens the help card, every card has its text and picture, and no page error. Prints counts only.
// The last steps of tutorial 2 need a zeppelin (P8.3qd). Without one the check wears the enemy palace down there and fires
// the last shot, which also ends it, and says so. The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, sound, pictures] = process.argv.slice(2);
if (!sound) {
  console.error('usage: node scripts/tutorial-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder> [folder for pictures]');
  process.exit(2);
}
const WALL = 0, TOWER = 12, BARN = 18, MASON = 20, AMMUNITION = 21, SMITH = 22, MILL = 25, GENIUS = 26, MAGIC_TOWER = 27, PALACE = 29;
const CATAPULT = 0x22, LONG_FRITZ = 0x24, TREBUCHET = 0x26, CANNON = 0x2e, ZEPPELIN = 0x34;
const LEARN_FRITZ = 0x64, LEARN_TREBUCHET = 0x67, LEARN_PLACE = 0x6a, RAIN = 0x70, STORM = 0x73;
const LAST = 10, WON = 11;
const dist = path.resolve(__dirname, '..', 'dist');
const types = { '.html': 'text/html', '.js': 'text/javascript' };

const server = http.createServer((req, res) => {
  const file = path.join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!file.startsWith(dist) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': types[path.extname(file)] ?? 'application/octet-stream' });
  return fs.createReadStream(file).pipe(res);
});

/** One pass through the tutorials on one page. */
class Pupil {
  constructor(page, name, three, touch) {
    Object.assign(this, { page, name, three, touch, clips: 0, shots: 0 });
  }

  press(id) { return this.touch ? this.page.tap(id) : this.page.click(id); }
  run(ticks) { return this.page.evaluate((n) => window.ballerburgPlay.run(n), ticks); }
  lesson() { return this.page.evaluate(() => window.ballerburgPlay.tutorial.state()); }

  async picture(part) {
    if (this.three) await this.page.evaluate(() => window.ballerburgPlay.stage().draw(1));
    if (pictures) await this.page.screenshot({ path: path.join(pictures, `tutorial-${this.name}-${part}.png`) });
  }

  /** From an open battle page with its files to a running tutorial. */
  async begin(tutorial) {
    const { page } = this;
    await page.waitForFunction((three) => !document.getElementById('start').disabled
      && document.querySelector('[data-sound="folder"]').files.length > 0
      && (!three || document.body.classList.contains('three')), this.three, { timeout: 90000 });
    await page.evaluate(() => {
      const play = window.ballerburgPlay;
      play.hold();
      const stopped = performance.now();
      performance.now = () => stopped; // the match goes on only when the check says so
      window.heard = [];
      const { say } = play.sounds.speech;
      play.sounds.speech.say = (clip) => {
        window.heard.push([play.tutorial.state().step, clip]);
        say(clip);
      };
    });
    await this.press('#start');
    const now = await this.lesson();
    assert.deepEqual([now.tutorial, now.step, now.card], [tutorial, 0, false]);
    await this.picture(`${tutorial}-start`);
  }

  /** The open card has its text and picture. */
  async readCard() {
    await this.page.waitForFunction(() => document.getElementById('tutorialPicture').naturalWidth > 0);
    const card = await this.page.evaluate(() => ({
      text: document.getElementById('tutorialText').textContent.length, task: document.getElementById('tutorialCardTask').textContent,
    }));
    assert.ok(card.text > 200 && card.task.length > 3, 'an empty card');
  }

  /** Closes the card when the last hint of a step has opened it. */
  async shut() {
    const now = await this.lesson();
    if (!now.card || now.step >= LAST) return; // the end card is for finish()
    await this.readCard();
    await this.press('#tutorialNext');
  }

  /** Lets time pass until the tutorial is past `step`; `again` is done every two seconds. */
  async past(step, again = async () => {}, seconds = 240) {
    for (let i = 0; i < seconds; i += 2) {
      await this.shut();
      const now = await this.lesson();
      if (now.step > step) return now.step;
      await again();
      await this.run(32);
    }
    const why = await this.page.evaluate(() => [document.getElementById('news').textContent, ...window.ballerburgPlay.log().slice(-4)].join(' | '));
    throw new Error(`${this.name}: tutorial ${(await this.lesson()).tutorial} stays at step ${step}: ${why}`);
  }

  /** Buys through the page; again as long as something is missing, such as gold or a place. */
  async buy(type, wanted = 1) {
    const { page } = this;
    await page.selectOption('#buy', String(type));
    for (let i = 0; i < 60; i++) {
      await this.shut();
      const have = await page.evaluate((t) => {
        const own = window.ballerburgPlay.game().match.sim.castles[0];
        return [...own.cells, ...own.weapons].filter((x) => x?.type === t).length;
      }, type);
      if (have >= wanted) return;
      await this.press('#buyBtn');
      await this.run(16);
    }
    throw new Error(`${this.name}: cannot buy type ${type}: ${await page.evaluate(() => window.ballerburgPlay.log().slice(-3).join(' | '))}`);
  }

  /** Presses the page at the middle of a building or weapon of a castle. */
  async point(side, type) {
    const at = await this.page.evaluate(async ({ side, type, three }) => {
      const { castleGridToWorld } = await import('../src/castles.js');
      const { footprint } = await import('../src/removal.js');
      const play = window.ballerburgPlay, castle = play.game().match.sim.castles[side];
      const goal = [...castle.cells, ...castle.weapons].find((x) => x?.type === type);
      if (!goal) return null;
      const half = footprint(type) / 2;
      const [x, z] = castleGridToWorld(castle.start, goal.b + half, goal.c + half);
      const canvas = document.getElementById(three ? 'battle' : 'view');
      canvas.scrollIntoView({ block: 'nearest' });
      const box = canvas.getBoundingClientRect();
      if (!three) return { x: box.left + (x / 1024 + 64) / 128 * box.width, y: box.top + (z / 1024 + 64) / 128 * box.height };
      const { camera } = play.stage();
      camera.lookAt(x / 51.2, z / 51.2, 200);
      const y = castle.ground / 51.2, m = camera.matrix(canvas.clientWidth / canvas.clientHeight);
      const at = (r) => m[r] * x / 51.2 + m[4 + r] * y + m[8 + r] * z / 51.2 + m[12 + r];
      return { x: box.left + (at(0) / at(3) + 1) / 2 * canvas.clientWidth, y: box.top + (1 - at(1) / at(3)) / 2 * canvas.clientHeight };
    }, { side, type, three: this.three });
    if (at === null) return;
    if (this.touch) await this.page.touchscreen.tap(at.x, at.y);
    else await this.page.mouse.click(at.x, at.y);
  }

  /** Aims at a building or weapon of an enemy castle. A tap on the map only turns the weapon: the buttons do the rest. */
  async aim(side, type) {
    await this.point(side, type);
    if (this.three) return;
    await this.page.evaluate(async ({ side, type }) => {
      const { aimAtPoint } = await import('../src/play.js');
      const { castleGridToWorld } = await import('../src/castles.js');
      const { footprint } = await import('../src/removal.js');
      const game = window.ballerburgPlay.game(), castle = game.match.sim.castles[side];
      const goal = [...castle.cells, ...castle.weapons].find((x) => x?.type === type);
      if (!goal) return;
      const half = footprint(type) / 2;
      const wanted = aimAtPoint(game, Number(document.getElementById('weapon').value), castleGridToWorld(castle.start, goal.b + half, goal.c + half));
      const readout = () => [...document.querySelectorAll('div')].map((d) => /^heading ([\d.]+)°, elevation ([\d.]+)°, power (\d+)/.exec(d.textContent)).find((m) => m);
      const step = (name, times) => { for (let i = 0; i < times; i++) document.querySelector(`[data-step="${name}"]`).click(); };
      const power = wanted.power - Number(readout()[3]);
      step('up', 40); // the highest elevation, as aimAtPoint wants it
      step(power > 0 ? 'stronger' : 'weaker', Math.abs(power));
    }, { side, type });
  }

  async choose(type) {
    const slot = await this.page.evaluate((t) => window.ballerburgPlay.weapons().find((w) => w.type === t)?.slot, type);
    assert.notEqual(slot, undefined, `no weapon of type ${type}`);
    if (await this.page.inputValue('#weapon') !== String(slot)) await this.page.selectOption('#weapon', String(slot));
  }

  async loaded() {
    const slot = Number(await this.page.inputValue('#weapon'));
    return this.page.evaluate((s) => window.ballerburgPlay.weapons().find((w) => w.slot === s)?.refusal === undefined, slot);
  }

  /** Fires at a building or weapon when the weapon is loaded, every other time with a little more power: the aim often falls just short. */
  async shoot(side, type) {
    if (!(await this.loaded())) return;
    await this.aim(side, type);
    if (this.shots++ % 2 === 0) await (this.touch ? this.page.tap('[data-step="stronger"]') : this.page.keyboard.press(']'));
    await this.press('#fire');
  }

  /** Opens a menu and presses one of its rows as soon as that is possible. */
  async menu(id, key) {
    const row = `#${id} [data-key="${key}"]`;
    for (let i = 0; i < 200; i++) {
      await this.shut();
      if (!(await this.page.isVisible(`#${id}`))) await this.press(`#${id}Btn`);
      if (await this.page.locator(row).count() > 0 && await this.page.isEnabled(row)) {
        await this.press(row);
        await this.press(`#${id} .head button`);
        return;
      }
      await this.run(16);
    }
    throw new Error(`${this.name}: no row ${key} in the ${id} menu: ${await this.page.textContent(`#${id}`)}`);
  }

  /** The hints so far: each step says its first ones, in their order, and none twice. */
  async hints(tutorial) {
    const heard = await this.page.evaluate(() => window.heard);
    const steps = new Map();
    for (const [step, clip] of heard) steps.set(step, [...(steps.get(step) ?? []), clip]);
    for (const [step, clips] of steps) {
      const all = ['a', 'b', 'c', 'd'].map((r) => `speech/${'abc'[tutorial - 1]}${String(step + 1).padStart(2, '0')}${r}.mp3`);
      assert.deepEqual(clips, all.slice(0, clips.length));
    }
    this.clips += heard.length;
    return steps;
  }

  /** The end card, and "Weiter" to the next page. */
  async finish(tutorial, step) {
    await this.run(48);
    if (!(await this.lesson()).card) await this.press('#tutorialHelp');
    const now = await this.lesson();
    assert.deepEqual([now.step, now.card], [step, true]);
    await this.readCard();
    await this.picture(`${tutorial}-end`);
    const steps = await this.hints(tutorial);
    await this.press('#tutorialNext');
    await this.page.waitForURL(tutorial < 3 ? new RegExp(`tutorial=${tutorial + 1}$`) : /menu\.html$/);
    return steps.size;
  }

  async first() {
    await this.begin(1);
    // Nobody does anything: the last hint opens the card by itself.
    for (let i = 0; i < 400 && !(await this.lesson()).card; i++) await this.run(16);
    assert.equal((await this.page.evaluate(() => window.heard)).length, 4);
    await this.picture('1-card');
    await this.shut();
    await this.past(0);
    if (this.three) await this.press('[data-look="1"]');
    else await this.point(1, PALACE);
    await this.past(1);
    if (this.three) await this.press('[data-look="0"]');
    await this.point(0, BARN);
    await this.page.locator('#view').scrollIntoViewIfNeeded();
    await this.press('#view');
    await this.past(2);
    await this.choose(CANNON);
    await this.page.focus('#weapon');
    await this.past(3);
    await this.point(1, MILL);
    await this.past(4);
    await this.picture('1-aim');
    const shoot = (type) => () => this.shoot(1, type);
    if (await this.past(5, async () => {
      await shoot(MILL)();
      if (this.three) await this.press('[data-look="1"]');
    }) === 6) await this.past(6, shoot(MILL), 1200);
    await this.choose(CATAPULT);
    await this.page.dispatchEvent('#weapon', 'change');
    await this.past(7);
    if (this.three) await this.press('[data-look="0"]');
    else await this.press('#view');
    await this.past(8);
    await this.past(9, shoot(CATAPULT), 1200);
    return this.finish(1, LAST);
  }

  async second() {
    await this.begin(2);
    await this.page.focus('#buy');
    await this.past(0);
    await this.buy(MASON);
    await this.past(1);
    await this.buy(BARN, 6);
    await this.past(2);
    await this.buy(TOWER);
    await this.buy(WALL, 5);
    await this.past(3);
    await this.page.selectOption('#buy', String(CATAPULT));
    await this.past(4);
    await this.buy(CATAPULT);
    await this.past(5);
    await this.buy(SMITH);
    await this.past(6);
    await this.buy(CANNON);
    await this.past(7);
    await this.buy(AMMUNITION);
    await this.run(320);
    if (await this.page.locator(`#buy option[value="${ZEPPELIN}"]`).count() === 0) {
      this.noZeppelin = true;
      assert.equal((await this.lesson()).step, 8);
      await this.page.evaluate((palace) => {
        window.ballerburgPlay.game().match.sim.castles[1].cells.find((c) => c?.type === palace).durability = 1;
      }, PALACE);
      await this.choose(CATAPULT);
      await this.past(8, () => this.shoot(1, PALACE), 1200);
      return this.finish(2, WON);
    }
    await this.buy(ZEPPELIN);
    await this.past(8);
    await this.choose(ZEPPELIN);
    await this.past(9, async () => { if (await this.loaded()) await this.press('#fire'); }); // loads the bomb, then drops it
    return this.finish(2, LAST);
  }

  async third() {
    await this.begin(3);
    const shoot = () => this.shoot(1, PALACE);
    await this.buy(GENIUS);
    await this.past(0);
    await this.menu('research', LEARN_FRITZ);
    await this.past(1);
    await this.buy(LONG_FRITZ);
    await this.choose(LONG_FRITZ);
    await this.past(2, shoot);
    await this.menu('research', LEARN_PLACE);
    await this.past(3);
    await this.menu('research', LEARN_TREBUCHET);
    await this.past(4);
    await this.buy(TREBUCHET);
    await this.choose(TREBUCHET);
    await this.past(5, shoot);
    await this.buy(MAGIC_TOWER);
    await this.past(6);
    await this.menu('magic', RAIN);
    await this.past(7);
    await this.menu('magic', 'learn');
    await this.past(8);
    await this.menu('magic', STORM);
    await this.past(9);
    return this.finish(3, LAST);
  }
}

(async () => {
  await new Promise((resolve) => { server.listen(0, '127.0.0.1', resolve); });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
  const pass = async (name, options, three, touch) => {
    const began = Date.now();
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); });
    const pupil = new Pupil(page, name, three, touch);
    await page.goto(`http://127.0.0.1:${server.address().port}/web/menu.html?plain`);
    await page.setInputFiles('#folder', path.resolve(cpr));
    await page.setInputFiles('#exe', path.resolve(exe));
    if (three) await page.setInputFiles('#graphics', path.resolve(graphics));
    await page.setInputFiles('#sound', path.resolve(sound));
    await page.waitForFunction(() => /loaded/.test(document.getElementById('status').textContent) && /Sound/.test(document.getElementById('kept').textContent));
    assert.equal(await page.locator('#lessons button').count(), 3);
    await pupil.press('#lessons button >> nth=0');
    await pupil.picture('menu').catch(() => {});
    await pupil.press('#brief #start');
    await page.waitForURL(/index\.html\?tutorial=1$/);
    const steps = [await pupil.first(), await pupil.second(), await pupil.third()];
    assert.deepEqual(errors, []);
    await context.close();
    console.log(`${name}: three tutorials to their end cards, hints in ${steps.join('/')} steps, ${pupil.clips} clips, no page error, `
      + `${Math.round((Date.now() - began) / 1000)} s.${pupil.noZeppelin ? ' Tutorial 2 ended at step 8 by razing the palace: no zeppelin in this version.' : ''}`);
  };
  try {
    const results = await Promise.allSettled([
      pass('picture', { viewport: { width: 1000, height: 700 } }, true, false),
      pass('map', { viewport: { width: 412, height: 839 }, hasTouch: true, isMobile: true }, false, true),
    ]);
    for (const r of results) if (r.status === 'rejected') throw r.reason;
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(`FAIL ${e.message}`); process.exit(1); });
