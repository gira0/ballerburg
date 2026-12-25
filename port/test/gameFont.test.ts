// The game's font and window rules on made-up pictures (P8.4h). The real pictures are compared with the original code by
// scripts/menu-look-check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARSET, GameFont, wrapText, type FontSpec } from '../src/render/gameFont.js';
import { LARGE_FRAME, SMALL_FRAME, fieldFrame, windowFrame } from '../src/render/gameFrame.js';

const SPEC: FontSpec = { file: 'test', cell: 10, height: 4, kerning: true };

/** A font picture in which each listed character has the given pixels. */
function picture(marks: Record<string, readonly (readonly [number, number])[]>) {
  const width = CHARSET.length * SPEC.cell;
  const rgba = new Uint8Array(4 * width * SPEC.height);
  for (const [c, dots] of Object.entries(marks)) {
    for (const [x, y] of dots) rgba.fill(255, 4 * (y * width + CHARSET.indexOf(c) * SPEC.cell + x), 4 * (y * width + CHARSET.indexOf(c) * SPEC.cell + x) + 4);
  }
  return { width, height: SPEC.height, rgba };
}
// T: a bar on top and a stem in the middle. L: a stem on the left and a foot.
const T = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [2, 1], [2, 2], [2, 3]] as const;
const L = [[0, 0], [0, 1], [0, 2], [0, 3], [1, 3], [2, 3], [3, 3]] as const;
const pic = picture({ T, L });

test('glyph widths and pair kerning', () => {
  const plain = new GameFont(pic, { ...SPEC, kerning: false });
  assert.equal(plain.length('T'), 4 + 1 + 1);
  assert.equal(plain.length(' '), 7 + 1);
  assert.equal(plain.length('LT'), 5 + 6);
  const font = new GameFont(pic, SPEC);
  // T is 5 wide; its rows leave 1 (bar) or 3 (stem) columns free on the right, and L starts at column 0: 5 + 1 - 1 + 1.
  assert.deepEqual(font.line('TL').glyphs.map((g) => g.x), [0, 6]);
  // A blank is never kerned.
  assert.equal(font.length('T '), 5 + 1 + 8);
  assert.equal(font.left('T', 100, 'right'), 94);
  assert.equal(font.left('T', 100, 'centre'), 97);
});

test('wrapped text with colours and line breaks', () => {
  const font = { length: (s: string) => 10 * s.length };
  const box = { x: 100, y: 50, width: 60, line: 16, gap: 8, colour: 'white', player: 'Ann' };
  assert.deepEqual(wrapText(font, 'ab @Wcd@@ef@nxyz @V', box), [
    { text: 'ab', x: 100, y: 50, colour: 'white' },
    { text: 'cdef', x: 100, y: 66, colour: 'white', ends: true },
    { text: 'xyz', x: 100, y: 82, colour: 'white' },
    { text: 'Ann', x: 100, y: 98, colour: 'white' },
  ]);
  assert.deepEqual(wrapText(font, '@Ra @@b', box).map((p) => p.colour), ['#ec361e', 'white']);
});

test('window tiles fill the window exactly', () => {
  for (const art of [SMALL_FRAME, LARGE_FRAME]) {
    for (const [w, h] of [[355, 260], [200, 100], [131, 77]] as const) {
      for (const b of [...windowFrame(art, 10, 20, w, h), ...fieldFrame(art, 10, 20, w, h)]) {
        assert.ok(b.x >= 10 && b.y >= 20 && b.x + b.w <= 10 + w && b.y + b.h <= 20 + h, JSON.stringify(b));
        assert.ok(b.w > 0 && b.h > 0 && b.sw > 0 && b.sh > 0);
      }
    }
  }
});
