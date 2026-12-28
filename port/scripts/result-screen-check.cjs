// Headless check of the game's result screen on the match page (P8.4r): wins one level, then walks through the won picture, the statistics with their six graphs and the medals.
// Usage (after `npm run build`):
//   node scripts/result-screen-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]
// The pictures show game art: they are only written when a folder is given; never commit or share them.
// Needs Playwright (see play-smoke.cjs).
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const [cpr, graphics, exe, pictures] = process.argv.slice(2);
if (!exe) {
  console.error('usage: node scripts/result-screen-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> [folder for pictures]');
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
  const page = await browser.newPage({ viewport: { width: 1000, height: 750 } });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' || /result screen/.test(m.text())) errors.push(m.text()); });
  // A player, so that the round has someone to give medals to.
  await page.addInitScript(() => {
    if (!localStorage.getItem('ballerburg.profiles.v1')) {
      localStorage.setItem('ballerburg.profiles.v1', JSON.stringify({ list: [{ name: 'Tester', mask: 0, best: {} }], active: 0 }));
    }
  });
  await page.goto(`http://127.0.0.1:${server.address().port}/web/index.html?mission=1_1`);
  await page.setInputFiles('#folder', path.resolve(cpr));
  await page.waitForFunction(() => /^Level\d+: /.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.setInputFiles('#graphics', path.resolve(graphics));
  await page.setInputFiles('#exe', path.resolve(exe));
  await page.waitForFunction(() => /in 3D\. Start|No 3D/.test(document.getElementById('status').textContent), null, { timeout: 60000 });
  await page.evaluate(() => window.ballerburgPlay.hold());
  await page.evaluate(() => window.ballerburgPlay.start());
  // Some ticks of history, then the finished big weapon wins the mission for the player.
  await page.evaluate(async () => {
    const play = window.ballerburgPlay;
    for (let i = 0; i < 20; i++) play.run(100);
    const { superweaponFinished } = await import('../src/sim/round.js');
    superweaponFinished(play.game().match.sim, 0);
    play.redraw();
  });
  assert(await page.evaluate(() => window.ballerburgPlay.game().match.sim.over), 'the match did not end');
  const screen = page.locator('#resultScreen');
  await screen.waitFor({ timeout: 30000 });
  const snap = async (name) => { if (pictures) await screen.screenshot({ path: path.join(pictures, `${name}.png`) }); };
  const phase = () => screen.getAttribute('data-phase');
  const click = async (x, y) => {
    const box = await screen.boundingBox();
    await page.mouse.click(box.x + x * box.width / 800, box.y + y * box.height / 600);
    await page.waitForTimeout(150);
  };
  /** Share of the canvas that differs from black. */
  const lit = () => page.$eval('#resultScreen', (c) => {
    const { data } = c.getContext('2d').getImageData(0, 0, 800, 600);
    let n = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 30) n++;
    return n / (800 * 600);
  });
  await page.waitForTimeout(2500);
  assert(await phase() === 'picture', `first phase ${await phase()}`);
  assert(await lit() > 0.5, 'the won picture is dark');
  await snap('won');
  await click(400, 300);
  assert(await phase() === 'table', `after a click: ${await phase()}`);
  await snap('table');
  const tabs = [89, 214, 339, 464, 589, 714];
  const frames = new Set();
  for (const [i, x] of tabs.entries()) {
    await click(x, 346);
    frames.add(await page.$eval('#resultScreen', (c) => c.toDataURL()));
    await snap(`graph${i + 1}`);
  }
  assert(frames.size === 6, `six graphs, ${frames.size} different pictures`);
  console.log(await screen.textContent());
  await click(405, 552); // Nochmal
  assert(await phase() === 'medals', `after Nochmal: ${await phase()}`);
  await snap('medals');
  await click(400, 300);
  assert(await screen.count() === 0, 'the screen stays');
  assert(await page.evaluate(() => !window.ballerburgPlay.game().match.sim.over), 'Nochmal did not start again');
  assert(errors.length === 0, errors.join('\n'));
  console.log('result screen: won picture, table, six graphs, medals, again. OK');
  await browser.close();
  server.close();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
