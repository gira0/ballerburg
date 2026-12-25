// Pictures and words of the battle screen, read from the player's own converted Main.cpr (P8.4fh, P8.4fi).
import { decodeImage } from '../render/texFile.js';
import type { GameFiles } from '../render/gameFiles.js';
import { FONTS, type FontName, type Pixels } from '../render/gameFont.js';
import { SHEETS, type SheetName } from './hudLayout.js';
import { colourTables, type ColourTables } from './hudMaps.js';
import { HudFonts, pictureOf, type Picture } from './hudText.js';

export interface Sheet { readonly url: string; readonly width: number; readonly height: number; readonly image: Picture }

/** The strings of ml_phrasen.dat; ml_phrasenpointer.dat holds one u32 offset per string. */
export function parsePhrases(text: Uint8Array, pointers: Uint8Array): string[] {
  const view = new DataView(pointers.buffer, pointers.byteOffset, pointers.byteLength);
  const decoder = new TextDecoder('windows-1252');
  return Array.from({ length: pointers.length >> 2 }, (_, i) => {
    const from = view.getUint32(4 * i, true);
    const to = text.indexOf(0, from);
    return from < text.length ? decoder.decode(text.subarray(from, to < 0 ? text.length : to)) : '';
  });
}

async function sheet(pixels: Pixels): Promise<Sheet> {
  const image = pictureOf(pixels);
  const blob = await new Promise<Blob | null>((done) => image.toBlob(done));
  return { url: URL.createObjectURL(blob!), width: pixels.width, height: pixels.height, image };
}

const picture = (file: Uint8Array): Promise<Sheet> => sheet(decodeImage(0, file));

const record = (name: string): string => `Images\\MenuItems\\32Bit\\${name}.tga`;

export class HudArt {
  private constructor(
    readonly sheets: Readonly<Record<SheetName, Sheet>>, readonly emblem: Sheet | undefined, private readonly phrases: readonly string[],
    readonly fonts: HudFonts, readonly colours: ColourTables,
    /** The countdown's badge and its digits. */
    readonly badge: Picture, readonly numbers: Picture,
    private readonly tips: readonly string[],
  ) {}

  /** A word of the game, or `fallback` where the file has none. */
  word(index: number, fallback = ''): string { return this.phrases[index] || fallback; }

  /** Name and description of a thing in the edge lists: its texts 2 k and 2 k + 1 (0x482760). */
  tip(k: number): { name: string; help: string } { return { name: this.tips[2 * k] ?? '', help: this.tips[2 * k + 1] ?? '' }; }

  /** Throws when a picture is missing. `theme` picks the stone of the bottom panel. */
  static async load(files: GameFiles, theme: string): Promise<HudArt> {
    const names = Object.keys(SHEETS) as SheetName[];
    const sheets = await Promise.all(names.map(async (name) =>
      picture(await files.record(record(SHEETS[name] + (name === 'stone' ? theme : ''))))));
    const emblem = await files.record('Images\\Wappen\\Wappen01.tga').then(picture, () => undefined);
    const texts = (name: string): Promise<string[]> =>
      Promise.all([files.record(`Data\\${name}.dat`), files.record(`Data\\${name}pointer.dat`)])
        .then(([text, pointers]) => parsePhrases(text, pointers), () => []);
    const [phrases, tips] = await Promise.all([texts('ml_phrasen'), texts('ml_tooltips')]);
    const pixels = async (name: string): Promise<Pixels> => decodeImage(0, await files.record(`Images\\${name}.tga`));
    const fontNames = Object.keys(FONTS) as FontName[];
    const fonts = await Promise.all(fontNames.map((name) => pixels(`Fonts\\${FONTS[name].file}`)));
    const [badge, numbers] = await Promise.all([pixels('MenuItems\\1024CountDown'), pixels('Fonts\\1024FontNumber')]);
    return new HudArt(
      Object.fromEntries(names.map((name, i) => [name, sheets[i]!])) as Record<SheetName, Sheet>, emblem, phrases,
      new HudFonts(Object.fromEntries(fontNames.map((name, i) => [name, fonts[i]!])) as Record<FontName, Pixels>),
      colourTables(await files.record('Images\\Special\\Gradients.raw')), pictureOf(badge), pictureOf(numbers), tips,
    );
  }

  release(): void {
    for (const sheet of [...Object.values(this.sheets), this.emblem]) if (sheet) URL.revokeObjectURL(sheet.url);
  }
}
