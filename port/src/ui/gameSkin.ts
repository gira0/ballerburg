// Dresses the network page in the game's own look (P8.6an): the menu's background, window frame and button plates, and
// labels in its bitmap font, all read from the user's files. The controls stay ordinary elements with their own text, so
// keys, touch and screen readers work as on the plain page, and without the files the page stays plain.

import { BUTTONS, FRAME, type Call } from '../menu/menuPaint.js';
import { MenuArt } from '../menu/menuArt.js';
import { CHARSET, FONTS, type FontName } from '../render/gameFont.js';
import type { GameFiles } from '../render/gameFiles.js';
import { SMALL_FRAME, windowFrame } from '../render/gameFrame.js';

const BLACK = '#000000', LIT = '#ffeb9b', PALE = '#f5f5ff';
/** Side of the frame picture that the panels' borders are cut from, and the width of that border. */
const FRAME_SIDE = 96, EDGE = 12;
const PLATE = { w: 265, h: 38 } as const;
/** The port's own controls only: the battle screen and the volume knob draw themselves. */
const BOXES = ':is(.panel, #views)';
const LETTERED = `${BOXES} button, .panel h2, body > h1`;

const STYLE = `
html.skin body { background: #000 var(--skin-back) center / cover fixed; color: ${PALE}; font-family: Georgia, serif; }
html.skin .panel:not(#_) { background: none; border: ${EDGE}px solid transparent; border-image: var(--skin-frame) ${EDGE} fill round; }
html.skin ${BOXES} button:not(#_) { position: relative; min-height: 38px; padding: 0 4px; background: none; color: ${BLACK};
  border: solid transparent; border-width: 0 30px; border-image: var(--skin-plate) 0 42 fill; border-radius: 0; cursor: pointer; }
html.skin ${BOXES} button:not(#_):hover:enabled { border-image-source: var(--skin-plate-lit); }
html.skin ${BOXES} button:not(#_):active:enabled { border-image-source: var(--skin-plate-held); }
html.skin ${BOXES} button:not(#_):disabled { cursor: default; opacity: 0.55; }
/* Stronger than the button rules, whose ':is(…, #views)' counts as an id. */
html.skin .lettered:not(#_):not(#__):not(#___) { color: transparent; }
html.skin .lettered::after { content: ''; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%);
  width: var(--label-w); height: var(--label-h); background: var(--label) 0 0 / 100% 100% no-repeat; pointer-events: none; }
/* The label, and the ornaments at the plate's ends. */
html.skin ${BOXES} button.lettered:not(#_) { min-width: calc(var(--label-w) + 76px); }
html.skin ${BOXES} button.lettered:hover:enabled::after { background-image: var(--label-lit); }
html.skin :is(h1, h2).lettered { position: relative; text-align: center; }
html.skin :is(select, input:not([type=range]):not([type=file])) { background: #12141ce6; color: ${PALE}; border: 1px solid #b39a5c;
  border-radius: 0; font: inherit; padding: 0.25rem 0.4rem; }
html.skin body:not(.match) { max-width: 40rem; margin: 2rem auto; padding: 0 1rem; }
html.skin #status { text-shadow: 0 0 4px #000, 0 0 2px #000; }
html.skin body:not(.match) #stage { display: none; }
html.skin .panel:empty { display: none; }
html.skin input { accent-color: #b39a5c; }
html.skin input::file-selector-button { background: #12141ce6; color: ${PALE}; border: 1px solid #b39a5c; font: inherit; padding: 0.2rem 0.6rem; }
html.skin body.hud #chat { left: 3.5rem; top: 7rem; }
`;

export interface Skin {
  /** Takes the art from these files. Does nothing while some of it is missing, or when it is on already. */
  load(files: GameFiles): Promise<void>;
}

export function mountSkin(): Skin {
  let art: MenuArt | undefined;
  let loading = false;
  const labels = new Map<string, string>();

  /** A data address of what `calls` paint. */
  function painted(width: number, height: number, calls: readonly Call[]): string {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    art!.draw(canvas.getContext('2d')!, calls);
    return `url(${canvas.toDataURL()})`;
  }

  function label(text: string, font: FontName, colour: string): string {
    const key = `${font} ${colour} ${text}`;
    let url = labels.get(key);
    if (url === undefined) {
      url = painted(art!.length(font, text) + 2, FONTS[font].height, [{ kind: 'text', font, text, x: 1, y: 0, align: 'left', colour }]);
      labels.set(key, url);
    }
    return url;
  }

  /** Letters a button or heading anew. A text with a sign that the game's font lacks (arrows) stays as it is. */
  function letter(element: HTMLElement): void {
    const text = (element.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (text === '' || [...text].some((c) => !CHARSET.includes(c))) {
      element.classList.remove('lettered');
      return;
    }
    const heading = element.tagName !== 'BUTTON';
    const font: FontName = heading ? 'normal' : 'small';
    const set = (name: string, value: string): void => element.style.setProperty(name, value);
    set('--label', label(text, font, heading ? PALE : BLACK));
    if (!heading) set('--label-lit', label(text, font, LIT));
    set('--label-w', `${art!.length(font, text) + 2}px`);
    set('--label-h', `${FONTS[font].height}px`);
    element.classList.add('lettered');
  }

  /** The buttons and headings that a change of the page touched. */
  function follow(changes: readonly MutationRecord[]): void {
    const touched = new Set<HTMLElement>();
    for (const change of changes) {
      const at = change.target instanceof Element ? change.target : change.target.parentElement;
      const holder = at?.closest<HTMLElement>(LETTERED);
      if (holder) touched.add(holder);
      for (const node of change.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        if (node.matches(LETTERED)) touched.add(node);
        for (const inner of node.querySelectorAll<HTMLElement>(LETTERED)) touched.add(inner);
      }
    }
    for (const element of touched) letter(element);
  }

  async function load(files: GameFiles): Promise<void> {
    if (art || loading) return;
    loading = true;
    try {
      const found = await MenuArt.load(files);
      const back = 'Images\\MenuItems\\mainmenu_bck.jpg';
      const plate = (state: number): Call => (
        { kind: 'picture', name: BUTTONS[0], from: { sx: 0, sy: PLATE.h * state, sw: PLATE.w, sh: PLATE.h, x: 0, y: 0, w: PLATE.w, h: PLATE.h } });
      const frame: Call[] = windowFrame(SMALL_FRAME, 0, 0, FRAME_SIDE, FRAME_SIDE).map((from) => ({ kind: 'picture', name: FRAME, from }));
      const whole: Call = { kind: 'picture', name: back, from: { sx: 0, sy: 0, sw: 800, sh: 600, x: 0, y: 0, w: 800, h: 600 } };
      await found.prepare([whole, plate(0), ...frame]);
      art = found;
      const root = document.documentElement;
      root.style.setProperty('--skin-back', painted(800, 600, [whole]));
      root.style.setProperty('--skin-frame', painted(FRAME_SIDE, FRAME_SIDE, frame));
      for (const [name, state] of [['--skin-plate', 0], ['--skin-plate-lit', 1], ['--skin-plate-held', 2]] as const) {
        root.style.setProperty(name, painted(PLATE.w, PLATE.h, [plate(state)]));
      }
      const style = document.createElement('style');
      style.textContent = STYLE;
      document.head.append(style);
      root.classList.add('skin');
      for (const element of document.querySelectorAll<HTMLElement>(LETTERED)) letter(element);
      new MutationObserver(follow).observe(document.body, { childList: true, characterData: true, subtree: true });
    } catch (error) {
      console.info(`No game look: ${(error as Error).message}`);
    } finally {
      loading = false;
    }
  }

  return { load };
}
