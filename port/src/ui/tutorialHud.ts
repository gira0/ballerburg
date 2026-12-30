// The tutorial on the game's battle screen: the question mark with the task beside it, and the help card. Places and
// picture parts are the original's at 1024x768: the question mark is built at 0x462750 and painted by 0x45bc40, the card
// is built by 0x45bac0 and painted by 0x45b8c0. Only numbers here: pictures and words are the player's own.
import type { HudArt } from './hudArt.js';
import { TextLine, canvasOf, drawField, drawTextBox, stoneWindow } from './hudText.js';

/** What the screen shows of a running tutorial. */
export interface TutorialFace {
  /** 1 to 11. */
  readonly step: number;
  readonly task: string;
  readonly help: string;
  /** The card's picture. */
  readonly picture: File | undefined;
  readonly card: boolean;
  open(): void;
  /** The card's "Weiter". */
  next(): void;
  /** The card's "Abbrechen". */
  leave(): void;
}

/** Texts of ml_phrasen.dat. */
const TITLE = 0x117, ONWARD = 0x115, CANCEL = 0x116;

const STYLE = `
.gamehud .tut { position: absolute; margin: 0; padding: 0; border: 0; background-color: transparent; pointer-events: none; }
.gamehud .tut[hidden] { display: none; }
.gamehud button.tut { pointer-events: auto; cursor: pointer; }
.gamehud .tutMark { left: 156px; top: 5px; width: 106px; height: 105px; border-radius: 50%; background-position: 0 0; }
.gamehud .tutMark:hover, .gamehud .tutMark:focus-visible { background-position: 0 -105px; outline: none; }
.gamehud .tutMark:active { background-position: 0 -210px; }
.gamehud .tutGlow { left: 29px; top: 18px; width: 52px; height: 67px; background-position: 0 -315px; animation: tutGlow .785s ease-in-out infinite alternate; }
@keyframes tutGlow { from { opacity: .373 } to { opacity: 1 } }
.gamehud .tutShade { inset: 0; background: rgb(0 0 0 / 37.6%); pointer-events: auto; z-index: 50; }
.gamehud .tutStage { left: calc(50% - 512px); top: calc(50% - 384px); width: 1024px; height: 768px; }
.gamehud .tutButton { top: 556px; width: 154px; height: 30px; background-position: 0 0; }
.gamehud .tutButton:hover, .gamehud .tutButton:focus-visible { background-position: 0 -30px; outline: none; }
.gamehud .tutButton:active { background-position: 0 -60px; }
`;

export class TutorialHud {
  private readonly mark: HTMLButtonElement;
  private readonly words: HTMLCanvasElement;
  private readonly shade: HTMLDivElement;
  private readonly card: HTMLCanvasElement;
  private readonly onward: HTMLButtonElement;
  private face: TutorialFace | undefined;
  private written = '';
  private shown = '';
  private readonly listening = new AbortController();

  /** `parent` is the root of the battle screen; `changed` paints it again, as the match stands while the card is open. */
  constructor(parent: HTMLElement, private readonly art: HudArt, private readonly changed: () => void) {
    if (!document.getElementById('tutorialStyle')) {
      const style = document.createElement('style');
      style.id = 'tutorialStyle';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    const add = <K extends keyof HTMLElementTagNameMap>(tag: K, to: HTMLElement, className: string): HTMLElementTagNameMap[K] => {
      const el = to.appendChild(document.createElement(tag));
      el.className = `tut ${className}`;
      return el;
    };
    const button = (to: HTMLElement, className: string, id: string, sheet: 'tutor' | 'buttons', press: () => void): HTMLButtonElement => {
      const el = add('button', to, className);
      el.type = 'button';
      el.dataset.hud = id;
      el.style.backgroundImage = `url(${art.sheets[sheet].url})`;
      el.addEventListener('click', press);
      return el;
    };

    this.words = add('canvas', parent, 'tutWords');
    Object.assign(this.words, { width: 134, height: 150 });
    this.words.setAttribute('role', 'status');
    Object.assign(this.words.style, { left: '22px', top: '19px' });
    this.mark = button(parent, 'tutMark', 'tutorialMark', 'tutor', () => this.act('open'));
    this.mark.setAttribute('aria-label', 'Help for this task');
    add('div', this.mark, 'tutGlow').style.backgroundImage = `url(${art.sheets.tutor.url})`;

    this.shade = add('div', parent, 'tutShade');
    this.shade.dataset.hud = 'tutorialCard';
    this.shade.setAttribute('role', 'dialog');
    this.shade.setAttribute('aria-modal', 'true');
    const stage = add('div', this.shade, 'tutStage');
    this.card = add('canvas', stage, 'tutPaper');
    Object.assign(this.card, { width: 1024, height: 768 });
    const choice = (x: number, id: string, word: number, fallback: string, press: () => void): HTMLButtonElement => {
      const el = button(stage, 'tutButton', id, 'buttons', press);
      el.style.left = `${x}px`;
      el.setAttribute('aria-label', art.word(word, fallback));
      new TextLine(el, art.fonts, { font: 'tiny', colour: '#000000', align: 'centre' }, 77, 3).set(art.word(word, fallback));
      return el;
    };
    this.onward = choice(326, 'tutorialOnward', ONWARD, 'Weiter', () => this.act('next'));
    choice(564, 'tutorialCancel', CANCEL, 'Abbrechen', () => this.face?.leave());

    // While the card is open the match stands, and the keys are the card's.
    window.addEventListener('keydown', (e) => {
      if (this.shade.hidden || this.shade.offsetParent === null || e.key === 'Tab') return;
      e.stopImmediatePropagation();
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape') return;
      e.preventDefault();
      if (e.key !== 'Escape' && document.activeElement instanceof HTMLButtonElement && this.shade.contains(document.activeElement)) {
        document.activeElement.click();
      } else this.act('next');
    }, { capture: true, signal: this.listening.signal });
  }

  remove(): void { this.listening.abort(); }

  private act(what: 'open' | 'next'): void {
    this.face?.[what]();
    this.changed();
  }

  paint(face: TutorialFace | undefined): void {
    this.face = face;
    this.mark.hidden = this.words.hidden = face === undefined;
    this.shade.hidden = !face?.card;
    if (!face) return;
    const title = `${this.art.word(TITLE, 'Tutorial')}: ${face.step}/11`;
    const words = `${title}@n${face.task}`;
    if (words !== this.written) {
      this.written = words;
      const to = this.words.getContext('2d')!;
      to.clearRect(0, 0, this.words.width, this.words.height);
      const box = { x: 0, width: 132, gap: 4, colour: '#ffffff' };
      drawTextBox(to, this.art.fonts, 'tiny', title, { ...box, y: 0, line: 14 });
      drawTextBox(to, this.art.fonts, 'tiny', face.task.replaceAll('\n', '@n'), { ...box, y: 19, line: 13 });
      this.words.textContent = `${title} ${face.task}`;
    }
    if (!face.card) {
      this.shown = '';
    } else if (this.shown !== words) {
      this.shown = words;
      this.writeCard(face);
      this.onward.focus();
    }
  }

  private writeCard(face: TutorialFace): void {
    const to = this.card.getContext('2d')!;
    const { map, plates } = this.art.sheets;
    to.clearRect(0, 0, 1024, 768);
    to.drawImage(stoneWindow(map.image, 840, 492), 88, 118);
    to.fillStyle = '#000000';
    to.fillRect(116, 148, 791, 398);
    drawField(to, map.image, [116, 148, 791, 398]);
    to.drawImage(plates.image, 0, 224, 246, 31, 385, 109, 246, 31);
    drawTextBox(to, this.art.fonts, 'tiny', face.help.replaceAll('\n', '@n'), { x: 125, y: 156, width: 593, line: 17, gap: 4, colour: '#ffffff' });
    this.card.textContent = face.help;
    const words = this.shown;
    const canvas = canvasOf(200, 384);
    void face.picture?.arrayBuffer()
      .then((bytes) => createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })))
      .then((bitmap) => {
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0);
        bitmap.close();
        if (this.shown === words) to.drawImage(canvas, 700, 155);
      }, (e: Error) => console.warn(`tutorial picture: ${e.message}`));
  }
}
