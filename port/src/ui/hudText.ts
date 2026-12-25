// Text and frames of the battle screen as pictures (P8.4fi): lines in the player's own bitmap fonts and the game's stone
// windows, drawn into canvas elements. The words stay in the page as the canvas's fallback content.
import { FONTS, GameFont, wrapText, TEXT_SHADOW, type Align, type FontName, type Pixels, type TextBox } from '../render/gameFont.js';
import { LARGE_FRAME, fieldFrame, windowFrame, type Blit } from '../render/gameFrame.js';

export type Picture = HTMLCanvasElement;

export function canvasOf(width: number, height: number): Picture {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, width);
  canvas.height = Math.max(1, height);
  return canvas;
}

export function pictureOf({ width, height, rgba }: Pixels): Picture {
  const canvas = canvasOf(width, height);
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  return canvas;
}

/** A part of a picture multiplied with a colour, as the renderer tints. */
export function tinted(picture: Picture, colour: string, part: readonly [number, number, number, number] = [0, 0, picture.width, picture.height]): Picture {
  const [x, y, w, h] = part;
  const canvas = canvasOf(w, h);
  const to = canvas.getContext('2d')!;
  const draw = (): void => to.drawImage(picture, x, y, w, h, 0, 0, w, h);
  draw();
  to.globalCompositeOperation = 'multiply';
  to.fillStyle = colour;
  to.fillRect(0, 0, w, h);
  to.globalCompositeOperation = 'destination-in';
  draw();
  return canvas;
}

/** The game's fonts, with a coloured copy of the picture per colour that was used. */
export class HudFonts {
  private readonly fonts: Record<FontName, { font: GameFont; picture: Picture }>;
  private readonly coloured = new Map<string, Picture>();

  constructor(pictures: Record<FontName, Pixels>) {
    const load = (name: FontName) => ({ font: new GameFont(pictures[name], FONTS[name]), picture: pictureOf(pictures[name]) });
    this.fonts = { small: load('small'), normal: load('normal'), tiny: load('tiny') };
  }

  font(name: FontName): GameFont { return this.fonts[name].font; }

  private glyphs(name: FontName, colour: string): Picture {
    const key = `${name} ${colour}`;
    let picture = this.coloured.get(key);
    if (!picture) this.coloured.set(key, picture = tinted(this.fonts[name].picture, colour));
    return picture;
  }

  /** Draws a line whose left edge is x. */
  draw(to: CanvasRenderingContext2D, name: FontName, text: string, x: number, y: number, colour: string): void {
    const picture = this.glyphs(name, colour);
    const { height } = this.fonts[name].font;
    for (const g of this.fonts[name].font.line(text).glyphs) to.drawImage(picture, g.source, 0, g.width, height, x + g.x, y, g.width, height);
  }
}

export interface TextLook {
  readonly font: FontName;
  readonly colour: string;
  /** Colour while the mouse is over the button that holds the text. */
  readonly over?: string;
  readonly align?: Align;
}

/** One line of text at a place of the screen. */
export class TextLine {
  private readonly canvases: Picture[];
  private shown = '';

  constructor(parent: HTMLElement, private readonly fonts: HudFonts, private readonly look: TextLook, private readonly x: number, y: number) {
    this.canvases = [look.colour, look.over].filter((c) => c !== undefined).map((_, i) => {
      const canvas = canvasOf(1, fonts.font(look.font).height);
      // A text without a colour for the mouse stays as it is under it.
      canvas.className = look.over === undefined ? 'line fixed' : i === 0 ? 'line' : 'line over';
      if (i > 0) canvas.setAttribute('aria-hidden', 'true');
      canvas.style.top = `${y}px`;
      parent.appendChild(canvas);
      return canvas;
    });
  }

  set(text: string, colour = this.look.colour): void {
    const key = `${colour} ${text}`;
    if (key === this.shown) return;
    this.shown = key;
    const { font, over, align = 'left' } = this.look;
    const width = this.fonts.font(font).length(text);
    for (const [i, canvas] of this.canvases.entries()) {
      canvas.width = Math.max(1, width);
      canvas.style.left = `${this.fonts.font(font).left(text, this.x, align)}px`;
      this.fonts.draw(canvas.getContext('2d')!, font, text, 0, 0, i === 0 ? colour : over!);
    }
    this.canvases[0]!.textContent = text;
  }

  set opacity(value: number) { this.canvases[0]!.style.opacity = String(value); }
}

const blit = (to: CanvasRenderingContext2D, picture: Picture, pieces: readonly Blit[]): void => {
  for (const { sx, sy, sw, sh, x, y, w, h } of pieces) if (w > 0 && h > 0) to.drawImage(picture, sx, sy, sw, sh, x, y, w, h);
};

/** An empty stone window of the game (0x459cc0); `picture` is 1024Karte. */
export function stoneWindow(picture: Picture, width: number, height: number): Picture {
  const canvas = canvasOf(width, height);
  blit(canvas.getContext('2d')!, picture, windowFrame(LARGE_FRAME, 0, 0, width, height));
  return canvas;
}

/** The thin border of a field in a window (0x45a040). */
export function drawField(to: CanvasRenderingContext2D, picture: Picture, [x, y, w, h]: readonly [number, number, number, number]): void {
  blit(to, picture, fieldFrame(LARGE_FRAME, x, y, w, h));
}

/** A text with the game's colour codes, broken into lines, with its shadow (0x458ae0). */
export function drawTextBox(to: CanvasRenderingContext2D, fonts: HudFonts, name: FontName, text: string, box: TextBox): void {
  for (const { text: word, x, y, colour } of wrapText(fonts.font(name), text, box)) {
    to.globalAlpha = 0.769;
    fonts.draw(to, name, word, x + TEXT_SHADOW.offset, y + TEXT_SHADOW.offset, '#000000');
    to.globalAlpha = 1;
    fonts.draw(to, name, word, x, y, colour);
  }
}
