// The game's battle screen over the 3D picture (P8.4fh; notes/P8.4fh-battle-screen.md): top bar, compass, the bottom
// panel with the two castle maps and the castle or weapon view, the two edge panels and the info line, where the
// original draws them, with pictures and words from the player's own files. The orders go through the page.
import type { Aim } from '../aim.js';
import { fullDurability } from '../damage.js';
import { HUMAN, buy, castleOf, currentAim, dismissWeapon, giveGold, pieceName, repairCell, setTax, sideName, status, weaponsOf, isOver,
  type Game, type OrderResult } from '../play.js';
import { footprint } from '../removal.js';
import { TICK_SECONDS } from '../sounds.js';
import { flightText } from '../flightControls.js';
import { HoldRepeat, type AimStep } from '../touch.js';
import { WEAPON_STATE, cellCentre, weaponCentre, type SimCastle } from '../sim/state.js';
import { WEAPON_COST, of } from '../sim/tables.js';
import { repairOffer } from '../sim/orders.js';
import { windAt } from '../sim/wind.js';
import { TYPE_ZEPPELIN } from '../sim/zeppelin.js';
import { buyMenu, type MatchControls } from './matchControls.js';
import { enemiesOf } from './magicMenu.js';
import type { HudArt } from './hudArt.js';
import * as L from './hudLayout.js';
import { RepairWindow, repairAvailable } from './repairWindow.js';
import { conditionPercent, counters, digits, enemyMapPoint, enemyMapWorld, ownMapCell, stepWeapon } from './hudModel.js';

/** What the screen needs from the page. */
export interface HudHost {
  game(): Game | null;
  controls(): MatchControls | undefined;
  slot(): number;
  chooseSlot(slot: number): void;
  aim(): Aim;
  setAim(aim: Aim): void;
  /** Steers the chosen zeppelin: a step of the aim buttons, or a world point to fly to. */
  steer(to: AimStep | readonly [number, number]): void;
  fire(): void;
  answer(result: OrderResult, done: string): void;
  redraw(): void;
  /** Camera: to a castle, to a world point, and the direction it looks in (radians). */
  lookAtCastle(side: number): void;
  lookAt(x: number, z: number): void;
  yaw(): number;
  /** Where the player's last shot came down, in world units. */
  lastImpact(): readonly [number, number] | undefined;
  /** The view from the chosen weapon. */
  lookAtWeapon(): void;
  /** Whether the chosen weapon's last shot came down somewhere, and the look there while the button is held. */
  hasHit(): boolean;
  showHit(on: boolean): void;
  /** The wide view behind a zeppelin, for its bomb: whether it is on, and switching it. */
  wideView(): boolean;
  switchWide(): void;
  magic(): (() => void) | undefined;
  research(): (() => void) | undefined;
  /** The goal of the chosen level, '' without one. */
  goal(): string;
  news(): string;
  restart(): void;
  usePanel(): void;
  /** Puts the talking head into the compass (P8.4j). */
  head?(compass: HTMLElement, disc: string): void;
}

export type Screen = 'castle' | 'weapon' | 'buildings' | 'weapons';
type Window = 'support' | 'mission' | 'options';

const FIRST_WEAPON = 0x22;

function box(parent: HTMLElement, className = ''): HTMLDivElement {
  const div = document.createElement('div');
  div.className = className;
  parent.appendChild(div);
  return div;
}

function place(el: HTMLElement, [x, y]: L.At, w?: number, h?: number): void {
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  if (w !== undefined) el.style.width = `${w}px`;
  if (h !== undefined) el.style.height = `${h}px`;
}

const percentColour = (p: number): string => `hsl(${Math.round(1.1 * p)} 75% 45%)`;

export class BattleHud {
  screen: Screen = 'castle';
  private window: Window | undefined;
  private repairWindow!: RepairWindow;
  readonly root: HTMLDivElement;
  private readonly hold = new HoldRepeat({ set: (run, ms) => window.setTimeout(run, ms), clear: (id) => window.clearTimeout(id) });
  /** Longest reload seen per slot, the full length of its bar. */
  private readonly reloads = new Map<number, number>();
  private sure = false;
  private scale = 1;
  private readonly paint: (() => void)[] = [];

  constructor(parent: HTMLElement, private readonly art: HudArt, private readonly host: HudHost) {
    this.root = box(parent, 'gamehud');
    this.root.id = 'gameHud';
    this.build();
  }

  remove(): void {
    this.hold.stop();
    this.root.remove();
    this.art.release();
  }

  /** Fits the screen into a stage of this size in CSS pixels. */
  resize(width: number, height: number): void {
    this.scale = L.hudScale(width, height);
    this.root.style.width = `${width / this.scale}px`;
    this.root.style.height = `${height / this.scale}px`;
    this.root.style.transform = `scale(${this.scale})`;
  }

  /** Presses a button of the right panel, if it is on (the F keys, P8.5m). */
  press(id: L.PanelId): boolean {
    const el = this.root.querySelector<HTMLButtonElement>(`[data-hud="${id}"]`);
    if (!el || el.disabled) return false;
    el.click();
    return true;
  }

  /** Closes the window over the screen; false when none is open. */
  closeWindow(): boolean {
    if (this.window === undefined && !this.repairWindow.open) return false;
    this.window = undefined;
    this.repairWindow.close();
    this.host.redraw();
    return true;
  }

  show(screen: Screen): void {
    this.screen = screen;
    this.sure = false;
    this.repairWindow.close();
    if (screen !== 'buildings' && screen !== 'weapons') this.host.controls()?.stopPlacing();
    this.host.redraw();
  }

  refresh(): void {
    if (!this.host.game()) return;
    // A weapon tapped in the picture or a lost one changes what the middle piece is about.
    if (this.screen === 'weapon' && !this.weapon()) this.screen = 'castle';
    for (const update of this.paint) update();
  }

  // ---- building blocks ----

  private cut(el: HTMLElement, [sheet, x, y, w, h]: L.Part): void {
    el.style.backgroundImage = `url(${this.art.sheets[sheet].url})`;
    el.style.backgroundPosition = `${-x}px ${-y}px`;
    el.style.width = `${w}px`;
    el.style.height = `${h}px`;
  }

  private picture(parent: HTMLElement, { part, at }: L.Piece): HTMLDivElement {
    const el = box(parent);
    this.cut(el, part);
    place(el, at);
    return el;
  }

  private group(className: string): HTMLDivElement {
    return box(this.root, `group ${className}`);
  }

  /** A button cut from a sheet. With `rows` its looks under the mouse, pressed and off follow below. */
  private button(parent: HTMLElement, id: string, { part, at }: L.Piece, press: () => void, rows?: number): HTMLButtonElement {
    const el = document.createElement('button');
    el.type = 'button';
    el.dataset.hud = id;
    parent.appendChild(el);
    place(el, at);
    this.cut(el, part);
    if (rows !== undefined) {
      const [, x, y] = part;
      for (const [name, row] of [['--up', 0], ['--over', 1], ['--down', 2], ['--off', 3]] as const) {
        el.style.setProperty(name, `${-x}px ${-(y + row * rows)}px`);
      }
      el.classList.add('looks');
      el.style.backgroundPosition = '';
    }
    el.addEventListener('click', press);
    return el;
  }

  /** A button that goes on while it is held. */
  private held(parent: HTMLElement, id: string, piece: L.Piece, press: (event?: PointerEvent) => void): HTMLButtonElement {
    const el = this.button(parent, id, piece, () => undefined);
    el.addEventListener('pointerdown', (event) => { if (event.button === 0) this.hold.start(() => press(event)); });
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(end, () => this.hold.stop());
    el.addEventListener('click', (event) => { if (event.detail === 0) press(); });
    return el;
  }

  private text(parent: HTMLElement, at: L.At, align: 'left' | 'centre' = 'left'): (value: string) => void {
    const el = box(parent, `text ${align}`);
    place(el, at);
    return (value) => { if (el.textContent !== value) el.textContent = value; };
  }

  private barButton(parent: HTMLElement, id: string, at: L.At, press: () => void): HTMLButtonElement {
    const el = this.button(parent, id, { part: L.BAR_PART, at }, press, L.ROW_STEP);
    el.classList.add('label');
    return el;
  }

  // ---- the parts of the screen ----

  private build(): void {
    this.buildTop();
    this.buildCompass();
    this.buildBottom();
    this.buildPanels();
    this.buildWindows();
    this.repairWindow = new RepairWindow(this.root, this.art, (result, done) => this.host.answer(result, done));
    this.paint.push(() => this.repairWindow.refresh(this.host.game()!));
  }

  private buildTop(): void {
    const top = this.group('top');
    for (const icon of L.TOP.icons) this.picture(top, icon);
    const [gold, people, weapons] = L.TOP.texts.map((at) => this.text(top, at));
    this.paint.push(() => {
      const game = this.host.game()!;
      const { wealth, weapons: held, weaponCap } = castleOf(game, HUMAN);
      gold!(String(wealth.gold));
      people!(String(wealth.people));
      weapons!(`${held.filter(Boolean).length}/${weaponCap}`);
    });
  }

  private buildCompass(): void {
    const side = this.group('compass');
    this.picture(side, L.COMPASS.disc);
    this.host.head?.(side, this.art.sheets.compass.url);
    const markers = new Map<number, HTMLDivElement>();
    const arrow = box(side, 'wind');
    this.picture(side, L.COMPASS.windBox);
    const strength = this.text(side, [909, 100], 'centre');
    place(arrow, [L.COMPASS.centre[0] - 4, L.COMPASS.centre[1] - 44]);
    this.paint.push(() => {
      const game = this.host.game()!;
      const { castles } = game.match.sim;
      const yaw = this.host.yaw();
      const own = castleOf(game, HUMAN);
      const [ox, oz] = castleCentre(own);
      for (const i of enemiesOf(game)) {
        let marker = markers.get(i);
        if (!marker) markers.set(i, marker = this.picture(side, { part: L.COMPASS.marker, at: [0, 0] }));
        const [x, z] = castleCentre(castles[i]!);
        const turn = Math.atan2(x - ox, z - oz) - yaw; // up on the disc is the way the camera looks
        const [cx, cy] = L.COMPASS.centre;
        place(marker, [cx - 13 + L.COMPASS.radius * Math.sin(turn), cy - 15 - L.COMPASS.radius * Math.cos(turn)]);
      }
      for (const [i, marker] of markers) marker.hidden = !enemiesOf(game).includes(i);
      const [wx, wz] = windAt(game.match.sim, game.match.sim.clock);
      const force = Math.round(Math.hypot(wx, wz));
      arrow.hidden = force === 0;
      arrow.style.transform = `rotate(${Math.atan2(wx, wz) - yaw}rad)`;
      strength(String(force));
    });
  }

  private buildBottom(): void {
    const stone = box(this.root, 'stone');
    stone.style.backgroundImage = `url(${this.art.sheets.stone.url})`;
    const bottom = this.group('bottom');
    for (const piece of L.BOTTOM_ART) this.picture(bottom, piece);
    this.buildMaps(bottom);
    this.buildBar(bottom);
    this.buildCentre(bottom);
    this.buildGauges(bottom);
    this.buildInfo(bottom);
  }

  private buildMaps(bottom: HTMLElement): void {
    const map = (id: string, at: L.At, pick: (x: number, y: number) => void): CanvasRenderingContext2D => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = L.MAPS.size;
      canvas.dataset.hud = id;
      place(canvas, at);
      bottom.appendChild(canvas);
      canvas.addEventListener('pointerdown', (event) => {
        const r = canvas.getBoundingClientRect();
        pick(((event.clientX - r.left) / r.width) * L.MAPS.size, ((event.clientY - r.top) / r.height) * L.MAPS.size);
      });
      return canvas.getContext('2d')!;
    };
    const own = map('ownMap', L.MAPS.own, (x, y) => this.pickOwn(x, y));
    const other = map('enemyMap', L.MAPS.enemy, (x, y) => this.pickEnemy(x, y));
    this.paint.push(() => {
      const game = this.host.game()!;
      const me = castleOf(game, HUMAN);
      const enemy = this.enemy();
      own.fillStyle = other.fillStyle = '#000';
      own.fillRect(0, 0, L.MAPS.size, L.MAPS.size);
      other.fillRect(0, 0, L.MAPS.size, L.MAPS.size);
      const step = L.MAPS.cell;
      const square = (to: CanvasRenderingContext2D, x: number, y: number, n: number, colour: string): void => {
        to.fillStyle = colour;
        to.fillRect(Math.round(x), Math.round(y), n * step - 1, n * step - 1);
      };
      for (const cell of me.cells) {
        if (!cell) continue;
        const hurt = conditionPercent(cell.durability, fullDurability(cell.type));
        square(own, 1 + cell.b * step, 1 + (L.MAPS.down + cell.c) * step, footprint(cell.type) || 1,
          hurt >= 100 ? '#4f8cff' : percentColour(hurt));
      }
      for (const w of me.weapons) if (w && !w.flight) square(own, 1 + w.b * step, 1 + (L.MAPS.down + w.c) * step, 2, '#ffd21f');
      const chosen = this.host.controls()?.selection() ? this.host.controls()!.marks()[0] : undefined;
      if (chosen) {
        own.strokeStyle = '#fff';
        own.lineWidth = 2;
        own.strokeRect(chosen.b * step, (L.MAPS.down + chosen.c) * step, chosen.size * step + 1, chosen.size * step + 1);
      }
      if (!enemy) return;
      const spot = (x: number, z: number, n: number, colour: string): void => {
        const [px, py] = enemyMapPoint(me, enemy.castle, x, z);
        square(other, px - (n * step) / 2, py - (n * step) / 2, n, colour);
      };
      for (const cell of enemy.castle.cells) if (cell) spot(...cellCentre(cell), footprint(cell.type) || 1, '#e0524c');
      for (const w of enemy.castle.weapons) if (w && !w.flight) spot(...weaponCentre(enemy.castle, w), 2, '#ffd0cd');
      const hit = this.host.lastImpact();
      if (hit) spot(...(hit as [number, number]), 1, '#fff');
    });
  }

  private buildBar(bottom: HTMLElement): void {
    const word = (index: number, fallback: string): string => this.art.word(index, fallback);
    const tear = this.barButton(bottom, 'tearDown', L.BAR.tearDown, () => this.tearDown());
    const repair = this.barButton(bottom, 'repair', L.BAR.repair, () => this.repair());
    const back = this.barButton(bottom, 'back', L.BAR.back, () => this.show('castle'));
    const turn = this.barButton(bottom, 'turn', L.BAR.repair, () => this.host.controls()?.turnPlacing());
    const reset = this.barButton(bottom, 'reset', L.BAR.reset, () => this.reset());
    const flying = (): boolean => this.weapon()?.flight !== undefined;
    const view = this.barButton(bottom, 'hitView', L.BAR.hitView, () => { if (flying()) this.host.switchWide(); });
    view.addEventListener('pointerdown', () => { if (!flying()) this.host.showHit(true); });
    for (const end of ['pointerup', 'pointerleave', 'pointercancel']) view.addEventListener(end, () => this.host.showHit(false));
    back.textContent = word(L.PHRASES.back, 'Zurück');
    turn.textContent = 'Drehen';
    reset.textContent = word(L.PHRASES.reset, 'Zurücksetzen');
    this.paint.push(() => {
      const listing = this.screen === 'buildings' || this.screen === 'weapons';
      const target = this.target();
      // The repair window has the castle view's bar with only the way back.
      tear.hidden = repair.hidden = listing || this.repairWindow.open;
      back.hidden = !listing && !this.repairWindow.open;
      turn.hidden = !this.host.controls()?.placing;
      reset.hidden = view.hidden = this.screen !== 'weapon';
      tear.disabled = !target;
      repair.disabled = target?.repair === undefined;
      tear.textContent = this.sure ? 'Sicher?' : word(L.PHRASES.tearDown, 'Abreißen');
      const price = target?.repair === undefined ? '' : ` (${target.repair})`;
      repair.textContent = word(L.PHRASES.repair, 'Reparieren') + price;
      view.disabled = !flying() && !this.host.hasHit();
      view.textContent = !flying() ? word(L.PHRASES.hitView, 'Trefferansicht')
        : this.host.wideView() ? word(L.PHRASES.flightView, 'Flugansicht') : word(L.PHRASES.bombView, 'Zielansicht');
    });
  }

  private buildCentre(bottom: HTMLElement): void {
    const centre = this.picture(bottom, { part: L.CENTRE.castle, at: L.CENTRE.at });
    const castle = box(bottom);
    this.button(castle, 'taxDown', L.TAX_DOWN, () => this.tax(-5));
    this.button(castle, 'taxUp', L.TAX_UP, () => this.tax(5));
    const rate = this.text(castle, L.TAX_TEXT, 'centre');
    if (this.art.emblem) {
      const emblem = box(castle);
      emblem.style.backgroundImage = `url(${this.art.emblem.url})`;
      place(emblem, L.EMBLEM, this.art.emblem.width, this.art.emblem.height);
    }

    const weapon = box(bottom);
    const turn = (heading: number, value: number): void => this.step(heading, value);
    this.held(weapon, 'left', L.ARROWS.left, () => turn(1, 0));
    this.held(weapon, 'right', L.ARROWS.right, () => turn(-1, 0));
    this.held(weapon, 'up', L.ARROWS.up, () => turn(0, 1));
    this.held(weapon, 'down', L.ARROWS.down, () => turn(0, -1));
    const side = (event: PointerEvent | undefined): number => {
      if (!event) return 1;
      const r = (event.target as HTMLElement).getBoundingClientRect();
      return event.clientX < r.left + r.width / 2 ? -1 : 1;
    };
    this.held(weapon, 'headingDial', L.DIALS[0]!, (event) => turn(-10 * side(event), 0));
    this.held(weapon, 'valueDial', L.DIALS[1]!, (event) => turn(0, 10 * side(event)));
    const cycle = (by: number): void => {
      const game = this.host.game()!;
      const list = weaponsOf(game);
      const at = list.findIndex((w) => w.slot === this.host.slot());
      const next = list[(at + by + list.length) % list.length];
      if (next) this.host.chooseSlot(next.slot);
    };
    this.button(weapon, 'previous', L.ARROWS.previous, () => cycle(-1));
    this.button(weapon, 'next', L.ARROWS.next, () => cycle(1));
    const fire = this.button(weapon, 'fire', L.FIRE, () => this.host.fire(), L.FIRE_STEP);
    const wheels = [...L.DIGITS.heading, ...L.DIGITS.value].map((x) => this.picture(weapon, { part: L.DIGITS.part, at: [x, L.DIGITS.y] }));

    this.paint.push(() => {
      const aiming = this.screen === 'weapon';
      this.cut(centre, aiming ? L.CENTRE.weapon : L.CENTRE.castle);
      castle.hidden = aiming;
      weapon.hidden = !aiming;
      const game = this.host.game()!;
      rate(`${castleOf(game, HUMAN).tax}%`);
      const w = this.weapon();
      if (!aiming || !w) return;
      const view = weaponsOf(game).find((v) => v.slot === this.host.slot());
      fire.disabled = isOver(game) || game.waiting.has(this.host.slot()) || !['turning', undefined].includes(view?.refusal);
      const { heading, value } = counters(this.host.aim(), w.type, castleOf(game, HUMAN).start.type);
      [...digits(heading), ...digits(value)].forEach((d, i) => {
        const [, x, y] = L.DIGITS.part;
        wheels[i]!.style.backgroundPosition = `${-x}px ${-(y + d * L.DIGITS.step)}px`;
      });
    });
  }

  private buildGauges(bottom: HTMLElement): void {
    const [width, height] = L.GAUGES.trackSize;
    const gauge = (g: typeof L.GAUGES.left): ((percent: number | undefined, label: string) => void) => {
      const root = box(bottom);
      this.picture(root, g.frame);
      const track = box(root, 'track');
      place(track, g.track, width, height);
      const fill = box(track, 'fill');
      const label = this.text(root, g.text, 'centre');
      return (percent, words) => {
        root.hidden = percent === undefined;
        fill.style.width = `${percent ?? 0}%`;
        fill.style.background = percentColour(percent ?? 0);
        label(words);
      };
    };
    const left = gauge(L.GAUGES.left), right = gauge(L.GAUGES.right);
    this.paint.push(() => {
      const game = this.host.game()!;
      const me = castleOf(game, HUMAN);
      if (this.screen === 'weapon') {
        const w = this.weapon();
        if (!w) return;
        const under = w.flight ? undefined : me.cells.find((c) => c && c.b === w.b && c.c === w.c);
        right(under ? conditionPercent(under.durability, fullDurability(under.type)) : undefined, pieceName(w.type));
        const count = w.state === WEAPON_STATE.reloading ? w.countdown : 0;
        const full = Math.max(count, count > 0 ? this.reloads.get(this.host.slot()) ?? 0 : 0);
        this.reloads.set(this.host.slot(), full);
        if (w.flight) left(w.flight.loaded ? 100 : 0, flightText(me, w.flight));
        else if (count > 0) left(Math.round(100 * (1 - count / full)), `${this.art.word(L.PHRASES.reloading, 'Lädt nach')} ${Math.ceil(count * TICK_SECONDS)} s`);
        else left(100, `${this.art.word(L.PHRASES.ready, 'Bereit')}: ${of(WEAPON_COST, w.type)} Gold`);
        return;
      }
      const picked = this.host.controls()?.selection();
      const percent = picked ? Math.round((100 * picked.durability) / picked.full) : undefined;
      left(percent, picked ? picked.name : '');
      right(picked?.weapon ? conditionPercent(picked.durability, picked.full) : undefined, picked?.weapon ? 'Waffe' : '');
    });
  }

  private buildInfo(bottom: HTMLElement): void {
    this.picture(bottom, L.INFO.left);
    const middle = this.picture(bottom, L.INFO.middle);
    const [sheet, x, y] = L.INFO.middle.part;
    const sheetSize = this.art.sheets[sheet];
    middle.style.width = `${L.INFO.middleWidth}px`;
    // One column of the sheet, stretched.
    middle.style.backgroundSize = `${sheetSize.width * L.INFO.middleWidth}px ${sheetSize.height}px`;
    middle.style.backgroundPosition = `${-x * L.INFO.middleWidth}px ${-y}px`;
    this.picture(bottom, L.INFO.right);
    const info = this.text(bottom, L.INFO.text);
    this.paint.push(() => {
      const game = this.host.game()!;
      const { result, tick } = status(game);
      const seconds = Math.floor(tick * TICK_SECONDS);
      const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
      info(`${time}  ${result || this.host.news()}`);
    });
  }

  private buildPanels(): void {
    const right = this.group('right');
    right.tabIndex = -1;
    const actions: Record<L.PanelId, { press(): void; on(): boolean }> = {
      options: { press: () => this.open('options'), on: () => true },
      support: { press: () => this.open('support'), on: () => true },
      mission: { press: () => this.open('mission'), on: () => this.host.goal() !== '' },
      magic: { press: () => this.host.magic()?.(), on: () => this.host.magic() !== undefined },
      research: { press: () => this.host.research()?.(), on: () => this.host.research() !== undefined },
      autorepair: { press: () => this.openRepair(), on: () => repairAvailable(this.host.game()!, HUMAN) },
      weapons: { press: () => this.show('weapons'), on: () => true },
      buildings: { press: () => this.show('buildings'), on: () => true },
      weaponView: { press: () => this.weaponView(), on: () => weaponsOf(this.host.game()!).length > 0 },
      castleView: { press: () => this.castleView(), on: () => true },
    };
    L.RIGHT_PANEL.forEach(({ id, phrase }, i) => {
      const y = L.RIGHT.y + i * L.RIGHT.pitch;
      const el = this.button(right, id, { part: L.RIGHT.part, at: [0, y] }, () => actions[id].press(), L.ROW_STEP);
      el.classList.add('label');
      el.textContent = this.art.word(phrase, id);
      this.paint.push(() => { el.disabled = !actions[id].on(); });
    });

    const left = this.group('left');
    const entries = Array.from({ length: L.LEFT.max }, (_, i) => {
      const at: L.At = [0, L.LEFT.y - i * L.LEFT.pitch];
      const el = this.button(left, `entry${i}`, { part: L.LEFT.menu, at }, () => entry.press(i), L.ROW_STEP);
      el.classList.add('label');
      const bar = box(el, 'reload');
      const label = box(el, 'name');
      return { el, bar, label };
    });
    const entry = { press: (_: number) => undefined as void };
    this.paint.push(() => {
      const game = this.host.game()!;
      const listing = this.screen === 'buildings' || this.screen === 'weapons';
      left.classList.toggle('open', listing);
      let rows: { name: string; on: boolean; chosen: boolean; ready: number; press(): void }[];
      if (listing) {
        const gold = castleOf(game, HUMAN).wealth.gold;
        rows = buyMenu(game)
          .filter((b) => (b.type >= FIRST_WEAPON) === (this.screen === 'weapons'))
          .map((b) => ({
            name: `${b.name}  ${b.cost}`, on: !isOver(game) && gold >= b.cost, chosen: this.host.controls()?.placing?.type === b.type,
            ready: 0, press: () => this.choosePiece(b.type, b.name),
          }));
      } else {
        rows = weaponsOf(game).map((w) => ({
          name: w.name, on: true, chosen: this.screen === 'weapon' && w.slot === this.host.slot(),
          ready: w.reload > 0 ? 1 - w.reload / Math.max(w.reload, this.reloads.get(w.slot) ?? w.reload) : 1,
          press: () => { this.host.chooseSlot(w.slot); this.show('weapon'); },
        }));
      }
      entry.press = (i) => rows[i]?.press();
      entries.forEach(({ el, bar, label }, i) => {
        const row = rows[i];
        el.hidden = !row;
        if (!row) return;
        el.disabled = !row.on;
        el.classList.toggle('chosen', row.chosen);
        const part = listing ? L.LEFT.menu : L.LEFT.weapon;
        for (const [name, look] of [['--up', 0], ['--over', 1], ['--down', 2], ['--off', 3]] as const) {
          el.style.setProperty(name, `${-part[1]}px ${-(part[2] + look * L.ROW_STEP)}px`);
        }
        bar.hidden = listing;
        bar.style.width = `${Math.round(150 * row.ready)}px`;
        if (label.textContent !== row.name) label.textContent = row.name;
      });
    });
  }

  private buildWindows(): void {
    const window_ = box(this.root, 'window');
    let shown = '';
    this.paint.push(() => {
      window_.hidden = this.window === undefined;
      if (this.window === undefined) {
        shown = '';
        return;
      }
      const game = this.host.game()!;
      const others = game.match.sim.castles.flatMap((c, side) => (side === HUMAN || c.lost ? [] : [side]));
      const key = `${this.window} ${others.join()}`;
      if (key === shown) return;
      shown = key;
      window_.replaceChildren();
      const add = (tag: string, text: string): HTMLElement => {
        const el = document.createElement(tag);
        el.textContent = text;
        window_.appendChild(el);
        return el;
      };
      const order = (id: string, text: string, press: () => void): void => {
        const el = add('button', text);
        el.dataset.hud = id;
        el.addEventListener('click', press);
      };
      if (this.window === 'support') {
        add('h3', this.art.word(161, 'Unterstützen'));
        add('p', 'Sends 1000 gold to another castle. It needs a Schatzkammer.');
        for (const side of others) {
          order(`give${side}`, `1000 Gold: ${sideName(game, side)}`, () => this.host.answer(giveGold(game, side), 'Gold sent.'));
        }
      } else if (this.window === 'mission') {
        add('h3', this.art.word(162, 'Mission'));
        add('p', this.host.goal());
      } else {
        add('h3', this.art.word(160, 'Optionen'));
        order('restart', 'Restart match', () => { this.window = undefined; this.host.restart(); });
        order('panel', 'Plain panel', () => this.host.usePanel());
      }
      order('close', 'Close', () => { this.window = undefined; this.host.redraw(); });
    });
  }

  // ---- orders ----

  private weapon() {
    const game = this.host.game();
    return game ? castleOf(game, HUMAN).weapons[this.host.slot()] : undefined;
  }

  private enemy(): { side: number; castle: SimCastle } | undefined {
    const game = this.host.game()!;
    const side = enemiesOf(game)[0];
    return side === undefined ? undefined : { side, castle: castleOf(game, side) };
  }

  /** What Tear down and Repair act on: the weapon of the weapon view, else the chosen building. */
  private target(): { repair: number | undefined; tear(): OrderResult; fix(): OrderResult } | undefined {
    const game = this.host.game();
    const controls = this.host.controls();
    if (!game || !controls || isOver(game)) return undefined;
    if (this.screen === 'weapon') {
      const w = this.weapon(), me = castleOf(game, HUMAN);
      if (!w) return undefined;
      const index = w.flight ? -1 : me.cells.findIndex((c) => c && c.b === w.b && c.c === w.c);
      const offer = index < 0 || game.match.sim.inputs.rules.action ? undefined : repairOffer(me, index);
      return {
        repair: offer && offer.units > 0 ? offer.spend : undefined,
        tear: () => dismissWeapon(game, this.host.slot()), fix: () => repairCell(game, index),
      };
    }
    const picked = controls.selection();
    return picked && { repair: picked.repair, tear: () => controls.tearDown(), fix: () => controls.repair() };
  }

  /** Tearing down cannot be undone: the button asks once more. */
  private tearDown(): void {
    const target = this.target();
    if (!target) return;
    this.sure = !this.sure;
    if (this.sure) this.host.redraw();
    else this.host.answer(target.tear(), 'Torn down.');
  }

  private repair(): void {
    const target = this.target();
    this.sure = false;
    if (target) this.host.answer(target.fix(), 'Repair ordered.');
  }

  private tax(by: number): void {
    const game = this.host.game()!;
    const tax = Math.min(80, Math.max(0, castleOf(game, HUMAN).tax + by));
    this.host.answer(setTax(game, tax), `Tax ${tax}%.`);
  }

  /** A zeppelin needs no place, it hovers over the palace. */
  private choosePiece(type: number, name: string): void {
    if (type === TYPE_ZEPPELIN) {
      this.host.answer(buy(this.host.game()!, type), `Bought: ${name}.`);
      return;
    }
    this.host.controls()?.startPlacing(type);
    this.host.redraw();
  }

  private step(turn: number, raise: number): void {
    const game = this.host.game()!, w = this.weapon();
    if (w?.flight) this.host.steer(turn > 0 ? 'left' : turn < 0 ? 'right' : raise > 0 ? 'up' : 'down');
    else if (w) this.host.setAim(stepWeapon(this.host.aim(), w.type, castleOf(game, HUMAN).start.type, turn, raise));
  }

  private reset(): void {
    const aim = currentAim(this.host.game()!, this.host.slot());
    if (aim) this.host.setAim(aim);
  }

  /** Over the castle view, like the game's screen 7. */
  private openRepair(): void {
    this.window = undefined;
    this.show('castle');
    this.repairWindow.show(this.host.game()!, HUMAN);
    this.host.redraw();
  }

  private open(window_: Window): void {
    this.repairWindow.close();
    this.window = this.window === window_ ? undefined : window_;
    this.host.redraw();
  }

  private weaponView(): void {
    const list = weaponsOf(this.host.game()!);
    if (list.length === 0) return;
    if (!list.some((w) => w.slot === this.host.slot())) this.host.chooseSlot(list[0]!.slot);
    this.show('weapon');
    this.host.lookAtWeapon();
  }

  private castleView(): void {
    this.window = undefined;
    this.host.controls()?.deselect();
    this.host.lookAtCastle(HUMAN);
    this.show('castle');
  }

  private pickOwn(x: number, y: number): void {
    const cell = ownMapCell(x, y), controls = this.host.controls(), game = this.host.game();
    if (!cell || !controls || !game) return;
    const me = castleOf(game, HUMAN);
    const [b, c] = cell;
    const index = me.cells.findIndex((it) => {
      const n = it ? footprint(it.type) || 1 : 0;
      return it && b >= it.b && b < it.b + n && c >= it.c && c < it.c + n;
    });
    if (index < 0) return;
    const tap = controls.tap({ side: HUMAN, cell: index, at: cellCentre(me.cells[index]!) }, this.host.slot());
    if (tap.kind === 'weapon') this.host.chooseSlot(tap.slot);
    this.show(tap.kind === 'weapon' ? 'weapon' : 'castle');
  }

  /** A press on the enemy map aims the chosen weapon there, or without one looks there. */
  private pickEnemy(x: number, y: number): void {
    const enemy = this.enemy(), game = this.host.game();
    if (!enemy || !game) return;
    const at = enemyMapWorld(castleOf(game, HUMAN), enemy.castle, x, y);
    const controls = this.host.controls();
    if (this.screen !== 'weapon' || !controls || !this.weapon()) {
      this.host.lookAt(...at);
      return;
    }
    const tap = controls.tap({ side: enemy.side, at }, this.host.slot());
    if (tap.kind === 'target') this.host.setAim(tap.aim);
    else if (tap.kind === 'course') this.host.steer(at);
  }
}

/** Middle of what stands of a castle, in world units. */
function castleCentre(castle: SimCastle): [number, number] {
  const cells = castle.cells.filter((c) => c !== undefined);
  const spots = cells.map((c) => cellCentre(c!));
  const sum = spots.reduce(([x, z], [cx, cz]) => [x + cx, z + cz], [0, 0]);
  return [sum[0]! / (spots.length || 1), sum[1]! / (spots.length || 1)];
}
