// The game's own result screen (P8.4r; notes/P8.4r-result-screen.md): the won or lost picture (0x4388f0), the
// statistics with their graphs (0x4934c0) and the new medals (0x438d00), drawn on 800 x 600 from the player's own files.

import { GRAPHS, ROW_Y, WORDS, graphOf, statColumns, type Column } from '../campaign/resultModel.js';
import type { Gained } from '../campaign/records.js';
import { FONTS, type FontName, type Pixels } from '../render/gameFont.js';
import { LARGE_FRAME, windowFrame } from '../render/gameFrame.js';
import type { GameFiles } from '../render/gameFiles.js';
import { decodeImage } from '../render/texFile.js';
import type { Sim } from '../sim/state.js';
import { parsePhrases } from './hudArt.js';
import { HudFonts, pictureOf } from './hudText.js';

const WIDTH = 800, HEIGHT = 600;
/** Seconds: the picture fades in for two and stays; a click or key goes on. */
const PICTURE_SECONDS = 7, FADE_SECONDS = 2, MEDAL_SECONDS = 10;
const TAB_X = [27, 152, 277, 401, 526, 652] as const;
const TAB = { y: 336, height: 22, width: 123 } as const;
const BUTTON = { y: 537, width: 155, height: 30, back: 166, again: 326, next: 486 } as const;
const COLUMN = { x: 236, step: 134, name: 55, mark: 16 } as const;
const MARK = [95, 184, 13, 13] as const;

export interface ResultData {
  readonly sim: Sim;
  /** The castle whose player looks at the screen. */
  readonly me: number;
  /** Level style 0..3 of that player, which picks the won or lost picture. */
  readonly style: number;
  name(castle: number): string;
  /** 0xRRGGBB. */
  colour(castle: number): number;
  /** New medals of this round and the name of their owner. */
  readonly medals?: { readonly owner: string; readonly gained: readonly Gained[] };
  /** What the buttons do; a button without an action is not shown. */
  back(): void;
  again?: () => void;
  next?: () => void;
}

interface Art {
  readonly fonts: HudFonts;
  readonly words: readonly string[];
  picture(name: string): Promise<CanvasImageSource | undefined>;
}

const css = (rgb: number): string => `#${rgb.toString(16).padStart(6, '0')}`;

async function loadArt(files: GameFiles): Promise<Art> {
  const names = Object.keys(FONTS) as FontName[];
  const [text, pointers, ...pictures] = await Promise.all([
    files.record('Data\\ml_phrasen.dat'), files.record('Data\\ml_phrasenpointer.dat'),
    ...names.map(async (n) => decodeImage(0, await files.record(`Images\\Fonts\\${FONTS[n].file}.tga`))),
  ] as const);
  const fonts = new HudFonts(Object.fromEntries(names.map((n, i) => [n, pictures[i]!])) as unknown as Record<FontName, Pixels>);
  const cache = new Map<string, Promise<CanvasImageSource | undefined>>();
  const read = async (name: string): Promise<CanvasImageSource> => {
    const bytes = await files.record(name);
    // JPEG files start with FF D8.
    return bytes[0] === 0xff ? createImageBitmap(new Blob([bytes as Uint8Array<ArrayBuffer>]))
      : pictureOf(decodeImage(0, bytes));
  };
  return {
    fonts,
    words: parsePhrases(text, pointers),
    picture: (name) => cache.get(name) ?? cache.set(name, read(`Images\\${name}`).catch((e: Error) => {
      console.info(`result screen: ${e.message}`);
      return undefined;
    })).get(name)!,
  };
}

type Phase = 'picture' | 'table' | 'medals';

export class ResultScreen {
  private readonly canvas = document.createElement('canvas');
  private readonly to: CanvasRenderingContext2D;
  private art: Promise<Art> | undefined;
  private close: (() => void) | undefined;

  constructor(private readonly files: GameFiles) {
    const c = this.canvas;
    c.id = 'resultScreen';
    c.width = WIDTH;
    c.height = HEIGHT;
    c.tabIndex = 0;
    c.style.cssText = 'position:fixed;inset:0;margin:auto;width:min(100vw,133.33vh);height:min(75vw,100vh);z-index:50;'
      + 'touch-action:none;background:#000;box-shadow:0 0 0 100vmax #000';
    this.to = c.getContext('2d')!;
  }

  get shown(): boolean { return this.canvas.isConnected; }

  hide(): void { this.close?.(); }

  /** Shows the screens of a finished match. False when a file they need is not there. */
  async show(data: ResultData): Promise<boolean> {
    this.hide();
    let art: Art;
    try {
      art = await (this.art ??= loadArt(this.files));
    } catch (e) {
      this.art = undefined;
      console.info(`no result screen: ${(e as Error).message}`);
      return false;
    }
    const won = !data.sim.castles[data.me]!.lost;
    const word = (i: number): string => art.words[i] ?? '';
    const [verdict, background, marks, buttons] = await Promise.all([
      art.picture(`MenuItems\\${won ? 'gewonnen' : 'verloren'}${data.style}.jpg`),
      art.picture('MenuItems\\statistik_bck.jpg'),
      art.picture('MenuItems\\32Bit\\mainbuttons03.tga'),
      art.picture('MenuItems\\32Bit\\mainbuttons05.tga'),
    ]);
    if (!verdict || !background) return false;
    const gained = data.medals?.gained ?? [];
    const best = Math.max(0, ...gained.map((g) => g.band));
    const medal = best ? await art.picture(`MenuItems\\Medaille_${['', 'bronze', 'silber', 'gold'][best]}.jpg`) : undefined;
    const window = medal ? await art.picture('MenuItems\\32Bit\\1024Karte.tga') : undefined;

    const { to, canvas } = this;
    const columns = statColumns(data.sim, word);
    let phase: Phase = 'picture', tab = 0, hover = '', started = performance.now(), frame = 0;
    let after: () => void = data.back;

    const write = (font: FontName, text: string, x: number, y: number, colour: string, align: 'left' | 'right' | 'centre' = 'left'): void => {
      if (text) art.fonts.draw(to, font, text, art.fonts.font(font).left(text, x, align), y, colour);
    };
    const fill = (style: string, x: number, y: number, w: number, h: number): void => {
      to.fillStyle = style;
      to.fillRect(x, y, w, h);
    };
    const actions = (): { id: 'back' | 'again' | 'next'; word: number; act: () => void }[] => [
      { id: 'back' as const, word: WORDS.back, act: data.back },
      ...(data.again ? [{ id: 'again' as const, word: WORDS.again, act: data.again }] : []),
      ...(data.next ? [{ id: 'next' as const, word: WORDS.next, act: data.next }] : []),
    ];

    const drawPicture = (seconds: number): void => {
      const a = Math.min(1, seconds / FADE_SECONDS);
      const grey = Math.round(255 * (1 - a));
      fill(`rgb(${grey},${grey},${grey})`, 0, 0, WIDTH, HEIGHT);
      to.globalAlpha = a;
      to.drawImage(verdict, 0, 0, WIDTH, HEIGHT);
      to.globalAlpha = 1;
      write('tiny', word(WORDS.corner), WIDTH - 8, HEIGHT - 24, '#f5f5ff', 'right');
      fill(`rgba(${grey},${grey},${grey},0.75)`, 140, 31, 520, 60);
      write('normal', word(won ? WORDS.won : WORDS.lost), WIDTH / 2, 50, '#f5f5ff', 'centre');
    };

    const column = (c: Column, i: number): void => {
      const x = COLUMN.x + i * COLUMN.step, colour = css(data.colour(c.castle));
      write('small', data.name(c.castle), x, COLUMN.name, colour);
      c.cells.forEach((text, row) => write('small', text, x, ROW_Y[row]!, colour));
      if (!marks) return;
      const mark = (y: number): void => to.drawImage(marks, ...MARK, x - COLUMN.mark, y, MARK[2], MARK[3]);
      if (c.survived) mark(ROW_Y[0]! + 6 - 16);
      c.best.forEach((best, row) => { if (best) mark(ROW_Y[0]! + 6 + 16 * row); });
    };

    const drawTable = (): void => {
      to.drawImage(background, 0, 0, WIDTH, HEIGHT);
      to.globalAlpha = 0.25;
      to.drawImage(verdict, 26, 45, 748, 289, 26, 45, 748, 289);
      to.globalAlpha = 0.19;
      to.drawImage(verdict, 179, 374, 450, 149, 179, 374, 450, 149);
      to.globalAlpha = 1;
      write('normal', word(WORDS.title), WIDTH / 2, 7, '#ffffff', 'centre');
      ROW_Y.forEach((y, row) => write('small', word(WORDS.rows + row), 35, y, '#ffffff'));
      columns.forEach(column);
      TAB_X.forEach((x, i) => {
        const width = i < 5 ? TAB_X[i + 1]! - x - 2 : TAB.width - 2;
        write('small', word(WORDS.tabs + i), x + Math.trunc(TAB.width / 2), TAB.y - 1, i === tab ? '#f5f5ff' : '#000000', 'centre');
        if (i === tab) return;
        fill('rgba(0,0,0,0.25)', x, TAB.y, width, TAB.height);
        fill('#808080', x - 1, TAB.y - 2 + TAB.height, width + 1, 2);
        fill('#000000', x - 1, TAB.y + 1 + TAB.height, TAB.width + 3, 1);
      });
      const graph = graphOf(data.sim, columns, tab);
      graph.lines.forEach((points, i) => {
        to.strokeStyle = css(data.colour(columns[i]!.castle));
        to.lineWidth = 3;
        to.lineCap = 'square';
        to.beginPath();
        points.forEach(([x, y], k) => (k === 0 ? to.moveTo(x, y) : to.lineTo(x, y)));
        to.stroke();
      });
      const unit = GRAPHS[tab]!.unit;
      if (graph.top !== undefined && unit !== undefined) {
        write('normal', `${graph.top} ${word(unit)}`, 162, 375, '#ffffff', 'right');
        write('normal', `${graph.bottom} ${word(unit)}`, 162, 502, '#ffffff', 'right');
      }
      for (const { id, word: text } of actions()) {
        const x = BUTTON[id];
        if (buttons) to.drawImage(buttons, 0, 0, BUTTON.width, BUTTON.height, x, BUTTON.y, BUTTON.width, BUTTON.height);
        write('small', word(text), x + Math.trunc(BUTTON.width / 2), BUTTON.y + 3, hover === id ? '#ffff80' : '#ffffff', 'centre');
      }
    };

    const drawMedals = (): void => {
      to.drawImage(medal!, 0, 0, WIDTH, HEIGHT);
      const height = (gained.length + 4) * 20;
      if (window) {
        for (const { sx, sy, sw, sh, x, y, w, h } of windowFrame(LARGE_FRAME, 140, 40, 520, height)) {
          if (w > 0 && h > 0) to.drawImage(window, sx, sy, sw, sh, x, y, w, h);
        }
      } else fill('rgba(0,0,0,0.6)', 140, 40, 520, height);
      write('small', data.medals!.owner, WIDTH / 2, 60, '#f5f5ff', 'centre');
      [...gained].sort((a, b) => b.band - a.band || a.category - b.category).forEach((g, i) =>
        write('small', `${word(WORDS.medals + g.category)} (${word(WORDS.grades + g.band)})`, WIDTH / 2, 80 + 20 * i, '#f5f5ff', 'centre'));
    };

    const paint = (): void => {
      const seconds = (performance.now() - started) / 1000;
      to.imageSmoothingEnabled = true;
      if (phase === 'picture') {
        drawPicture(seconds);
        if (seconds >= PICTURE_SECONDS) go('table');
      } else if (phase === 'table') drawTable();
      else {
        drawMedals();
        if (seconds >= MEDAL_SECONDS) leave();
      }
    };
    const go = (to_: Phase): void => {
      phase = to_;
      started = performance.now();
      canvas.dataset.phase = phase;
    };
    const tick = (): void => {
      paint();
      if (this.close === close) frame = requestAnimationFrame(tick);
    };
    const leave = (): void => {
      close();
      after();
    };
    const choose = (act: () => void): void => {
      after = act;
      if (medal && data.medals) go('medals');
      else leave();
    };

    const at = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) * WIDTH / r.width, (e.clientY - r.top) * HEIGHT / r.height];
    };
    const inside = ([px, py]: [number, number], x: number, y: number, w: number, h: number): boolean =>
      px >= x && px < x + w && py >= y && py < y + h;
    const over = (p: [number, number]) => actions().find((b) => inside(p, BUTTON[b.id], BUTTON.y, BUTTON.width, BUTTON.height));
    canvas.onpointermove = (e) => { hover = over(at(e))?.id ?? ''; };
    canvas.onpointerdown = (e) => {
      e.preventDefault();
      if (phase === 'picture') return go('table');
      if (phase === 'medals') return leave();
      const p = at(e);
      const chosen = TAB_X.findIndex((x) => inside(p, x, TAB.y, TAB.width - 2, TAB.height));
      if (chosen >= 0) tab = chosen;
      const button = over(p);
      if (button) choose(button.act);
    };
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close();
      else if (phase === 'picture') go('table');
      else if (phase === 'medals') leave();
      else if (e.key >= '1' && e.key <= '6') tab = Number(e.key) - 1;
      else if (e.key === 'Enter') choose((data.next ?? data.back));
      else return;
      e.preventDefault();
      e.stopPropagation();
    };
    const close = (): void => {
      if (this.close !== close) return;
      this.close = undefined;
      cancelAnimationFrame(frame);
      removeEventListener('keydown', key, true);
      canvas.remove();
    };
    this.close = close;
    addEventListener('keydown', key, true);
    canvas.textContent = `${word(won ? WORDS.won : WORDS.lost)} ${columns.map((c) => `${data.name(c.castle)}: ${c.cells.at(-1)}`).join(', ')}`;
    document.body.append(canvas);
    canvas.focus();
    go('picture');
    tick();
    return true;
  }
}
