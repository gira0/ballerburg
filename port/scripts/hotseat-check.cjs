// Headless check of HotSeat (P8.5h): two people on one device, from the menu to the end of a match.
// Usage, after `npm run build`:
//   node scripts/hotseat-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder> [folder for pictures]
// Adds two players in the menu, starts a Schnellspiel, and passes the turns with real mouse and keys: the box, the clock, the
// 3D view, the game's battle screen and the orders must follow the side on turn, and nobody may comment. Then a script fires
// for both until the match ends. The pictures show game art: they are only written when a folder is given; never commit them.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, sound, pictures] = process.argv.slice(2);
if (!sound) throw new Error('usage: hotseat-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder> [folder for pictures]');
const dist = path.join(__dirname, '..', 'dist');
const server = http.createServer((req, res) => {
  const file = path.join(dist, path.normalize(new URL(req.url, 'http://x').pathname));
  fs.readFile(file, (err, body) => {
    res.writeHead(err ? 404 : 200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(err ? '' : body);
  });
});

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  const page = await browser.newPage({ viewport: { width: 1100, height: 830 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/GPU stall/.test(m.text())) errors.push(m.text()); });
  const picture = async (name) => {
    if (!pictures) return;
    await page.evaluate(() => window.ballerburgPlay.stage().draw(0));
    await page.screenshot({ path: path.join(pictures, `${name}.png`) });
  };

  // The menu: HotSeat needs two different players.
  await page.goto(`http://127.0.0.1:${server.address().port}/web/menu.html`);
  assert.equal(await page.isVisible('#hotseat button'), false);
  for (const name of ['Ada', 'Bo']) {
    await page.fill('#name', name);
    await page.click('#new-profile button');
  }
  await page.selectOption('#seat1', { label: 'Ada' });
  assert.equal(await page.$eval('#seat2', (s) => s.selectedOptions[0].text), 'Bo', 'the other player takes the other place');
  await page.selectOption('#seatMap', '1');
  // The options of own rules (P8.5ha): the second player's money, then a start by them; back to the menu after.
  await page.click('#hotseat summary');
  assert.equal(await page.isVisible('#hotseat [data-player="0"] [data-field="money"]'), true);
  assert.equal(await page.isVisible('#hotseat [data-field="queen"]'), false);
  await page.selectOption('#hotseat [data-player="1"] [data-field="money"]', '6');
  await page.click('#hotseat button:text("Own rules")');
  await page.click('#brief #start');
  await page.waitForURL(/index\.html\?hotseat=/);
  const chosen = new URL(page.url()).searchParams;
  assert.match(chosen.get('rulePlayers'), /^0-\d-0-2\.0-\d-1-6$/, `the players of own rules: ${page.url()}`);
  await page.goto(`http://127.0.0.1:${server.address().port}/web/menu.html`);
  await page.selectOption('#seat1', { label: 'Ada' });
  await page.selectOption('#seatMap', '1');
  await page.click('#hotseat button:text("Schnellspiel")');
  await page.click('#brief #start');
  await page.waitForURL(/index\.html\?hotseat=1&players=0_1&map=1$/);

  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction(() => /Shot tables read/.test(document.getElementById('status').textContent));
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#sound [data-sound="folder"]', path.resolve(sound));
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /in 3D\. Start/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.click('#start');

  const look = () => page.evaluate(() => {
    const play = window.ballerburgPlay, game = play.game(), { camera, controls } = play.stage();
    const { sim, turn } = game.match;
    return {
      tick: sim.clock, me: game.me, onTurn: turn.current, box: document.getElementById('turnBox').open, name: document.getElementById('turnName').textContent,
      controls: controls.side, eye: camera.eye().map(Math.round), view: play.stage().views.name, hud: document.body.classList.contains('hud'),
      texts: [...document.querySelectorAll('.gamehud .top > canvas.line, .gamehud .bottom > canvas.line')].map((c) => c.textContent), golds: sim.castles.map((c) => c.wealth.gold), taxes: sim.castles.map((c) => c.tax),
      launches: game.fired, log: play.log(), spoken: play.sounds.speech.spoken.length,
    };
  });
  // The pictures are drawn on demand here, so the camera does not glide.
  await page.evaluate(() => { window.ballerburgPlay.stage().still = true; });
  const start = async () => {
    await page.waitForFunction(() => !document.getElementById('turnStart').disabled);
    await page.click('#turnStart');
  };

  // The first box: the clock stands still, Escape and an early key press do not open the turn.
  let s = await look();
  assert.deepEqual([s.box, s.name, s.tick, s.me, s.hud], [true, 'It is your turn, Ada.', 0, 0, true]);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Space');
  await page.evaluate(() => window.ballerburgPlay.run(100));
  s = await look();
  assert.deepEqual([s.box, s.tick], [true, 0]);
  await picture('box');
  await start();
  await page.click('.gamehud [data-hud="taxDown"]');
  s = await look();
  assert.deepEqual([s.box, s.taxes], [false, [25, 30]], 'an order of the first player');
  const first = s;

  // To the end of the turn, from a weapon view.
  await page.evaluate(() => window.ballerburgPlay.stage().views.weapon(window.ballerburgPlay.weapons()[0].slot));
  assert.equal((await look()).view, 'weapon');
  await page.evaluate(() => window.ballerburgPlay.run(1000));
  s = await look();
  assert.deepEqual([s.tick, s.box, s.name, s.me, s.onTurn, s.controls], [481, true, 'It is your turn, Bo.', 1, 1, 1]);
  assert.notDeepEqual(s.eye, first.eye, 'the camera goes to the other castle');
  assert.equal(s.view, 'castle', 'the second player begins at the own castle');
  // A fire key held over the change neither fires nor presses Start.
  await page.keyboard.down('Space');
  await page.waitForTimeout(300);
  await page.keyboard.up('Space');
  s = await look();
  assert.deepEqual([s.box, s.tick, s.launches], [true, 481, [0, 0]]);
  assert.ok(Math.abs((await page.locator('#stage').boundingBox()).y) < 2, 'the key has scrolled the page');
  // Once Start is free, the key works.
  await page.waitForFunction(() => document.activeElement?.id === 'turnStart');
  await page.keyboard.press('Space');
  s = await look();
  assert.equal(s.box, false);
  await page.click('.gamehud [data-hud="taxUp"]');
  s = await look();
  assert.deepEqual(s.taxes, [25, 35], 'an order of the second player');
  assert.ok(s.texts.includes(`${s.golds[1]} (35%)`), `the top bar shows the gold and tax of the second player: ${s.texts.join('; ')}`);
  assert.ok(s.texts.some((t) => /^Bo: \d+ s$/.test(t)), `the info line shows whose turn it is: ${s.texts.join('; ')}`);
  await picture('second');
  // The original's keys work for the player on turn as well.
  await page.keyboard.press('NumpadAdd');
  await page.keyboard.press('Digit1');
  s = await look();
  assert.deepEqual([s.taxes, s.view], [[25, 40], 'weapon'], 'the keys act for the second player');
  // The page's own clock runs between two boxes.
  await page.waitForFunction((t) => window.ballerburgPlay.state().tick > t, s.tick);

  // Both fire at the other's palace until one is out.
  const end = await page.evaluate(() => {
    const play = window.ballerburgPlay;
    const sides = [];
    while (!play.state().over && play.state().tick < 60000) {
      const box = document.getElementById('turnStart');
      if (play.game().handover) {
        box.disabled = false;
        play.takeTurn();
        sides.push(play.game().me);
      }
      for (const w of play.weapons()) {
        if (w.refusal !== undefined) continue;
        play.aimAtCpu(w.slot);
        play.fire(w.slot);
      }
      play.run(16);
    }
    return { ...play.state(), sides, status: document.getElementById('status').textContent, box: document.getElementById('turnBox').open };
  });
  assert.equal(end.over, true);
  assert.match(end.status, /^Round over\. (Ada|Bo) has (won|lost)\.$/);
  assert.equal(end.box, false, 'no box after the end');
  // The multiplayer records hold the names of the two people.
  const holders = await page.evaluate(() => {
    const records = JSON.parse(localStorage.getItem('ballerburg.records.v1'));
    return [records.lists[0].flatMap((e) => e.holders), records.lists[1].flatMap((e) => e.holders.map((h) => h.name)).filter(Boolean)];
  });
  assert.equal(holders[0].length, 0, 'a HotSeat match sets no single player record');
  // When the side on turn is beaten nobody has won (P7.7), so no record is set.
  assert.deepEqual([...new Set(holders[1])].sort(), / has won\.$/.test(end.result) ? ['Ada', 'Bo'] : []);
  // The second player shoots first here and can win at once; the first one shoots in the turn after that.
  assert.ok(end.fired[1] > 0 && (end.sides.length < 2 || end.fired[0] > 0), `who had a turn has fired: ${JSON.stringify(end)}`);
  end.sides.forEach((side, i) => assert.equal(side, i % 2, 'the sides alternate'));
  assert.match(await page.textContent('#score'), /Ada.*Bo|Bo.*Ada/s);
  s = await look();
  assert.ok(s.log.some((l) => /^(Ada|Bo) hit (Ada|Bo)'s castle/.test(l)), s.log.join('\n'));
  assert.equal(s.spoken, 0, 'nobody comments in HotSeat');
  await page.evaluate(() => window.ballerburgPlay.start());
  s = await look();
  assert.deepEqual([s.box, s.tick, s.me], [true, 0, 0], 'a restart begins with the first player');
  assert.deepEqual(errors, []);
  console.log(`own rules start ok; hotseat ok: ${end.sides.length + 2} turns, ${end.fired.join('/')} shots, ${end.tick} ticks. ${end.result}`);
  await browser.close();
  server.close();
})().catch((e) => { console.error(e); process.exit(1); });
