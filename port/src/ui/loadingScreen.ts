// The game's loading screen over a page of the hosted site until the page has what it shows (P8.7f). Picture and places
// are the original's (0x43e050) at 1024x768: the menu's background, the game's window with a picture of the level, the
// glow, the bronze plate and "Lädt...". The pictures are the player's own; until the first ones are there it is black.
import { loadingFiles } from '../hostedBundle.js';
import { FONTS, GameFont } from '../render/gameFont.js';
import { GameFiles } from '../render/gameFiles.js';
import { decodeImage } from '../render/texFile.js';
import { canvasOf, pictureOf, stoneWindow, type Picture } from './hudText.js';

/** The level pictures, by the number of the map; the tutorials have the last three. */
const LEVELS = ['ga01', 'ga02', 'ga03', 'ga04', 'ga05', 'ga06', 'a01', 'wi07', 'wi08', 'wi09', 'wi10', 'wi11', 'wi12', 'a02',
  's13', 's14', 's15', 's16', 's17', 's18', 'a03', 'v19', 'v20', 'v21', 'v22', 'v23', 'v24', 'a04', 't01', 't02', 't03'];
export const TUTORIAL_PICTURE = 27;

const WORD = 'Lädt...';
/** The port's own: a browser plays no sound on a page that was not clicked. */
const ASK = 'Klick zum Start';
/** How long a match or menu may take before the page is shown as it is. */
const PATIENCE_MS = 90_000;

export class LoadingScreen {
  private readonly root = document.createElement('div');
  private readonly canvas = canvasOf(1024, 768);
  private files: GameFiles | undefined;
  private base: { background: ImageBitmap; map: Picture; glow: Picture; plate: Picture; letters: Picture; font: GameFont } | undefined;
  private text = WORD;
  private asking = false;
  private level: number | undefined;
  private shot: ImageBitmap | undefined;

  constructor() {
    this.root.id = 'loadingScreen';
    this.root.setAttribute('role', 'status');
    this.root.setAttribute('aria-label', WORD);
    this.root.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:#000;color:#fff;display:flex;align-items:center;justify-content:center';
    this.canvas.style.cssText = 'width:100%;height:100%;object-fit:contain';
    this.root.append(this.canvas);
    document.body.append(this.root);
  }

  /** Takes the pictures from the game's files. */
  async dress(all: readonly File[]): Promise<void> {
    const files = new GameFiles();
    await files.add(all.map((f) => ({ path: f.webkitRelativePath, read: async () => new Uint8Array(await f.arrayBuffer()) })));
    const tga = async (name: string) => decodeImage(0, await files.record(`Images\\${name}.tga`));
    const sheet = async (name: string): Promise<Picture> => pictureOf(await tga(`MenuItems\\32Bit\\${name}`));
    const [background, map, glow, plate, letters] = await Promise.all([
      files.record('Images\\MenuItems\\mainmenu_bck.jpg').then(jpeg),
      sheet('1024Karte'), sheet('Loading_glow'), sheet('mainbuttons01'), tga('Fonts\\1024Font_14_outline'),
    ]);
    this.files = files;
    this.base = { background, map, glow, plate, letters: pictureOf(letters), font: new GameFont(letters, FONTS.normal) };
    this.draw();
    if (this.level !== undefined) await this.show(this.level);
  }

  /** The map that is being loaded. */
  async show(level: number): Promise<void> {
    this.level = level;
    const name = LEVELS[level];
    if (!this.files || name === undefined) return;
    this.shot = await this.files.record(`Images\\MenuItems\\LevelScreenshots\\${name}.jpg`).then(jpeg);
    this.draw();
  }

  /** Goes away once `ready` holds and nothing more has been on its way for a moment. */
  finish(ready: () => boolean): void {
    const since = Date.now();
    let quiet = 0;
    const timer = setInterval(() => {
      quiet = ready() && loadingFiles() === 0 ? quiet + 1 : 0;
      // However long the player takes to click, the screen stays.
      if (this.asking || (quiet < 4 && Date.now() - since < PATIENCE_MS)) return;
      clearInterval(timer);
      this.remove();
    }, 200);
  }

  /** Waits for a click or a key, then calls `go` from inside it, so that the browser lets the page play sound. */
  ask(go: () => void): void {
    this.asking = true;
    this.text = ASK;
    this.root.setAttribute('aria-label', ASK);
    this.root.style.cursor = 'pointer';
    this.draw();
    const listening = new AbortController();
    const answer = (): void => {
      listening.abort();
      this.asking = false;
      this.text = WORD;
      this.root.style.cursor = '';
      this.draw();
      go();
    };
    this.root.addEventListener('click', answer, { signal: listening.signal });
    window.addEventListener('keydown', answer, { signal: listening.signal });
  }

  fail(text: string): void {
    this.root.textContent = text;
  }

  remove(): void {
    this.root.remove();
    delete document.documentElement.dataset.loading;
  }

  private draw(): void {
    if (!this.base) return;
    const { background, map, glow, plate, letters, font } = this.base;
    const to = this.canvas.getContext('2d')!;
    to.drawImage(background, 0, 0, 1024, 768);
    if (this.shot) {
      to.drawImage(stoneWindow(map, 822, 624), 101, 72);
      to.drawImage(this.shot, 112, 84, 800, 600);
    }
    to.drawImage(glow, 0, 0, 295, 132, 364, 318, 295, 132);
    to.drawImage(plate, 4, 152, 241, 66, 391, 351, 241, 66);
    // The outlined letters as they are: a tint would colour the outline too.
    const { glyphs, width } = font.line(this.text);
    const height = FONTS.normal.height;
    for (const g of glyphs) to.drawImage(letters, g.source, 0, g.width, height, 512 - Math.round(width / 2) + g.x, 374, g.width, height);
  }
}

const jpeg = (bytes: Uint8Array): Promise<ImageBitmap> => createImageBitmap(new Blob([bytes as BlobPart], { type: 'image/jpeg' }));
