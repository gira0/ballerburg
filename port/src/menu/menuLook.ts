// Puts the game's own menus on the menu page once its files are there (P8.4h). Without them the plain page stays.

import type { Choice } from '../campaign/setup.js';
import { loadProfiles, type KeyValue } from '../campaign/profiles.js';
import { GameFiles } from '../render/gameFiles.js';
import type { PageVideos } from '../videoPlayer.js';
import { MenuArt } from './menuArt.js';
import { PAGE, type Effect, type Page } from './menuPages.js';
import { mountGameMenu, type GameMenu } from './menuScreen.js';

/** Set while the player prefers the plain page. */
const PLAIN = 'ballerburg.menu.plain';
/** Set once per browser session: the game asks for the player at its start only. */
const SEEN = 'ballerburg.menu.seen';

export interface LookPage {
  readonly folder: HTMLInputElement;
  readonly exe: HTMLInputElement;
  /** Gets the button that opens the game's menus. */
  readonly panel: HTMLElement;
  readonly videos: PageVideos;
  readonly store: KeyValue;
  start(choice: Choice): Promise<void>;
  open(href: string): Promise<void>;
  /** The players changed: draw the plain page again. */
  changed(): void;
}

export interface MenuLook { readonly menu: GameMenu | null }

export function mountMenuLook(page: LookPage): MenuLook {
  let menu: GameMenu | null = null;
  let round = 0;
  const button = document.createElement('button');
  button.type = 'button';
  button.id = 'gameMenuBtn';
  button.textContent = 'Menus of the game';
  button.hidden = true;
  page.panel.append(button);

  const wantsPlain = (): boolean => new URLSearchParams(location.search).has('plain') || sessionStorage.getItem(PLAIN) !== null;

  function show(): void {
    const profiles = loadProfiles(page.store);
    const first: Page = sessionStorage.getItem(SEEN) && profiles.list.length > 0 ? PAGE.main : PAGE.start;
    sessionStorage.setItem(SEEN, '1');
    menu?.show(profiles, first);
  }

  async function act(effect: Effect): Promise<string | void> {
    if (effect.kind === 'play') return page.start(effect.choice);
    if (effect.kind === 'open') return page.open(effect.href);
    if (effect.kind === 'movie') {
      return await page.videos.play(effect.clip) === 'missing' ? 'Choose the videos folder on the plain page to play this clip.' : undefined;
    }
    sessionStorage.setItem(PLAIN, '1'); // for this visit only
    menu?.hide();
    button.focus();
  }

  /** Reads the menus' fonts and words; the pictures follow page by page. */
  async function load(): Promise<void> {
    const mine = ++round;
    const files = new GameFiles();
    await files.add([...page.folder.files ?? []].map((f) => (
      { path: f.webkitRelativePath || f.name, read: async () => new Uint8Array(await f.arrayBuffer()) })));
    const art = await MenuArt.load(files);
    if (mine !== round) return;
    menu ??= mountGameMenu(art, { store: page.store, act, changed: page.changed });
    show();
  }

  function picked(): void {
    const names = [...page.folder.files ?? []].map((f) => f.name);
    button.hidden = !menu && !names.includes('manifest.json');
    // The program is needed to play, so the page with the file buttons stays until it is chosen as well.
    if (button.hidden || menu?.shown || wantsPlain() || !page.exe.files?.length) return;
    load().catch((e: Error) => { console.info(`menus of the game: ${e.message}`); });
  }

  button.addEventListener('click', () => {
    sessionStorage.removeItem(PLAIN);
    if (menu) show();
    else load().catch((e: Error) => { button.textContent = `Menus of the game: ${e.message}`; });
  });
  page.folder.addEventListener('change', picked);
  page.exe.addEventListener('change', picked);
  const again = (): void => { if (menu?.shown) menu.update(loadProfiles(page.store)); };
  window.addEventListener('storage', again);
  window.addEventListener('pageshow', (e) => { if (e.persisted) again(); });
  return { get menu() { return menu; } };
}
