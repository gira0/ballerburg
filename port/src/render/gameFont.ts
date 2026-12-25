// The game's bitmap fonts (P8.4h): glyph widths and pair kerning as d3d_Dll.dll 0x500ec10 computes them from the font
// picture, text widths (0x500f610), alignment (0x500f570) and the word-wrapped text box of the game (0x458ae0).
// Pure functions over pixels: drawing is up to the caller.

/** Every character with a glyph, in the order of the cells of a font picture (string at 0x522850). */
export const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,!?:;_+-*/=()[]<>"\'$%&#ÄÖÜäöüß ';
/** Characters that keep their full width next to any other (d3d_Dll.dll 0x50682e8). Three of them have no glyph and
 *  therefore count as the first one, so "A" is not kerned either. */
const UNKERNED = '+-*/\\#~!"§$%&/()= ';

export interface FontSpec {
  /** Name in Images\Fonts. */
  readonly file: string;
  readonly cell: number;
  readonly height: number;
  readonly kerning: boolean;
}

/** The fonts the game creates at 0x435a75..0x435af2. */
export const FONTS = {
  small: { file: '1024Font_12', cell: 20, height: 20, kerning: true },
  normal: { file: '1024Font_14', cell: 20, height: 20, kerning: true },
  tiny: { file: 'Font640', cell: 18, height: 20, kerning: false },
} as const satisfies Record<string, FontSpec>;
export type FontName = keyof typeof FONTS;

const SPACING = 1;
const BLANK = 7;

export interface Pixels { readonly width: number; readonly height: number; readonly rgba: Uint8Array }

/** One glyph to draw: the cell's left `width` columns go to `x`. */
export interface Glyph { readonly source: number; readonly width: number; readonly x: number }

export type Align = 'left' | 'right' | 'centre';

export class GameFont {
  readonly height: number;
  private readonly cell: number;
  private readonly index = new Map<string, number>();
  private readonly widths: number[] = [];
  /** advance[a * count + b]: from glyph a to a following b; empty without kerning. */
  private readonly advance: number[] = [];

  constructor(picture: Pixels, spec: FontSpec) {
    this.cell = spec.cell;
    this.height = spec.height;
    const count = Math.min(CHARSET.length, Math.floor(picture.width / spec.cell));
    if (count === 0 || picture.height < spec.height) throw new Error(`font ${spec.file}: picture too small`);
    for (let i = 0; i < count; i++) this.index.set(CHARSET[i]!, i);
    for (let i = 0; i < count; i++) this.widths.push(glyphWidth(picture, spec, i));
    if (spec.kerning) this.kern(picture, count);
    for (let i = 0; i < count; i++) this.widths[i]! += 1;
  }

  private kern(picture: Pixels, count: number): void {
    const gaps = this.widths.map((width, i) => rowGaps(picture, this.cell, this.height, i, width));
    const free = Array.from({ length: count }, (_, i) => i === 0 || UNKERNED.includes(CHARSET[i]!));
    for (let a = 0; a < count; a++) {
      for (let b = 0; b < count; b++) {
        const width = this.widths[a]!;
        let gap = width;
        for (let y = 0; y < this.height; y++) gap = Math.min(gap, gaps[a]!.right[y]! + gaps[b]!.left[y]!);
        this.advance.push(free[a] || free[b] ? width + SPACING : width + SPACING - gap + 1);
      }
    }
  }

  /** The glyphs of a line that starts at x = 0, and its width. A character without a glyph shows as the first one. */
  line(text: string): { glyphs: Glyph[]; width: number } {
    const glyphs: Glyph[] = [];
    let x = 0;
    for (let i = 0; i < text.length; i++) {
      const at = this.index.get(text[i]!) ?? 0;
      const next = i + 1 < text.length ? this.index.get(text[i + 1]!) ?? 0 : 0;
      const width = this.widths[at]!;
      glyphs.push({ source: at * this.cell, width, x });
      // Glyph 0 as the follower switches kerning off, as in the original.
      x += this.advance.length > 0 && next > 0 ? this.advance[at * this.widths.length + next]! : width;
    }
    return { glyphs, width: x };
  }

  length(text: string): number { return this.line(text).width; }

  /** Left edge of a line whose anchor is `x`. */
  left(text: string, x: number, align: Align): number {
    if (align === 'left') return x;
    const width = this.length(text);
    return x - (align === 'right' ? width : width >> 1);
  }
}

const at = (p: Pixels, x: number, y: number): number => 4 * (y * p.width + x);

/** Last column with a visible pixel plus the spacing. The original adds green, red and alpha as one byte. */
function glyphWidth(p: Pixels, spec: FontSpec, i: number): number {
  let last = 0;
  for (let y = 0; y < spec.height; y++) {
    for (let x = last + 1; x < spec.cell; x++) {
      const o = at(p, i * spec.cell + x, y);
      if (((p.rgba[o]! + p.rgba[o + 1]! + p.rgba[o + 3]!) & 0xff) !== 0) last = x;
    }
  }
  return last === 0 ? BLANK : last + SPACING;
}

function rowGaps(p: Pixels, cell: number, height: number, i: number, width: number): { left: number[]; right: number[] } {
  const left: number[] = [], right: number[] = [];
  for (let y = 0; y < height; y++) {
    let l = width, r = width;
    for (let x = 0; x <= width; x++) {
      const o = at(p, i * cell + x, y);
      if (o + 3 >= p.rgba.length || p.rgba[o]! + p.rgba[o + 1]! + p.rgba[o + 2]! + p.rgba[o + 3]! === 0) continue;
      l = Math.min(l, x);
      r = Math.min(r, width - x);
    }
    left.push(l);
    right.push(r);
  }
  return { left, right };
}

/** Colours behind "@x" in the game's texts, for text boxes (0x458ae0). "@@" goes back to the box's own colour. */
export const TEXT_COLOURS: Readonly<Record<string, string>> = {
  B: '#6eaafa', G: '#24e105', R: '#ec361e', S: '#000000', W: '#f5f5ff', Y: '#f3e115',
};

export interface TextPiece {
  readonly text: string; readonly x: number; readonly y: number; readonly colour: string;
  /** A "@n" follows at once: the game draws such a word without its shadow (0x458ae0). */
  readonly ends?: boolean;
}

/** Offset and colour of the shadow under every word of a text box. */
export const TEXT_SHADOW = { offset: 2, colour: 'rgba(0,0,0,0.769)' } as const;

export interface TextBox {
  readonly x: number; readonly y: number; readonly width: number;
  /** Distance of two lines, and the gap between two words. */
  readonly line: number; readonly gap: number;
  readonly colour: string;
  /** Stands for "@V". */
  readonly player?: string;
}

/** Breaks a text with colour codes and "@n" into words at their places, as the game does. */
export function wrapText(font: Pick<GameFont, 'length'>, text: string, box: TextBox): TextPiece[] {
  const out: TextPiece[] = [];
  let { x, y, colour } = box;
  let word = '';
  const put = (ends = false): void => {
    if (word === '') return;
    const width = font.length(word);
    if (x + width > box.x + box.width) { x = box.x; y += box.line; }
    out.push({ text: word, x, y, colour, ...(ends && { ends }) });
    x += width;
    word = '';
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === ' ') {
      if (word !== '') { put(); x += box.gap; }
    } else if (c === '@') {
      const code = text[++i] ?? '';
      if (code === 'n') { put(true); x = box.x; y += box.line; }
      else if (code === '@') colour = box.colour;
      else if (code === 'V') word = box.player ?? '';
      else colour = TEXT_COLOURS[code] ?? colour;
    } else word += c;
  }
  put();
  return out;
}
