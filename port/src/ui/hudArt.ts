// Pictures and words of the battle screen, read from the player's own converted Main.cpr (P8.4fh).
import { decodeImage } from '../render/texFile.js';
import type { GameFiles } from '../render/gameFiles.js';
import { SHEETS, type SheetName } from './hudLayout.js';

export interface Sheet { readonly url: string; readonly width: number; readonly height: number }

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

async function picture(file: Uint8Array): Promise<Sheet> {
  const { width, height, rgba } = decodeImage(0, file);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
  return { url: URL.createObjectURL(blob!), width, height };
}

const record = (name: string): string => `Images\\MenuItems\\32Bit\\${name}.tga`;

export class HudArt {
  private constructor(
    readonly sheets: Readonly<Record<SheetName, Sheet>>, readonly emblem: Sheet | undefined, private readonly phrases: readonly string[],
  ) {}

  /** A word of the game, or `fallback` where the file has none. */
  word(index: number, fallback = ''): string { return this.phrases[index] || fallback; }

  /** Throws when a picture is missing. `theme` picks the stone of the bottom panel. */
  static async load(files: GameFiles, theme: string): Promise<HudArt> {
    const names = Object.keys(SHEETS) as SheetName[];
    const sheets = await Promise.all(names.map(async (name) =>
      picture(await files.record(record(SHEETS[name] + (name === 'stone' ? theme : ''))))));
    const emblem = await files.record('Images\\Wappen\\Wappen01.tga').then(picture, () => undefined);
    const phrases = await Promise.all([files.record('Data\\ml_phrasen.dat'), files.record('Data\\ml_phrasenpointer.dat')])
      .then(([text, pointers]) => parsePhrases(text, pointers), () => []);
    return new HudArt(Object.fromEntries(names.map((name, i) => [name, sheets[i]!])) as Record<SheetName, Sheet>, emblem, phrases);
  }

  release(): void {
    for (const sheet of [...Object.values(this.sheets), this.emblem]) if (sheet) URL.revokeObjectURL(sheet.url);
  }
}
