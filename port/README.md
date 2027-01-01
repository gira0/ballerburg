# Ballerburg port

TypeScript port (stack: `notes/P8.1-stack-choice.md`, licence boundary: `notes/P8.0-clean-room-licence.md`).
No game data is committed; assets come from your own copy of the game.

```sh
cd port
npm ci
npm test          # needs no game files: replays tools_src/golden/shots.json
npm run assets    # needs extracted/ (./setup.sh), Python with Pillow and, for the videos, ffmpeg; writes ../extracted_out/port/
```

## Private test site on Cloudflare Workers

The site holds your copy of the game, so it is behind a password (`site/worker.js`, HTTP Basic Auth, any user name).

```sh
npm run bundle && npm run site                   # writes ../extracted_out/site
cd ../extracted_out/site
npx wrangler login
npx wrangler deploy --name <name>                # answers 503 until the password is set
npx wrangler secret put SITE_PASSWORD --name <name>   # takes effect at once
```

Each game file is uploaded on its own and the page fetches it when it needs it (P8.7f), so a visit does not download
everything.

The same Worker runs the network relay as a Durable Object at `/relay` (`site/relay.js`). Check it with
`SITE_PASSWORD=… node scripts/hosted-relay-check.mjs https://<the site>`.

To play with somebody, open `web/lan.html` on the site, press "Invite a friend" and send the link. The friend needs the
site's password.

`site/wrangler.jsonc` sets `run_worker_first`, so the password is checked before any file. Without that setting the
files are served **without a password**; `test/siteWorker.test.ts` checks it. Every fetch therefore runs the Worker and
counts as one request of the free plan. Once the day's requests are used up, the site answers 429 and serves nothing.

What exists:

- `src/shotPhysics.ts`: the integer flight model of `notes/P7.2-shot-physics.md`. `src/collision.ts` is the collision test
  (0x4019b0, `notes/P8.3ab-collision-walk-capture.md`) that ends a flight, `src/sim/balls.ts` flies all balls of a match,
  with the thrust and spiral of the rockets (types 0x30 and 0x33), and `src/sim/impacts.ts` does the damage.
- `src/levelView.ts` and `web/index.html`: draw one level (`notes/P8.5a-browser-level-view.md`). `npm run build` writes `dist/web/`; serve `dist/` over HTTP. Colours are placeholders, no game art.
- `src/play.ts` and the match panel of `web/index.html`: a match against a CPU castle with turns, weapons, buy menu,
  round end and restart (placeholder economy; `notes/P8.5e-browser-match.md`). `node scripts/play-smoke.cjs`
  plays one to a palace removal headless, given your own `extracted_out/port/cpr` and `Ballerburg.exe`.
- `src/render/matchScene.ts`, `src/ui/`: the same match in 3D, once you also choose the installed game's `Graphics` folder
  (`notes/P8.4fa-3d-match.md`). `scripts/match3d-check.cjs` plays one headless with mouse and touch.
  `scripts/menus-check.cjs` does the same for the magic and research menus (`notes/P8.3rd-magic-and-research-menus.md`).
- `src/castleLayout.ts`: the game's own castles in that match, from `castle_layouts.json`, which `npm run assets` writes
  (`notes/P8.5ef-real-castle-layouts.md`). Without the file the match uses placeholder castles.
- `src/sounds.ts`, `src/soundPlayer.ts`: effects and music of the match, from your own cpr folder, `Ballerburg.exe` and the disc's
  `Sound` folder (`notes/P8.4b-match-sounds.md`). `node scripts/sound-check.cjs` checks them headless.
- `src/talkingHead.ts`, `src/ui/headView.ts`: the advisor's film in the compass while a line runs (`notes/P8.4j-talking-heads.md`);
  `node scripts/talking-head-check.cjs` checks it headless.
- `src/speech.ts`, `src/speechMatch.ts`, `src/speechPlayer.ts`: the cannonball carriers' comments on hits and losses, their hints,
  comparisons and idle chatter, from the same folder and EXE (`notes/P8.4c-match-speech.md`, `notes/P8.4d-match-speech-periodic.md`).
  `src/speechCampaign.ts` has the lines of the missions, the Genie and the Magier, `src/researchSpending.ts` what the comparisons of
  research look at (`notes/P8.4da-campaign-and-comparison-lines.md`); `node scripts/mission-speech-check.mjs` plays all missions for them.
  `node scripts/speech-check.cjs` checks them headless.
- `scripts/level-picker-check.cjs`: chooses every level in the page headless and compares the files read, the picture, one
  shot and the castle cells with your own folder (`notes/P8.7ad-level-picker-headless.md`). Same arguments as `play-smoke.cjs`.
- `src/sim/zeppelin.ts`, `src/flightControls.ts`: the zeppelin in the match and on the page
  (`notes/P8.3pg-zeppelin-and-flying-hits.md`). `scripts/zeppelin-check.cjs` flies and bombs with one headless, with mouse and
  touch, in 3D and on the map. Same arguments as `match3d-check.cjs`.
- `scripts/speed-report.mjs`: time per tick, scene build time, draw calls and triangles on a small and a large level with
  2 and 4 castles, with limits on the counts (`notes/P8.7d-speed.md`).
- `src/settings.ts`, `src/ui/optionsPanel.ts`, `web/options.html`: volumes, picture detail and keys, kept in the browser, also as a box
  over the match pages (`notes/P8.5i-options-page.md`). `node scripts/options-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe>`
  checks them headless.
- `src/touch.ts` and the touch bar of the page: aim, fire and buy on a phone (`notes/P8.7b-touch-controls.md`).
  `scripts/touch-check.cjs` plays with emulated touch input. Same arguments as `play-smoke.cjs`.
- `web/menu.html`, `src/campaign/`: players, the 32 missions and the free play. Start opens the battle page with the chosen level;
  a won mission opens the next one (`notes/P8.5fa-play-missions-and-modes.md`). `scripts/level-start-check.cjs` starts every
  mission and mode from the menu headless. Same arguments as `play-smoke.cjs`.
- `src/campaign/hotSeat.ts`, `src/ui/turnBox.ts`: HotSeat, two people taking turns on one device, from the menu
  (`notes/P8.5h-hotseat-page.md`). `node scripts/hotseat-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder>`
  plays a match headless to its end.
- `test/scriptedPlayer.ts`, `scripts/play-levels-check.mjs`: a scripted player that plays the missions and the free-play modes
  to their end, each twice with equal states (`notes/P8.5j-scripted-player.md`). `--part 0/4` splits the work.
- `src/campaign/tutorial.ts`, `src/campaign/tutorialPage.ts`: the three tutorials, from the menu, with the tasks, help cards and hints of
  your own files (`notes/P8.5g-tutorials.md`). `node scripts/tutorial-check.cjs <cpr folder> <Graphics folder> <Ballerburg.exe> <Sound folder>`
  plays all three headless to their end cards.
- `src/videos.ts`, `src/videoPlayer.ts`: the intro, the weapon clips at the start of a mission and the film at the end of a
  campaign, from `extracted_out/port/videos`, which `npm run assets` writes with ffmpeg (`notes/P8.4g-videos.md`).
  `node scripts/video-check.cjs ../extracted_out/port/videos` checks them headless.
- `src/fileShelf.ts`: the menu and the battle page keep the chosen game files in the browser's own storage, so they are chosen
  once (`notes/P8.5fd-keep-picked-files.md`). `scripts/keep-files-check.cjs` checks it headless.
- `src/assetIndex.ts`, `src/assetsCli.ts`: run our Python extractors and write `assets.json`, an index
  of the decoded images by archive name. Level file names are shifted by one step (`notes/P2.4e-pln-tre-size-mismatch.md`).
- `web/sw.js`, `web/app.webmanifest`: the pages can be installed and start without network after one visit (localhost or
  https; `notes/P8.7c-offline-package.md`, `scripts/offline-check.cjs`). `npm run package` writes `dist/ballerburg-port.zip`
  with the page, the relay and start commands and no game data; `scripts/package-check.mjs ../extracted` proves that.
- `server/`, `src/net/` and `web/lan.html`: a network match of 2 to 4 players in lockstep over a relay that also serves
  the page (`docs/spec/network.md`), with chat; realm and team chosen in the lobby, and every order by
  mouse or touch; running matches are kept over a relay restart. `node dist/server/main.js`
  after `npm run build`. `scripts/lan-match-check.mjs`
  checks all levels, `scripts/lan-smoke.cjs <cpr folder> <Ballerburg.exe>` plays a match in two browser tabs.
