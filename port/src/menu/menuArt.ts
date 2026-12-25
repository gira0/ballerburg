// Pictures, fonts and words of the menus from the user's own converted Main.cpr (P8.4h), and a painter that puts the
// calls of menuPaint.ts on a canvas. Pictures are read when a page first needs them.

import { FONTS, GameFont, type FontName } from '../render/gameFont.js';
import type { GameFiles } from '../render/gameFiles.js';
import { decodeImage } from '../render/texFile.js';
import { parsePhrases } from '../ui/hudArt.js';
import type { Call, Words } from './menuPaint.js';

type Surface = OffscreenCanvas;

interface Font {
  readonly font: GameFont;
  readonly sheet: Surface;
  /** The sheet in other colours. */
  readonly inked: Map<string, Surface>;
}

/** The game asks for this one as .tga in the folder of the control pictures; the archive has it as a .jpg. */
const RENAMED: Readonly<Record<string, string>> = {
  'images\\menuitems\\32bit\\optionen_steinblende.tga': 'Images\\MenuItems\\optionen_steinblende.jpg',
};

function surface(width: number, height: number): [Surface, OffscreenCanvasRenderingContext2D] {
  const canvas = new OffscreenCanvas(width, height);
  return [canvas, canvas.getContext('2d')!];
}

function decoded(bytes: Uint8Array): Surface {
  const { width, height, rgba } = decodeImage(0, bytes);
  const [canvas, context] = surface(width, height);
  context.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  return canvas;
}

export class MenuArt implements Words {
  /** null: the archive has no such picture. */
  private readonly pictures = new Map<string, CanvasImageSource | null>();

  private constructor(
    private readonly files: GameFiles, private readonly fonts: Readonly<Record<FontName, Font>>,
    private readonly tips: readonly string[], private readonly phrases: readonly string[],
  ) {}

  /** Throws when the fonts, the words or the background are missing. */
  static async load(files: GameFiles): Promise<MenuArt> {
    const words = async (name: string): Promise<string[]> =>
      parsePhrases(await files.record(`Data\\${name}.dat`), await files.record(`Data\\${name}pointer.dat`));
    const font = async (name: FontName): Promise<[FontName, Font]> => {
      const bytes = await files.record(`Images\\Fonts\\${FONTS[name].file}.tga`);
      return [name, { font: new GameFont(decodeImage(0, bytes), FONTS[name]), sheet: decoded(bytes), inked: new Map() }];
    };
    const [tips, phrases, ...fonts] = await Promise.all([
      words('ml_tooltips'), words('ml_phrasen'), font('small'), font('normal'), font('tiny'),
    ]);
    const art = new MenuArt(files, Object.fromEntries(fonts) as Record<FontName, Font>, tips, phrases);
    const background = 'Images\\MenuItems\\mainmenu_bck.jpg';
    if (!files.has(background)) await files.record(background);
    return art;
  }

  tip(index: number): string { return this.tips[index] ?? ''; }
  phrase(index: number): string { return this.phrases[index] ?? ''; }
  length(font: FontName, text: string): number { return this.fonts[font].font.length(text); }

  /** Reads the pictures that these calls need; undefined when all are there already. */
  prepare(calls: readonly Call[]): Promise<unknown> | undefined {
    const wanted = new Set(calls.flatMap((c) => (c.kind === 'picture' && !this.pictures.has(c.name) ? [c.name] : [])));
    return wanted.size === 0 ? undefined : Promise.all([...wanted].map(async (name) => {
      this.pictures.set(name, await this.read(name).catch((e: Error) => {
        console.info(`menu picture: ${e.message}`);
        return null;
      }));
    }));
  }

  private async read(name: string): Promise<CanvasImageSource> {
    const bytes = await this.files.record(RENAMED[name.toLowerCase()] ?? name);
    // JPEG files start with FF D8.
    return bytes[0] === 0xff ? createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>])) : decoded(bytes);
  }

  private inked(font: Font, colour: string): Surface {
    let sheet = font.inked.get(colour);
    if (!sheet) {
      const { width, height } = font.sheet;
      const [canvas, context] = surface(width, height);
      context.drawImage(font.sheet, 0, 0);
      context.globalCompositeOperation = 'multiply';
      context.fillStyle = colour.replace(/^rgba\((.*),[^,]*\)$/, 'rgb($1)');
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = 'destination-in';
      context.drawImage(font.sheet, 0, 0);
      font.inked.set(colour, canvas);
      sheet = canvas;
    }
    return sheet;
  }

  draw(context: CanvasRenderingContext2D, calls: readonly Call[]): void {
    for (const c of calls) {
      if (c.kind === 'fill') {
        context.fillStyle = c.colour;
        context.fillRect(c.x, c.y, c.w, c.h);
      } else if (c.kind === 'picture') {
        const picture = this.pictures.get(c.name);
        const { sx, sy, sw, sh, x, y, w, h } = c.from;
        if (!picture) continue;
        context.globalAlpha = c.alpha ?? 1;
        if (w < 0) {
          context.save();
          context.scale(-1, 1);
          context.drawImage(picture, sx, sy, sw, sh, -x, y, -w, h);
          context.restore();
        } else context.drawImage(picture, sx, sy, sw, sh, x, y, w, h);
        context.globalAlpha = 1;
      } else {
        const font = this.fonts[c.font];
        const sheet = this.inked(font, c.colour);
        const left = font.font.left(c.text, c.x, c.align);
        context.globalAlpha = Number(/^rgba\(.*,([^,]*)\)$/.exec(c.colour)?.[1] ?? 1);
        for (const g of font.font.line(c.text).glyphs) {
          context.drawImage(sheet, g.source, 0, g.width, font.font.height, left + g.x, c.y, g.width, font.font.height);
        }
        context.globalAlpha = 1;
      }
    }
  }
}
