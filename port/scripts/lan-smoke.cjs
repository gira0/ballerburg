// Headless test of the network match in the browser (P8.6ab): starts the relay with fast turns, opens the page in two
// tabs, loads the user's own converted folder and Ballerburg.exe in each, has one create a room and the other join it
// from the room list. Both choose a realm and a team in the lobby. Then each gives every kind of order with the page's own
// controls, the first with the mouse and the second with a finger on a phone's screen (P8.6ai): a building on a chosen
// place, one bought at once, one torn down, tax, automatic repair, a research, a spell, gold for the other castle, a
// shot. At last both attack until the room's half hour is over (their masons mend the castles for longer than that), and
// the states must be equal; lan-rejoin-check.cjs plays until a castle falls. Also checks that a third tab with another level is
// refused. Prints only counts and results.
// With the game's Graphics folder the first tab also shows the match in 3D (P8.6af): the run checks that castles and
// shots are drawn, that sounds start, and that the game's battle screen shows and gives orders. A screenshot then shows game art: never commit or share it.
// Usage (after `npm run build`):
//   node scripts/lan-smoke.cjs <extracted_out/port/cpr> <Ballerburg.exe> [Graphics folder] [screenshot.png]
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const rest = process.argv.slice(2);
const [cprDir, exePath] = rest;
const graphics = rest.slice(2).find((a) => !a.endsWith('.png'));
const shot = rest.slice(2).find((a) => a.endsWith('.png'));
if (!cprDir || !exePath) {
  console.error('usage: node scripts/lan-smoke.cjs <cpr folder> <Ballerburg.exe> [Graphics folder] [screenshot.png]');
  process.exit(2);
}

const TREASURY = 24, GENIUS = 26, MAGIC_TOWER = 27, MASON = 20, FARM = 18;
const assert = (ok, message) => { if (!ok) throw new Error(message); };

/** What a tab's match says about one castle. */
const castleIn = (page, side) => page.evaluate((s) => {
  const { sim } = window.ballerburgLan.game().match, c = sim.castles[s];
  return {
    clock: sim.clock, tax: c.tax, gold: c.wealth.gold, account: c.wealth.account, keep: c.autoRepair.keep, queen: sim.magic.players[s].queen, team: c.team, researching: c.researching,
    built: c.cells.filter((k) => k && !k.construction).map((k) => k.type),
    standing: c.cells.filter(Boolean).map((k) => ({ type: k.type, b: k.b, c: k.c })),
    known: sim.magic.players[s].magician.known,
    spells: sim.magic.players[s].magician.spell,
  };
}, side);

/** Waits until the castle, as the tab `page` sees it, passes a test. */
async function until(page, side, what, test, ms = 40000) {
  const end = Date.now() + ms;
  for (;;) {
    const c = await castleIn(page, side);
    if (test(c)) return c;
    if (Date.now() > end) throw new Error(`castle ${side}: ${what} did not come; status "${await page.textContent('#status')}"`);
    await page.waitForTimeout(50);
  }
}

/** Every kind of order of one player, given with the page's controls and looked at in the other player's tab. */
async function giveOrders({ page, touch, seat }, other) {
  const pause = () => (touch ? page.waitForTimeout(150) : undefined); // a tap's click comes a little later
  const press = async (selector) => {
    await (touch ? page.tap(selector) : page.click(selector));
    await pause();
  };
  const plan = async (b, c, size = 1) => {
    await page.evaluate(() => document.getElementById('plan').scrollIntoView({ block: 'end' }));
    const box = await page.locator('#plan').boundingBox();
    const grid = await page.evaluate(async () => {
      const { GRID_COLS, GRID_ROWS } = await import('../src/removal.js');
      return [GRID_ROWS, GRID_COLS];
    });
    const x = box.x + box.width * (b + size / 2) / grid[0], y = box.y + box.height * (c + size / 2) / grid[1];
    await (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
    await pause();
  };
  /** Presses until the status line does not refuse: the builders sleep at night and gold can be short for a moment. */
  const insist = async (act) => {
    const end = Date.now() + 90000;
    for (;;) {
      await act();
      const text = await page.textContent('#status');
      if (!/^Cannot/.test(text)) return;
      if (Date.now() > end) throw new Error(`refused: ${text}`);
      await page.waitForTimeout(100);
    }
  };
  const seen = (what, test) => until(other.page, seat, what, test).catch(async (err) => {
    throw new Error(`${err.message}; own status "${await page.textContent('#status')}", clock ${(await castleIn(page, seat)).clock}, `
      + `own castle ${JSON.stringify((await castleIn(page, seat)).standing.filter((k) => k.type > 11))}`);
  });
  /** A free place for a building, the one farthest from the palace, so that it is not what the page would choose. */
  const farPlace = (type) => page.evaluate(async (t) => {
    const { fits } = await import('../src/sim/orders.js');
    const { footprint } = await import('../src/removal.js');
    const game = window.ballerburgLan.game(), castle = game.match.sim.castles[game.me];
    const palace = castle.cells.find((k) => k?.type === 29);
    let best;
    for (let b = 0; b < 40; b++) {
      for (let c = 0; c < 40; c++) {
        const far = Math.hypot(b - palace.b, c - palace.c);
        if (fits(castle, t, b, c) && far > (best?.far ?? -1)) best = { b, c, far, size: footprint(t) };
      }
    }
    return best;
  }, type);

  const done = {};
  // Buildings on chosen places.
  for (const type of [TREASURY, GENIUS, MAGIC_TOWER]) {
    const at = await farPlace(type);
    assert(at, `no place for type ${type}`);
    await page.selectOption('#buy', String(type));
    await press('#placeBtn');
    await insist(async () => {
      await plan(at.b, at.c, at.size);
      if (touch) await press('#confirmBtn'); // a finger only chooses, a mouse click builds
    });
    if (touch) await press('#cancelBtn'); // with a mouse, placing ends with the click
    await seen(`type ${type} at ${at.b},${at.c}`, (c) => c.standing.some((k) => k.type === type && k.b === at.b && k.c === at.c));
  }
  done.placed = 3;
  // One bought on the place the page chooses, then torn down.
  const farms = (c) => c.standing.filter((k) => k.type === FARM);
  const before = farms(await castleIn(page, seat));
  await page.selectOption('#buy', String(FARM));
  await insist(() => press('#buyBtn'));
  const farm = farms(await seen('the farm', (c) => farms(c).length > before.length))
    .find((k) => !before.some((o) => o.b === k.b && o.c === k.c));
  await plan(farm.b, farm.c);
  await press('#tearBtn');
  assert(await page.textContent('#tearBtn') === 'Really?', 'tearing down does not ask');
  await press('#tearBtn');
  await seen('the farm gone', (c) => !farms(c).some((k) => k.b === farm.b && k.c === farm.c));
  done.tornDown = 1;
  // Tax, twice in a row: the second press counts from the first, though that has not come back from the relay yet.
  const { tax } = await castleIn(page, seat);
  await press('#taxUp');
  await press('#taxUp');
  await seen('the tax', (c) => c.tax === tax + 10);
  done.tax = tax + 10;
  // Automatic repair needs a finished Steinmetz.
  await page.selectOption('#buy', String(MASON));
  await insist(() => press('#buyBtn'));
  await seen('the Steinmetz', (c) => c.built.includes(MASON));
  const { keep } = await castleIn(page, seat);
  await press('#autoRepairBtn');
  await press('[data-repair="gold+"]');
  await seen('the gold reserve', (c) => c.keep === keep + 1);
  await press('#autoRepairBtn');
  done.autoRepair = true;
  // A research.
  await seen('the Universalgenie', (c) => c.built.includes(GENIUS));
  await press('#researchBtn');
  await insist(() => press('#research .rows button:enabled'));
  await seen('the research', (c) => c.researching !== 0);
  done.research = await page.textContent('#status');
  await page.locator('#research').getByText('Close').click();
  // A spell: learnt, then cast.
  await seen('the Magierturm', (c) => c.built.includes(MAGIC_TOWER));
  await press('#magicBtn');
  const { known, spells } = await castleIn(page, seat);
  if (known === 0) {
    await insist(() => press('#magic .rows button:enabled'));
    await seen('a learnt spell', (c) => c.known !== 0);
  }
  await page.waitForSelector('#magic .rows button:enabled');
  await insist(() => press('#magic .rows button:enabled'));
  await seen('the spell', (c) => c.spells !== spells);
  done.spell = await page.textContent('#status');
  await page.locator('#magic').getByText('Close').click();
  // Gold for the other castle.
  const had = await castleIn(page, 1 - seat);
  await insist(() => press('#giveBtn'));
  await until(page, 1 - seat, 'the gold', (c) => c.gold + c.account >= had.gold + had.account + 900);
  done.gold = await page.textContent('#status');
  // Aim and fire.
  const aim = await page.evaluate(() => window.ballerburgLan.ui.aim.heading);
  await press('#aimPad [data-step="left"]');
  assert(aim !== await page.evaluate(() => window.ballerburgLan.ui.aim.heading), 'the aim pad does not turn');
  await insist(() => press('#fire'));
  done.fired = true;
  return done;
}

(async () => {
  const dist = path.resolve(__dirname, '..', 'dist');
  const { startRelay } = await import(pathToFileURL(`${dist}/server/relay.js`));
  const relay = await startRelay({ root: dist, turnMs: 2, pollMs: 2 });
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  const open = async (options) => {
    const page = await browser.newPage(options);
    page.setDefaultTimeout(15000);
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`http://127.0.0.1:${relay.port}/`);
    await page.setInputFiles('#folder', cprDir);
    await page.waitForFunction(() => !document.getElementById('level').disabled);
    await page.setInputFiles('#exe', exePath);
    await page.waitForFunction(() => !document.getElementById('create').disabled);
    return page;
  };
  try {
    const first = await open();
    if (graphics) {
      await first.setInputFiles('#graphics', graphics);
      await first.waitForFunction(() => /picture ready|still choose/.test(document.getElementById('graphicsNote').textContent), null, { timeout: 60000 });
    }
    await first.selectOption('#level', 'Level00');
    await first.selectOption('#gold', '10000');
    await first.selectOption('#minutes', '30');
    await first.click('#create');
    await first.waitForFunction(() => /1 of 2/.test(document.getElementById('status').textContent));

    const other = await open();
    await other.selectOption('#level', 'Level01');
    await other.click('#create'); // same room name, another level
    await other.waitForFunction(() => /Refused/.test(document.getElementById('status').textContent));
    const refusal = await other.textContent('#status');

    const second = await open({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 780 } });
    await second.click('#refresh');
    await second.click('#rooms button');
    const tabs = [first, second];
    // The lobby: realm, team, and nobody starts before both are ready.
    for (const page of tabs) await page.waitForFunction(() => document.querySelectorAll('#roster li').length === 2);
    await first.selectOption('#realm', '1');
    await first.click('#ready');
    await second.selectOption('#team', '0');
    await second.waitForFunction(() => document.getElementById('ready').disabled); // both in one team
    assert(await first.evaluate(() => window.ballerburgLan.state()) === null, 'the match started without the second player');
    await second.selectOption('#team', '3');
    await second.selectOption('#realm', '2');
    await second.waitForFunction(() => !document.getElementById('ready').disabled);
    await second.tap('#ready');
    for (const page of tabs) await page.waitForFunction(() => window.ballerburgLan.state() !== null);
    if (graphics) await first.waitForFunction(() => window.ballerburgLan.three() !== null, null, { timeout: 120000 });
    const sides = [await castleIn(second, 0), await castleIn(first, 1)].map(({ queen, team }) => ({ queen, team }));
    assert(sides[0].queen === 1 && sides[1].queen === 2 && sides[0].team !== sides[1].team, `lobby choices ${JSON.stringify(sides)}`);
    let screen;
    if (graphics) {
      // The game's battle screen gives orders too; then the plain panel is chosen.
      await first.waitForSelector('.gamehud', { state: 'visible' });
      const { tax } = await castleIn(first, 0);
      await first.click('[data-hud="taxUp"]');
      await until(second, 0, 'the tax of the battle screen', (c) => c.tax === tax + 5);
      if (shot) await first.screenshot({ path: shot.replace('.png', '-screen.png') });
      const edge = await first.locator('[data-hud="weaponView"]').boundingBox();
      await first.mouse.move(edge.x + 5, edge.y + edge.height / 2); // the panel slides in
      await first.waitForTimeout(600);
      await first.click('[data-hud="weaponView"]');
      await first.click('[data-hud="fire"]');
      await second.waitForFunction(() => window.ballerburgLan.game().fired[0] > 0, null, { timeout: 40000 });
      screen = await first.locator('.gamehud button').count();
      await first.click('[data-hud="options"]').catch(() => undefined);
      await first.click('#hudBtn');
      await first.waitForSelector('#plan', { state: 'visible' });
    }
    const players = tabs.map((page, seat) => ({ page, seat, touch: seat === 1 }));
    const orders = await Promise.all(players.map((p, seat) => giveOrders(p, players[1 - seat])));
    if (shot) await second.screenshot({ path: shot.replace('.png', '-phone.png'), fullPage: true });
    if (graphics) {
      // A ball is in the air for a short time only: wait for one in the page itself, frame by frame.
      await first.evaluate(() => window.ballerburgLan.attack());
      await first.waitForFunction(() => window.ballerburgLan.three().balls > 0, null, { timeout: 60000, polling: 'raf' });
      if (shot) await first.screenshot({ path: shot.replace('.png', '-flight.png') });
    }
    const seen = { balls: 1, impacts: 0, drawn: 0, sounds: 0 };
    const started = Date.now();
    let states;
    for (;;) {
      states = [];
      for (const page of tabs) {
        states.push(await page.evaluate(() => {
          window.ballerburgLan.attack();
          return window.ballerburgLan.state();
        }));
      }
      const picture = graphics && await first.evaluate(() => window.ballerburgLan.three());
      if (picture) {
        seen.balls = Math.max(seen.balls, picture.balls);
        seen.impacts = Math.max(seen.impacts, picture.impacts);
        seen.drawn = Math.max(seen.drawn, picture.shown.length);
        seen.sounds = Math.max(seen.sounds, picture.played);
      }
      if (states.every((s) => s.over) || states.some((s) => s.desync)) break;
      if (Date.now() - started > 600000) throw new Error(`not over after 10 minutes: ${JSON.stringify(states)}`);
      // Often: the match runs many times faster than at home, and an impact only shows for some ticks.
      await first.waitForTimeout(23);
    }
    if (shot) await first.screenshot({ path: shot, fullPage: true });
    const results = [];
    for (const page of tabs) results.push(await page.textContent('#result'));
    const same = states[0].hash === states[1].hash;
    console.log(JSON.stringify({
      refusal, sides, screen, orders, results, ticks: states.map((s) => s.tick), lost: states[0].lost, sameFinalHash: same, consoleErrors: errors, ...(graphics && { three: seen }),
    }, null, 2));
    const blank = graphics && (seen.drawn === 0 || seen.impacts === 0 || seen.sounds === 0);
    if (blank || !same || states.some((s) => s.desync) || errors.length > 0) process.exitCode = 1;
  } catch (err) {
    console.error(err.stack || String(err), errors);
    process.exitCode = 1;
  } finally {
    await browser.close();
    await relay.close();
  }
})();
