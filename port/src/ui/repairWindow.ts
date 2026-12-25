// The automatic repair window (P8.3t): the original's on the battle screen, and a plain form in the panel view, which
// also serves touch. Both give the same two orders.
import { castleOf, isOver, orderFor, type Game, type OrderResult } from '../play.js';
import { MAX_GOLD_RESERVE, MAX_PRIORITY, readPriorities, repairLocked, repairRows, type Priorities } from '../sim/repairWindow.js';
import { count } from '../sim/state.js';
import type { HudArt } from './hudArt.js';
import { cssColour, type ColourTables } from './hudMaps.js';
import { TextLine, drawField, stoneWindow, type TextLook } from './hudText.js';

const TYPE_MASON = 0x14;
/** Strings of the game: title, the five rows, the gold reserve. */
const PHRASES = { title: 139, rows: 224, gold: 237 } as const;
const ROW_NAMES = ['Palace', 'Walls and towers', 'Farmhouses and masons', 'Other buildings', 'Weapons'] as const;

const clamp = (v: number, max: number): number => Math.min(max, Math.max(0, v));
const WEAPON_ROW = 4;
/** Colour of a row's icon (0x4569ee, weapons 0x4569ff): the weapons use every second entry of both tables in one. */
export const healthColour = (row: number, health: number, { building, weapon }: ColourTables): string =>
  cssColour(row === WEAPON_ROW ? [...building, ...weapon][2 * health]! : building[health]!);

/** Whether the window can be opened by `side` now. */
export function repairAvailable(game: Game, side: number): boolean {
  const castle = castleOf(game, side), { chapter, level, sim } = game.match;
  return !isOver(game) && !castle.lost && !repairLocked({
    chapter, level, action: sim.inputs.rules.action, masons: count(castle, TYPE_MASON),
    seconds: sim.clock >> 4, minutes: castle.rules.repairMinutes,
  });
}

/** What the window holds while it is open: the game reads the castle's settings once, when it opens. */
class Settings {
  private table: number[];
  private keep: number;

  constructor(private readonly game: Game, private readonly side: number) {
    const { priority, keep } = castleOf(game, side).autoRepair;
    this.table = [...readPriorities(priority)];
    this.keep = keep;
  }

  /** False once the window has to close: another match or player, or the last Steinmetz is gone. */
  stays(game: Game | null): boolean {
    return game === this.game && game.me === this.side && !isOver(this.game) && count(castleOf(this.game, this.side), TYPE_MASON) > 0;
  }

  values(): { priority: readonly number[]; gold: number; rows: ReturnType<typeof repairRows> } {
    return { priority: this.table, gold: 100 * this.keep, rows: repairRows(castleOf(this.game, this.side)) };
  }

  priority(row: number, by: number): OrderResult {
    this.table[row] = clamp(this.table[row]! + by, MAX_PRIORITY);
    const [palace, walls, farms, others, weapons] = this.table as unknown as Priorities;
    return orderFor(this.game, { k: 'priorities', palace, walls, farms, others, weapons });
  }

  reserve(by: number): OrderResult {
    this.keep = clamp(this.keep + by, MAX_GOLD_RESERVE);
    const { threshold } = castleOf(this.game, this.side).autoRepair;
    return orderFor(this.game, { k: 'autoRepair', threshold, keep: this.keep });
  }
}

type Answer = (result: OrderResult, done: string) => void;
const DONE = 'Repair settings changed.';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, text = ''): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

const set = (el: HTMLElement, text: string): void => { if (el.textContent !== text) el.textContent = text; };

// ---- the plain form ----

export interface RepairPage { game(): Game | null; side(): number; answer: Answer }

/** A button that opens the form in `box`. `refresh` belongs in the page's redraw. */
export function mountRepairForm(button: HTMLButtonElement, box: HTMLElement, page: RepairPage): { refresh(): void } {
  let open: Settings | undefined;
  let paint: () => void = () => undefined;
  const close = (): void => {
    open = undefined;
    box.hidden = true;
    button.setAttribute('aria-expanded', 'false');
  };
  const build = (settings: Settings): void => {
    box.replaceChildren();
    element('h3', box, 'Auto repair');
    element('p', box, 'The Steinmetz repairs damaged buildings by himself: 3 first, 0 never.');
    const line = (id: string, step: (by: number) => OrderResult): [HTMLElement, HTMLElement] => {
      const row = element('div', box);
      row.style.cssText = 'display:flex;align-items:center;gap:0.5rem;margin:0.25rem 0';
      const name = element('span', row);
      name.style.flex = '1';
      const button_ = (sign: string, by: number): void => {
        const el = element('button', row, sign);
        el.type = 'button';
        el.dataset.repair = `${id}${sign === '+' ? '+' : '-'}`;
        el.style.minWidth = '2.75rem';
        el.style.minHeight = '2.25rem';
        el.addEventListener('click', () => {
          page.answer(step(by), DONE);
          paint();
        });
      };
      button_('−', -1);
      const value = element('b', row);
      value.style.cssText = 'min-width:3.5rem;text-align:center';
      button_('+', 1);
      return [name, value];
    };
    const rows = ROW_NAMES.map((_, i) => line(`row${i}`, (by) => settings.priority(i, by)));
    const [goldName, gold] = line('gold', (by) => settings.reserve(by));
    goldName.textContent = 'Gold he leaves';
    const shut = element('button', box, 'Close');
    shut.type = 'button';
    shut.addEventListener('click', close);
    paint = () => {
      const values = settings.values();
      rows.forEach(([name, value], i) => {
        const { count: n, health } = values.rows[i]!;
        set(name, `${ROW_NAMES[i]} (${n}${health === undefined ? '' : `, ${Math.round((100 * health) / 255)}%`})`);
        set(value, String(values.priority[i]));
      });
      set(gold, String(values.gold));
    };
    paint();
  };
  button.addEventListener('click', () => {
    const game = page.game();
    if (open || !game || !repairAvailable(game, page.side())) return close();
    open = new Settings(game, page.side());
    build(open);
    box.hidden = false;
    button.setAttribute('aria-expanded', 'true');
  });
  return {
    refresh(): void {
      const game = page.game();
      button.hidden = !game || isOver(game);
      button.disabled = !game || (!open && !repairAvailable(game, page.side()));
      if (!open) return;
      if (!open.stays(game)) return close();
      paint();
    },
  };
}

// ---- the window of the battle screen ----

/** Parts of the middle sheet: x, y, width, height (tools_src/battle_paint.py --calls, screen 7 at width 1024). */
const DOWN = [438, 339, 23, 26], UP = [469, 339, 23, 26], STRIP = [464, 339, 2, 26];
const ICONS = [[0, 408, 25, 22], [0, 430, 22, 15], [0, 466, 16, 19], [0, 485, 22, 20], [0, 445, 25, 21]];
const ICON_AT = [[32, 67], [33, 103], [36, 133], [33, 164], [32, 196]];
/** The signs of the priorities 0 to 3 (cross and one to three marks) lie 20 rows apart. */
const SIGN = { x: 25, y: 428, w: 27, h: 20 };
const ROW_Y = 61, ROW_HEIGHT = 32;
const WIDTH = 512, HEIGHT = 290;
const BAND = 'rgb(200 200 200 / 31%)', ODD_BAND = 'rgb(150 150 150 / 31%)';

const STYLE = `
.gamehud .repair div { pointer-events: none; }
.gamehud .repair { left: calc(50% - 256px); top: calc(50% - 180px); width: ${WIDTH}px; height: ${HEIGHT}px; pointer-events: auto; }
.gamehud .repair button:disabled { filter: none; }
.gamehud .repair .sign { background-blend-mode: multiply; }
.gamehud .repair .tint { -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; }
`;

export class RepairWindow {
  private open_: Settings | undefined;
  private readonly root: HTMLDivElement;
  private readonly paint: ((values: ReturnType<Settings['values']>) => void)[] = [];

  /** `parent` is the root of the battle screen. */
  constructor(parent: HTMLElement, private readonly art: HudArt, private readonly answer: Answer) {
    if (!document.getElementById('repairStyle')) element('style', document.head, STYLE).id = 'repairStyle';
    this.root = element('div', parent);
    this.root.className = 'repair';
    this.root.dataset.hud = 'repairWindow';
    this.root.hidden = true;
    this.build();
  }

  get open(): boolean { return this.open_ !== undefined; }

  show(game: Game, side: number): void {
    if (!repairAvailable(game, side)) return;
    this.open_ = new Settings(game, side);
    this.root.hidden = false;
  }

  close(): void {
    this.open_ = undefined;
    this.root.hidden = true;
  }

  refresh(game: Game): void {
    if (!this.open_) return;
    if (!this.open_.stays(game)) return this.close();
    const values = this.open_.values();
    for (const update of this.paint) update(values);
  }

  private box(x: number, y: number, className = ''): HTMLDivElement {
    const el = element('div', this.root);
    el.className = className;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    return el;
  }

  /** A part of the middle sheet, or with `tint` only its shape in one colour. */
  private cut(el: HTMLElement, [x, y, w, h]: readonly number[], tint = false): void {
    const url = `url(${this.art.sheets.middle.url})`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
    if (tint) {
      el.classList.add('tint');
      el.style.webkitMaskImage = el.style.maskImage = url;
      el.style.webkitMaskPosition = el.style.maskPosition = `${-x!}px ${-y!}px`;
    } else {
      el.style.backgroundImage = url;
      el.style.backgroundPosition = `${-x!}px ${-y!}px`;
    }
  }

  /** The two columns of pixels that the game stretches behind a value. */
  private strip(x: number, y: number, width: number): void {
    const el = this.box(x, y);
    this.cut(el, [0, 0, width, STRIP[3]!]);
    const scale = width / STRIP[2]!, sheet = this.art.sheets.middle;
    el.style.backgroundSize = `${sheet.width * scale}px ${sheet.height}px`;
    el.style.backgroundPosition = `${-STRIP[0]! * scale}px ${-STRIP[1]!}px`;
  }

  private button(id: string, x: number, y: number, part: readonly number[], press: () => OrderResult): void {
    const el = element('button', this.root);
    el.type = 'button';
    el.dataset.hud = id;
    el.setAttribute('aria-label', id);
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.cut(el, part);
    el.addEventListener('click', () => this.answer(press(), DONE));
  }

  private text(x: number, y: number, align: 'left' | 'centre' = 'left', font: TextLook['font'] = 'small'): (value: string) => void {
    const line = new TextLine(this.root, this.art.fonts, { font, colour: '#ffffff', align }, x, y);
    return (value) => line.set(value);
  }

  private build(): void {
    const word = (index: number, fallback: string): string => this.art.word(index, fallback);
    const { image } = this.art.sheets.map;
    const stone = stoneWindow(image, WIDTH, HEIGHT);
    this.root.appendChild(stone);
    const to = stone.getContext('2d')!;
    const band = (y: number, colour: string): void => {
      to.fillStyle = colour;
      to.fillRect(24, y, 464, ROW_HEIGHT);
    };
    this.text(256, 20, 'centre', 'normal')(word(PHRASES.title, 'Auto repair'));
    ROW_NAMES.forEach((name, i) => {
      const y = ROW_Y + i * ROW_HEIGHT;
      band(y, i % 2 ? ODD_BAND : BAND);
      const icon = this.box(ICON_AT[i]![0]!, ICON_AT[i]![1]!);
      this.cut(icon, ICONS[i]!, true);
      const number = this.text(86, y + 6, 'centre');
      this.text(140, y + 6)(word(PHRASES.rows + i, name));
      this.button(`repairDown${i}`, 409, y + 4, DOWN, () => this.open_!.priority(i, -1));
      this.strip(432, y + 4, 29);
      const sign = this.box(433, y + 7, 'sign');
      this.button(`repairUp${i}`, 461, y + 4, UP, () => this.open_!.priority(i, 1));
      this.paint.push((values) => {
        const { count: n, health } = values.rows[i]!;
        number(String(n));
        icon.style.backgroundColor = healthColour(i, health ?? 0, this.art.colours);
        const level = values.priority[i]!;
        // The sheet's sign is grey on grey; the game multiplies it with red or green.
        this.cut(sign, [SIGN.x, SIGN.y + level * SIGN.h, SIGN.w, SIGN.h]);
        sign.dataset.level = String(level);
        sign.style.backgroundColor = level === 0 ? '#f00' : '#0f0';
      });
    });
    drawField(to, image, [22, 58, 468, 166]);
    band(230, BAND);
    drawField(to, image, [22, 230, 468, 34]);
    this.text(36, 236)(word(PHRASES.gold, 'Gold he leaves'));
    this.button('reserveDown', 369, 234, DOWN, () => this.open_!.reserve(-1));
    this.strip(392, 234, 69);
    const gold = this.text(426, 236, 'centre');
    this.button('reserveUp', 461, 234, UP, () => this.open_!.reserve(1));
    this.paint.push((values) => gold(String(values.gold)));
  }
}
