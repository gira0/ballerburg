// The window that the original opens beside the left edge list while an entry is under the mouse (0x4580b0, P8.4fq;
// notes/P8.4fq-build-window.md): name, turning 3D model, description, price and number. It knows nothing about what the
// entries sell, so that every page of the list can use it. Positions are those of the 1024 x 768 screen.
import type { PreviewPiece } from '../render/previewModel.js';
import type { PreviewWish } from '../render/previewPainter.js';
import type { HudArt } from './hudArt.js';
import { TextLine, canvasOf, drawField, drawTextBox, stoneWindow, type Picture } from './hudText.js';

export interface BuildInfo {
  readonly title: string;
  /** Description, with the colour and line codes of the game's texts. */
  readonly help: string;
  /** Gold. Free things have none. */
  readonly cost?: number;
  /** How many the castle has; left out where the original shows no number. */
  readonly stock?: number;
  /** The turning model. */
  readonly model?: PreviewPiece;
  /** Puts "NICHT VERFÜGBAR" over the model. */
  readonly unavailable?: boolean;
}

/** The window, its dark field, and the texts (0x51c958 to 0x51cab0, and 0x51ce80 for the two red words). */
export const BUILD_WINDOW = {
  box: [236, 154, 552, 366], field: [260, 212, 504, 246], title: [512, 176], cost: [278, 472], stock: [746, 472],
  /** What the turning model has room in. */
  model: [240, 196, 280, 280],
  help: { x: 502, y: 222, width: 252, line: 20, gap: 6 }, refused: [[382, 320], [382, 340]],
} as const;
const PHRASES = { cost: 273, gold: 126, stock: 274, refused: [380, 485] } as const;
const WHITE = '#ffffff', RED = '#ff0000';

export class BuildWindow {
  private readonly root: HTMLDivElement;
  private readonly model: Picture;
  private readonly help: Picture;
  private readonly title: TextLine;
  private readonly cost: TextLine;
  private readonly stock: TextLine;
  private readonly refused: readonly TextLine[];
  private info: BuildInfo | undefined;
  private helped = '';

  /** `parent` is the root of the battle screen. `preview` takes what the 3D picture should draw, undefined for nothing. */
  constructor(parent: HTMLElement, private readonly art: HudArt, private readonly preview: (wish: PreviewWish | undefined) => void) {
    const [x, y, width, height] = BUILD_WINDOW.box;
    this.root = document.createElement('div');
    this.root.className = 'build';
    this.root.dataset.hud = 'buildWindow';
    this.root.hidden = true;
    Object.assign(this.root.style, { left: `calc(50% - ${512 - x}px)`, top: `${y}px`, width: `${width}px`, height: `${height}px`, pointerEvents: 'none' });
    parent.appendChild(this.root);

    const stone = stoneWindow(art.sheets.map.image, width, height);
    this.root.appendChild(stone);
    const to = stone.getContext('2d')!;
    const [fx, fy, fw, fh] = BUILD_WINDOW.field;
    to.fillStyle = 'rgb(0 0 0 / 50%)';
    to.fillRect(fx - x, fy - y, fw, fh);
    drawField(to, art.sheets.map.image, [fx - x, fy - y, fw, fh]);

    const [mx, my, mw, mh] = BUILD_WINDOW.model;
    this.model = this.layer(mx - x, my - y, mw, mh);
    this.model.dataset.hud = 'buildModel';
    this.help = this.layer(0, 0, width, height);
    this.help.dataset.hud = 'buildHelp';
    const text = ([tx, ty]: readonly [number, number], font: 'normal' | 'small', align: 'left' | 'centre' | 'right', colour = WHITE): TextLine =>
      new TextLine(this.root, art.fonts, { font, colour, align }, tx - x, ty - y);
    this.title = text(BUILD_WINDOW.title, 'normal', 'centre');
    this.cost = text(BUILD_WINDOW.cost, 'small', 'left');
    this.stock = text(BUILD_WINDOW.stock, 'small', 'right');
    this.refused = BUILD_WINDOW.refused.map((at) => text(at, 'normal', 'centre', RED));
  }

  private layer(x: number, y: number, width: number, height: number): Picture {
    const canvas = canvasOf(width, height);
    Object.assign(canvas.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
    this.root.appendChild(canvas);
    return canvas;
  }

  /** Opens the window or brings it up to date; undefined closes it. `scale`: CSS pixels per pixel of the 1024 screen. */
  show(info: BuildInfo | undefined, scale = 1): void {
    const before = this.info?.model;
    this.info = info;
    this.root.hidden = info === undefined;
    if (!info) {
      this.preview(undefined);
      return;
    }
    const word = (i: number, fallback: string): string => this.art.word(i, fallback);
    this.title.set(info.title);
    this.cost.set(info.cost === undefined ? '' : `${word(PHRASES.cost, 'Kosten')}: ${info.cost} ${word(PHRASES.gold, 'Gold')}`);
    this.stock.set(info.stock === undefined ? '' : `${word(PHRASES.stock, 'Vorhanden')}: ${info.stock}`);
    const [not, available] = PHRASES.refused;
    [word(not, 'NICHT'), word(available, 'VERFÜGBAR')].forEach((text, i) => this.refused[i]!.set(info.unavailable ? text : ''));
    if (info.help !== this.helped) {
      this.helped = info.help;
      const [x, y] = BUILD_WINDOW.box, to = this.help.getContext('2d')!, { help } = BUILD_WINDOW;
      to.clearRect(0, 0, this.help.width, this.help.height);
      drawTextBox(to, this.art.fonts, 'tiny', info.help, { ...help, x: help.x - x, y: help.y - y, colour: WHITE });
      this.help.textContent = info.help.replace(/@n/g, ' ').replace(/@./g, '');
    }
    // The next picture of the battle brings the new model.
    if (JSON.stringify(info.model) !== JSON.stringify(before)) this.model.getContext('2d')!.clearRect(0, 0, this.model.width, this.model.height);
    this.preview(info.model && { piece: info.model, canvas: this.model, box: BUILD_WINDOW.model, scale });
  }
}
