// The window beside the support page while the mouse is on a castle's entry (P8.4fp; 0x4580b0, page 0x14): price and help.
// The original also turns the Goldtransporter's model in its left half (0x44cdd0), which is not here.
import { GIFT_GOLD } from '../sim/economy.js';
import type { HudArt } from './hudArt.js';
import { PHRASES, TIPS } from './hudLayout.js';
import { TextLine, drawField, drawTextBox, stoneWindow } from './hudText.js';

const WIDTH = 552, HEIGHT = 366;
const FIELD = [24, 58, 504, 246] as const;
const HELP = { x: 266, y: 68, width: 252, line: 20, gap: 6 };
const WORDS = { title: 161, cost: 273, not: 380, available: 485 } as const;

export class SupportWindow {
  private readonly root: HTMLDivElement;
  private readonly refusal: readonly TextLine[];

  constructor(parent: HTMLElement, private readonly art: HudArt) {
    const { image } = art.sheets.map;
    this.root = document.createElement('div');
    this.root.dataset.hud = 'supportWindow';
    Object.assign(this.root.style, { left: 'calc(50% - 276px)', top: 'calc(50% - 230px)', width: `${WIDTH}px`, height: `${HEIGHT}px`, pointerEvents: 'none' });
    this.root.hidden = true;
    parent.appendChild(this.root);
    const stone = stoneWindow(image, WIDTH, HEIGHT);
    this.root.appendChild(stone);
    const to = stone.getContext('2d')!;
    to.fillStyle = 'rgb(0 0 0 / 50%)';
    to.fillRect(...FIELD);
    drawField(to, image, FIELD);
    drawTextBox(to, art.fonts, 'tiny', art.help(TIPS.support), { ...HELP, colour: '#ffffff', player: '' });
    stone.textContent = art.help(TIPS.support);
    const line = (x: number, y: number, look: Partial<ConstructorParameters<typeof TextLine>[2]> = {}): TextLine =>
      new TextLine(this.root, art.fonts, { font: 'normal', colour: '#ffffff', align: 'centre', ...look }, x, y);
    line(276, 22).set(art.word(WORDS.title, 'Send gold'));
    line(42, 318, { font: 'small', align: 'left' })
      .set(`${art.word(WORDS.cost, 'Cost')}: ${GIFT_GOLD} ${art.word(PHRASES.gold, 'Gold')}`);
    this.refusal = [166, 186].map((y) => line(146, y, { colour: '#ff0000' }));
  }

  /** `on` says whether the entry under the mouse can be pressed; undefined without one. */
  refresh(on: boolean | undefined): void {
    this.root.hidden = on === undefined;
    const words = on === false ? [this.art.word(WORDS.not, 'NOT'), this.art.word(WORDS.available, 'AVAILABLE')] : ['', ''];
    this.refusal.forEach((line, i) => line.set(words[i]!));
  }
}
