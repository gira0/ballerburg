// Two browsers against a hosted site or `wrangler dev` (P8.6al): one invites, the other opens the link; both load the
// game from the site, get ready and see the match in 3D with equal hashes. Usage, after `npm run build`:
//   SITE_PASSWORD=… node scripts/invite-check.cjs <address> [screenshot.png]
// A screenshot shows game art: never commit or share it.
const { chromium } = require('playwright');

const [site, shot] = process.argv.slice(2);
const password = process.env.SITE_PASSWORD;
if (!site || !password) { console.error('usage: SITE_PASSWORD=… node scripts/invite-check.cjs <address> [screenshot.png]'); process.exit(2); }
const assert = (ok, message) => { if (!ok) throw new Error(message); };

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const errors = [];
  const open = async (url) => {
    const context = await browser.newContext({ httpCredentials: { username: 'check', password }, viewport: { width: 1280, height: 900 } });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(url);
    return page;
  };
  try {
    const host = await open(`${site.replace(/\/$/, '')}/web/lan.html`);
    await host.waitForSelector('#invite:not([disabled])', { timeout: 60000 });
    assert(!(await host.isVisible('#folder')), 'the hosted page still asks for folders');
    await host.click('#invite');
    const link = await host.inputValue('#link');
    const guest = await open(link);
    for (const page of [host, guest]) await page.click('#ready:not([disabled])', { timeout: 60000 });
    for (const page of [host, guest]) await page.waitForFunction(() => window.ballerburgLan.three() !== null, null, { timeout: 90000 });
    await host.waitForTimeout(4000);
    const states = await Promise.all([host, guest].map((p) => p.evaluate(() => window.ballerburgLan.state())));
    assert(states.every((s) => s.tick > 0 && !s.desync), `no match: ${JSON.stringify(states)}`);
    assert(states[0].seat !== states[1].seat, 'both have one seat');
    assert(!(await host.isVisible('#setup')), 'the setup is still shown in the match');
    if (shot) await guest.screenshot({ path: shot });
    assert(errors.length === 0, errors.join('\n'));
    console.log(`ok: invited by link, both in 3D, ticks ${states.map((s) => s.tick).join(' and ')}, battle screen ${await guest.evaluate(() => document.body.classList.contains('hud'))}`);
  } finally {
    await browser.close();
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
