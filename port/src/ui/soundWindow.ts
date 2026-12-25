// The sound options of the battle screen (P8.4fp; screen 0x15, built by 0x461a20, painted by 0x462260). They change the
// same values as the options of the page.
import type { SettingsStore } from '../settings.js';
import type { HudArt } from './hudArt.js';
import { SOUND_ROWS, SOUND_STEP_MS, soundBar, soundStep } from './hudPages.js';
import { TextLine, drawField, stoneWindow, type TextLook } from './hudText.js';

const WIDTH = 512, HEIGHT = 313;
/** Field of the four rows, and the first row's label, strip and bar; the rows lie 55 apart. */
const FIELD = [24, 58, 464, 231] as const, PITCH = 55, LABEL_Y = 63, STRIP_Y = 88;
const STRIP = { x: 156, width: 200, height: 26 }, BAR = { x: 157, down: 3, height: 19 };
const COLOURS = { field: 'rgb(200 200 200 / 31%)', bar: '#f0d469' };
/** Parts of the middle sheet: x, y, width, height. */
const DOWN = [438, 339, 23, 26], UP = [469, 339, 23, 26], STRIP_PART = [464, 339, 2, 26];
const TITLE = 143, COMMENT_LEVELS = 659;

const STYLE = `
.gamehud .sound { left: calc(50% - 256px); top: calc(50% - 202px); width: ${WIDTH}px; height: ${HEIGHT}px; pointer-events: auto; }
.gamehud .sound div { pointer-events: none; }
`;

export class SoundWindow {
  readonly root: HTMLDivElement;
  private readonly paint: (() => void)[] = [];
  private timer: number | undefined;

  /** `parent` is the root of the battle screen. */
  constructor(parent: HTMLElement, private readonly art: HudArt, private readonly settings: SettingsStore) {
    if (!document.getElementById('soundStyle')) {
      const style = document.createElement('style');
      style.id = 'soundStyle';
      style.textContent = STYLE;
      document.head.appendChild(style);
    }
    this.root = document.createElement('div');
    this.root.className = 'sound';
    this.root.dataset.hud = 'soundWindow';
    parent.appendChild(this.root);
    this.build();
  }

  refresh(open: boolean): void {
    this.root.hidden = !open;
    if (!open) return this.release();
    for (const update of this.paint) update();
  }

  /** Ends a held button. */
  release(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
  }

  private text(x: number, y: number, look: Partial<TextLook> = {}): TextLine {
    return new TextLine(this.root, this.art.fonts, { font: 'small', colour: '#ffffff', align: 'centre', ...look }, x, y);
  }

  private button(id: string, x: number, y: number, [px, py, w, h]: readonly number[], step: () => void): HTMLButtonElement {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.hud = id;
    el.setAttribute('aria-label', id);
    Object.assign(el.style, {
      left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
      backgroundImage: `url(${this.art.sheets.middle.url})`, backgroundPosition: `${-px!}px ${-py!}px`,
    });
    this.root.appendChild(el);
    el.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      this.release();
      this.timer = window.setInterval(step, SOUND_STEP_MS);
      step();
    });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(end, () => this.release());
    // The keyboard and assistive tools press without a pointer.
    el.addEventListener('click', (event) => { if (event.detail === 0) step(); });
    return el;
  }

  private build(): void {
    const { sheets: { map, middle } } = this.art;
    const stone = stoneWindow(map.image, WIDTH, HEIGHT);
    this.root.appendChild(stone);
    const to = stone.getContext('2d')!;
    to.fillStyle = COLOURS.field;
    to.fillRect(...FIELD);
    drawField(to, map.image, FIELD);
    this.text(256, 22, { font: 'normal' }).set(this.art.word(TITLE, 'Sound options'));
    SOUND_ROWS.forEach(({ name, phrase, label, most }, i) => {
      const y = STRIP_Y + i * PITCH;
      this.text(256, LABEL_Y + i * PITCH).set(this.art.word(phrase, label));
      const [sx, sy, sw, sh] = STRIP_PART as [number, number, number, number];
      to.drawImage(middle.image, sx, sy, sw, sh, STRIP.x, y, STRIP.width, STRIP.height);
      const bar = document.createElement('div');
      bar.dataset.hud = `${name}Bar`;
      Object.assign(bar.style, { left: `${BAR.x}px`, top: `${y + BAR.down}px`, height: `${BAR.height}px`, background: COLOURS.bar });
      this.root.appendChild(bar);
      const word = name === 'comments' ? this.text(256, y + 2) : undefined;
      const change = (by: number) => (): void => {
        const value = soundStep(this.settings.current[name], by, most);
        this.settings.update({ [name]: value });
        // A button that goes off under the finger does not say when it is let go.
        if (value === 0 || value === most) this.release();
        for (const update of this.paint) update();
      };
      const less = this.button(`${name}Down`, STRIP.x - DOWN[2]!, y, DOWN, change(-1));
      const more = this.button(`${name}Up`, STRIP.x + STRIP.width, y, UP, change(1));
      this.paint.push(() => {
        const value = this.settings.current[name];
        bar.style.width = `${soundBar(value, most)}px`;
        less.disabled = value === 0;
        more.disabled = value === most;
        word?.set(this.art.word(COMMENT_LEVELS + value, String(value)));
      });
    });
  }
}
