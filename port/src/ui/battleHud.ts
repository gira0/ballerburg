// The game's battle screen over the 3D picture (P8.4fh, P8.4fi; notes/P8.4fh-battle-screen.md and
// notes/P8.4fi-battle-screen-look.md; pages of the left edge: notes/P8.4fp-support-options-pages.md): top bar, compass, the bottom panel with the two castle maps and the castle or weapon
// view, the two edge panels, the info line with its log and the countdown, where the original draws them, with pictures,
// fonts and words from the player's own files. The orders go through the page.
import type { Aim } from '../aim.js';
import { castleGridToWorld } from '../castles.js';
import { fullDurability } from '../damage.js';
import { buy, castleOf, changeTax, dismissWeapon, giveGold, isOver, lastShotAim, repairCell, sideName, status, weaponList, weaponsOf,
  type Game, type OrderResult } from '../play.js';
import { GRID_COLS, GRID_ROWS, footprint } from '../removal.js';
import { flightText, type Turn } from '../flightControls.js';
import { HoldRepeat } from '../touch.js';
import { STATE } from '../sim/queue.js';
import { reloadTicks } from '../sim/sim.js';
import { TYPE_PALACE, TYPE_SUPERWEAPON, cellCentre, count, type SimAction, type SimCastle, type SimCell } from '../sim/state.js';
import { repairOffer, shotCost } from '../sim/orders.js';
import { GIFT_GOLD } from '../sim/economy.js';
import { researchTicks } from '../sim/research.js';
import { windAt } from '../sim/wind.js';
import { TYPE_ZEPPELIN, type Flight } from '../sim/zeppelin.js';
import { settings } from '../settings.js';
import { RESEARCH_SECONDS, spellInfo } from '../spells.js';
import { asksForTarget, buyEntries, rivalsOf, type BuyEntry, type BuyPage } from './buildMenu.js';
import { BuildWindow, type BuildInfo } from './buildWindow.js';
import { pressMagic } from './magicMenu.js';
import type { MatchControls } from './matchControls.js';
import type { HudArt } from './hudArt.js';
import { LAST_WIND_COLOUR, LETTERS_AT, WIND_COLOUR, castleMarker, letterSpot, windArrow } from './hudCompass.js';
import { BAR_WIDTH, READY_COLOUR, RELOADING_COLOUR, RESEARCH_COLOUR, TEXT_POOR, TRACK_COLOUR, conditionBar, progressBar, shownCountdown,
  type Bar } from './hudGauges.js';
import * as L from './hudLayout.js';
import { clockBeeps, cutToWidth, supportOpen, supportRows } from './hudPages.js';
import { addHudStyle } from './hudStyle.js';
import { condition, cssColour, facedCastle, gridLines, gridToMap, hiddenCells, mapToGrid, mapTurn, otherSquares, ownSquares,
  targetMark, weaponCondition, weaponSpot, type Square, type TargetMark } from './hudMaps.js';
import { counters, digits, greyCounters, ownMapCell, SHOT_GREY, stepWeapon } from './hudModel.js';
import { castleName, realmPhrase, teamColour } from './hudNames.js';
import { TextLine, canvasOf, drawTextBox, stoneWindow, tinted, type Picture, type TextLook } from './hudText.js';
import { LOG_LINES, fading, type MessageLog } from './messages.js';
import { RepairWindow, repairAvailable } from './repairWindow.js';
import { pressResearch } from './researchMenu.js';
import { SoundWindow } from './soundWindow.js';
import { TutorialHud, type TutorialFace } from './tutorialHud.js';
import type { PreviewWish } from '../render/previewPainter.js';

/** What the screen needs from the page. */
export interface HudHost {
  game(): Game | null;
  controls(): MatchControls | undefined;
  slot(): number;
  chooseSlot(slot: number): void;
  aim(): Aim;
  setAim(aim: Aim): void;
  /** Steers the chosen zeppelin: a step of the aim buttons, or a world point to fly to. */
  steer(to: Turn): void;
  fire(): void;
  answer(result: OrderResult, done: string): void;
  redraw(): void;
  /** The running tutorial, if the match is one. */
  tutorial?(): TutorialFace | undefined;
  /** One of the two maps was pressed (the tutorials ask for it). */
  mapPressed?(): void;
  /** Camera: to a castle, to a world point, and the direction it looks in (radians). */
  lookAtCastle(side: number): void;
  lookAt(x: number, z: number): void;
  yaw(): number;
  /** Where the chosen weapon's last shot came down, in world units. */
  lastImpact(): readonly [number, number] | undefined;
  /** The view from the chosen weapon. */
  lookAtWeapon(): void;
  /** The look at that place while the button is held. */
  showHit(on: boolean): void;
  /** The wide view behind a zeppelin, for its bomb: whether it is on, and switching it. */
  wideView(): boolean;
  switchWide(): void;
  /** The turning model of the build window, undefined for none. */
  preview(wish: PreviewWish | undefined): void;
  /** The look from the magic tower to a rival, undefined for the way back. */
  lookFromTower(rival: number | undefined): void;
  /** The goal of the chosen level, '' without one. */
  goal(): string;
  /** What the game told the player, for the info line. */
  log: MessageLog;
  /** What a person's castle is called. */
  person(side: number): string;
  /** Absent when nobody can start the match again alone (network). */
  restart?(): void;
  usePanel(): void;
  /** Leaves the match for the menu. */
  leave(): void;
  /** Gives the match up (only in a network game). */
  giveUp?(): void;
  /** In a game in turns: whose turn runs, and its seconds left (hudPages.ts turnSeconds). */
  turnClock?(): { side: number; seconds: number } | undefined;
  /** The beep of the turn clock's last seconds. */
  beep?(): void;
  /** Puts the talking head into the compass (P8.4j). */
  head?(compass: HTMLElement, disc: string): void;
}

export type Screen = 'castle' | 'weapon' | 'target' | 'support' | 'options' | 'sound' | BuyPage;
/** Pages that go back to where the player came from. */
const PAGES: readonly Screen[] = ['support', 'options', 'sound'];

/** An entry of the left edge. */
interface Row {
  readonly name: string;
  readonly on: boolean;
  readonly chosen?: boolean;
  /** The name's own colour, also when the entry is off. */
  readonly colour?: string;
  readonly bar?: Bar;
  press(): void;
}

const INVENTOR = 0x1a, MAGIC_TOWER = 0x1b;
/** The button under the work gauge of a selected inventor or magic tower: its menu, and its word when the game has none. */
const ROOM_MENUS: Partial<Record<number, { phrase: number; name: string; screen: Screen }>> = {
  [INVENTOR]: { phrase: 164, name: 'Forschung', screen: 'research' },
  [MAGIC_TOWER]: { phrase: 163, name: 'Magie', screen: 'magic' },
};
const BUY_PAGES: readonly Screen[] = ['buildings', 'weapons', 'magic', 'research'] satisfies BuyPage[];
const isBuyPage = (screen: Screen): screen is BuyPage => BUY_PAGES.includes(screen);

/** Looks of the texts (colours at the calls listed in the notes). */
const WHITE = '#ffffff', BLACK = '#000000', LIGHT = '#ffeb9b', FULL = '#f03232';
const LABEL: TextLook = { font: 'tiny', colour: BLACK, over: LIGHT, align: 'centre' };
const VALUE: TextLook = { font: 'small', colour: WHITE };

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

export class BattleHud {
  screen: Screen = 'castle';
  /** The view before a page of the right edge was opened. */
  private before: Screen = 'castle';
  private goalOpen = false;
  private repairWindow!: RepairWindow;
  private soundWindow!: SoundWindow;
  private tutorialHud!: TutorialHud;
  private buildWindow!: BuildWindow;
  /** What the left list shows on a buy page, and the entry under the mouse. */
  private listed: readonly BuyEntry[] = [];
  private pointed: number | undefined;
  /** The entries of the support page. */
  private supports: readonly Row[] = [];
  /** A spell that waits for its target, and the castle that is offered. */
  private aimed: { readonly spell: string; rival: number } | undefined;
  readonly root: HTMLDivElement;
  private readonly hold = new HoldRepeat({ set: (run, ms) => window.setTimeout(run, ms), clear: (id) => window.clearTimeout(id) });
  private logOpen = false;
  private sure = false;
  private scale = 1;
  private readonly paint: (() => void)[] = [];

  constructor(parent: HTMLElement, private readonly art: HudArt, private readonly host: HudHost) {
    addHudStyle();
    this.root = box(parent, 'gamehud');
    this.root.id = 'gameHud';
    this.build();
  }

  remove(): void {
    this.hold.stop();
    this.soundWindow.release();
    this.tutorialHud.remove();
    this.buildWindow.show(undefined);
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
  press(id: L.PanelId | 'log'): boolean {
    const el = this.root.querySelector<HTMLButtonElement>(`[data-hud="${id}"]`);
    if (!el || el.disabled) return false;
    el.click();
    return true;
  }

  /** Closes the window or page over the screen; false when none is open. */
  closeWindow(): boolean {
    if (PAGES.includes(this.screen)) {
      this.back();
      return true;
    }
    if (!this.goalOpen && !this.repairWindow.open) return false;
    this.goalOpen = false;
    this.repairWindow.close();
    this.host.redraw();
    return true;
  }

  show(screen: Screen): void {
    if (this.screen === 'target' && screen !== 'target') {
      this.aimed = undefined;
      this.host.lookFromTower(undefined);
    }
    this.screen = screen;
    this.sure = false;
    this.repairWindow.close();
    this.host.controls()?.stopPlacing();
    this.host.redraw();
  }

  /** The other player takes over (HotSeat): nothing stays open or chosen. */
  handOver(): void {
    this.hold.stop();
    this.repairWindow.close();
    this.screen = 'castle';
    this.goalOpen = false;
    this.sure = false;
  }

  /** Opens a page of the right edge, or closes it when it is open. */
  private open(page: Screen): void {
    if (this.screen === page) return this.back();
    if (!PAGES.includes(this.screen)) this.before = this.screen === 'weapon' ? 'weapon' : 'castle';
    this.goalOpen = false;
    this.show(page);
  }

  private back(): void {
    if (PAGES.includes(this.screen)) this.show(this.before);
    else this.show(this.screen === 'target' ? 'magic' : 'castle');
  }

  refresh(): void {
    if (!this.host.game()) return;
    // A weapon tapped in the picture or a lost one changes what the middle piece is about.
    if (this.screen === 'weapon' && !this.weapon()) this.screen = 'castle';
    if (this.screen === 'target') this.checkTarget();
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

  private text([x, y]: L.At, parent: HTMLElement, look: TextLook): TextLine {
    return new TextLine(parent, this.art.fonts, look, x, y);
  }

  private word(index: number): string { return this.art.word(index); }

  /** The castle whose screen this is; in HotSeat it changes with the turn. */
  private get me(): number { return this.host.game()!.me; }

  /** A button of the bottom bar, with the setter of its text. */
  private barButton(parent: HTMLElement, id: string, at: L.At, press: () => void): { el: HTMLButtonElement; label: (text: string) => void } {
    const el = this.button(parent, id, { part: L.BAR_PART, at }, press, L.ROW_STEP);
    const line = this.text([L.BAR_PART[3] / 2, 4], el, LABEL);
    return { el, label: (text) => { line.set(text); el.setAttribute('aria-label', text); } };
  }

  private canvas(parent: HTMLElement, id: string, at: L.At, width: number, height: number): CanvasRenderingContext2D {
    const canvas = canvasOf(width, height);
    canvas.dataset.hud = id;
    place(canvas, at);
    parent.appendChild(canvas);
    return canvas.getContext('2d')!;
  }

  // ---- the parts of the screen ----

  private build(): void {
    this.buildTop();
    this.buildCompass();
    this.buildBottom();
    this.buildPanels();
    this.buildWindow = new BuildWindow(this.root, this.art, (wish) => this.host.preview(wish));
    this.buildGoal();
    this.buildTutorial();
    this.soundWindow = new SoundWindow(this.root, this.art, settings);
    this.paint.push(() => this.soundWindow.refresh(this.screen === 'sound'));
    this.repairWindow = new RepairWindow(this.root, this.art, (result, done) => this.host.answer(result, done));
    this.paint.push(() => this.repairWindow.refresh(this.host.game()!));
  }

  private buildTop(): void {
    const top = this.group('top');
    for (const icon of L.TOP.icons) this.picture(top, icon);
    const [gold, people, weapons] = L.TOP.texts.map((at) => this.text(at, top, VALUE));
    const room = (line: TextLine, value: number, most: number): void => line.set(`${value} (${most})`, value < most ? WHITE : FULL);
    this.paint.push(() => {
      const { wealth, tax, weapons: held, weaponCap } = castleOf(this.host.game()!, this.me);
      gold!.set(`${wealth.gold + (wealth.usesPots ? wealth.unassigned : 0)} (${tax}%)`);
      room(people!, wealth.people, wealth.peopleRoom);
      room(weapons!, held.filter(Boolean).length, weaponCap);
    });
    this.buildBadge(top);
  }

  /** The countdown of a Superwaffe, else the clock of a game in turns. */
  private buildBadge(top: HTMLElement): void {
    const { at, number, digit } = L.BADGE;
    const { badge, numbers } = this.art;
    const to = this.canvas(top, 'countdown', at, badge.width, badge.height);
    let shown = '';
    let seconds = 0;
    this.paint.push(() => {
      const game = this.host.game()!;
      const turn = this.host.turnClock?.();
      if (turn && clockBeeps(seconds, turn.seconds)) this.host.beep?.();
      seconds = turn?.seconds ?? 0;
      const next = shownCountdown(countdowns(game)) ?? (turn && { side: turn.side, count: turn.seconds });
      to.canvas.hidden = next === undefined;
      const key = next ? `${next.side} ${next.count}` : '';
      if (!next || key === shown) return;
      shown = key;
      const text = String(next.count);
      to.canvas.textContent = text;
      to.clearRect(0, 0, badge.width, badge.height);
      to.drawImage(badge, 0, 0);
      const colour = cssColour(teamColour(game, next.side));
      const left = number[0] - at[0] - ((text.length * digit[0]) >> 1);
      [...text].forEach((d, i) =>
        to.drawImage(tinted(numbers, colour, [Number(d) * digit[0], 0, ...digit]), left + i * digit[0], number[1] - at[1]));
    });
  }

  private buildCompass(): void {
    const side = this.group('compass');
    this.picture(side, L.COMPASS.disc);
    this.host.head?.(side, this.art.sheets.compass.url);
    const [mark, mx, my, mw, mh] = L.COMPASS.marker;
    const { at, size } = L.COMPASS.turning;
    const to = this.canvas(side, 'compass', at, size, size);
    this.picture(side, L.COMPASS.windBox);
    const strength = this.text(L.COMPASS.strength, side, { ...VALUE, align: 'centre' });
    const markers = new Map<string, Picture>();
    const letters = LETTERS_AT.map(({ letter, phrase, way }) => ({ text: this.word(phrase) || letter, way }));
    to.canvas.textContent = letters.map(({ text }) => text).join(' ');
    let shown = '';
    this.paint.push(() => {
      const game = this.host.game()!;
      const { sim } = game.match;
      const { castles } = sim;
      const yaw = this.host.yaw();
      const seen = [...castles.keys()].filter((i) => i !== this.me && castles[i]!.cells.some((c) => c?.type === TYPE_PALACE));
      const { sky } = sim.magic.weather;
      const wind = windAt(sim, sim.clock);
      const w = this.screen === 'weapon' ? this.weapon() : undefined;
      const last = w && !w.flight && w.track.power > 0 ? w.track.wind : undefined;
      // The original centres the compass on a chosen zeppelin (screen 6, the zeppelin's record at +0x0c and +0x10), else on the castle.
      const own = w?.flight ? [w.flight.pos[0], w.flight.pos[2]] as const : castleMiddle(castles[this.me]!);
      const key = JSON.stringify([yaw, seen, sky, wind, last, own]);
      if (key === shown) return;
      shown = key;
      to.setTransform(1, 0, 0, 1, 0, 0);
      to.clearRect(0, 0, size, size);
      to.setTransform(1, 0, 0, 1, -at[0], -at[1]);
      for (const i of seen) {
        const colour = cssColour(teamColour(game, i));
        let marker = markers.get(colour);
        if (!marker) markers.set(colour, marker = tinted(this.art.sheets[mark].image, colour, [mx, my, mw, mh]));
        const [x, z] = castleMiddle(castles[i]!);
        to.drawImage(marker, ...castleMarker(x - own[0], z - own[1], yaw));
      }
      if (sky > 0) {
        for (const [blow, colour] of [[last, LAST_WIND_COLOUR], [wind, WIND_COLOUR]] as const) {
          if (!blow || (blow[0] === 0 && blow[1] === 0)) continue;
          to.fillStyle = colour;
          to.beginPath();
          for (const point of windArrow(blow, yaw)) to.lineTo(...point);
          to.fill();
        }
      }
      strength.set(String(sky));
      for (const { text, way } of letters) {
        const [x, y] = letterSpot(way, yaw);
        this.art.fonts.draw(to, 'small', text, this.art.fonts.font('small').left(text, x, 'centre'), y, WHITE);
      }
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
      const to = this.canvas(bottom, id, at, L.MAPS.size, L.MAPS.size);
      to.canvas.addEventListener('pointerdown', (event) => {
        const r = to.canvas.getBoundingClientRect();
        pick(((event.clientX - r.left) / r.width) * L.MAPS.size, ((event.clientY - r.top) / r.height) * L.MAPS.size);
      });
      return to;
    };
    const own = map('ownMap', L.MAPS.own, (x, y) => this.pickOwn(x, y));
    const other = map('enemyMap', L.MAPS.enemy, (x, y) => this.pickEnemy(x, y));
    const captions = L.CAPTIONS.y.map((y) => {
      const look: TextLook = { font: 'tiny', colour: WHITE, align: 'right' };
      const shadow = this.text([L.CAPTIONS.x + 1, y + 1], bottom, { ...look, colour: BLACK });
      shadow.opacity = 0.77;
      return { shadow, line: this.text([L.CAPTIONS.x, y], bottom, look) };
    });
    const caption = (i: number, text: string, colour: string): void => {
      captions[i]!.shadow.set(text);
      captions[i]!.line.set(text, colour);
    };
    this.paint.push(() => {
      const game = this.host.game()!;
      const me = castleOf(game, this.me);
      drawMap(own, 0, ownSquares(me, this.art.colours));
      const chosen = this.host.controls()?.selection() ? this.host.controls()!.marks()[0] : undefined;
      if (chosen) {
        // The original's frame breathes between grey and white with the time.
        const grey = 0xbf + Math.round(0x40 * Math.sin(performance.now() / 200));
        own.strokeStyle = `rgb(${grey} ${grey} ${grey})`;
        own.lineWidth = 2;
        const [x, y] = gridToMap(0, chosen.b, chosen.c), side = chosen.size * L.MAPS.cell + 1;
        own.strokeRect(x - 1, y - 1, side, side);
      }
      const faced = this.faced();
      if (!faced) {
        drawMap(other);
        for (const i of captions.keys()) caption(i, '', WHITE);
        return;
      }
      const { side, castle, turn } = faced;
      const front = (((me.cpu.directions >> (4 * side)) & 0xf) - 2 * castle.start.type) & 7;
      drawMap(other, turn, otherSquares(castle, this.art.colours, { turn, hidden: hiddenCells(castle, front), weaponTable: strongColours(game) }));
      const w = this.screen === 'weapon' ? this.weapon() : undefined;
      const hit = w && !w.flight && !game.waiting.has(this.host.slot()) ? this.host.lastImpact() : undefined;
      if (w && hit) this.drawTarget(other, targetMark(turn, castle.start, w.type, hit));
      const ally = castle.team === me.team;
      caption(0, this.art.word(ally ? L.PHRASES.ally : L.PHRASES.enemy, ally ? 'Verbündeter' : 'Gegner'), ally ? '#c8ffc8' : '#ffc8c8');
      caption(1, this.nameOf(side), cssColour(teamColour(game, side)));
      caption(2, this.word(realmPhrase(game, side)), '#ffffd4');
    });
  }

  private drawTarget(to: CanvasRenderingContext2D, mark: TargetMark): void {
    to.fillStyle = 'rgb(255 255 255 / 63%)';
    if (mark.kind === 'point') {
      to.fillRect(mark.x - 1, mark.y - 1, 3, 3);
    } else if (mark.kind === 'disc') {
      to.save();
      to.beginPath();
      to.rect(0, 0, L.MAPS.size, L.MAPS.size);
      to.clip();
      // Eight triangles, as the original draws it.
      to.beginPath();
      for (let i = 0; i < 8; i++) to.lineTo(mark.x + mark.radius * Math.cos((i * Math.PI) / 4), mark.y - mark.radius * Math.sin((i * Math.PI) / 4));
      to.fill();
      to.restore();
    } else {
      const [sheet, x, y, w, h] = L.TARGET_ARROWS[mark.way]!;
      to.globalAlpha = 0.63;
      to.drawImage(this.art.sheets[sheet].image, x, y, w, h, mark.x - (w >> 1), mark.y - (h >> 1), w, h);
      to.globalAlpha = 1;
    }
  }

  private nameOf(side: number): string {
    return castleName(this.host.game()!, side, (i) => this.word(i), (i) => this.host.person(i));
  }

  private buildBar(bottom: HTMLElement): void {
    const word = (index: number, fallback: string): string => this.art.word(index, fallback);
    const tear = this.barButton(bottom, 'tearDown', L.BAR.tearDown, () => this.tearDown());
    const repair = this.barButton(bottom, 'repair', L.BAR.repair, () => this.repair());
    const back = this.barButton(bottom, 'back', L.BAR.back, () => this.back());
    const turn = this.barButton(bottom, 'turn', L.BAR.repair, () => this.host.controls()?.turnPlacing());
    // On a zeppelin this is the switch that loads its bomb (phrase 242, the original's button 1005); elsewhere it resets the aim.
    const reset = this.barButton(bottom, 'reset', L.BAR.reset, () => this.resetOrLoad());
    const flying = (): boolean => this.weapon()?.flight !== undefined;
    const view = this.barButton(bottom, 'hitView', L.BAR.hitView, () => { if (flying()) this.host.switchWide(); });
    view.el.addEventListener('pointerdown', () => { if (!flying()) this.host.showHit(true); });
    for (const end of ['pointerup', 'pointerleave', 'pointercancel']) view.el.addEventListener(end, () => this.host.showHit(false));
    back.label(word(L.PHRASES.back, 'Zurück'));
    turn.label('Drehen');
    reset.label(word(L.PHRASES.reset, 'Zurücksetzen'));
    this.paint.push(() => {
      const listing = isBuyPage(this.screen) || this.screen === 'target' || PAGES.includes(this.screen);
      const target = this.target();
      // The repair window has the castle view's bar with only the way back.
      const { open } = this.repairWindow;
      tear.el.hidden = repair.el.hidden = listing || open;
      back.el.hidden = !listing && !open;
      turn.el.hidden = !this.host.controls()?.placing;
      const bomb = this.weapon()?.flight;
      reset.el.hidden = view.el.hidden = this.screen !== 'weapon';
      reset.label(bomb ? word(L.PHRASES.loadBomb, 'Bombe laden') : word(L.PHRASES.reset, 'Zurücksetzen'));
      reset.el.disabled = bomb !== undefined && !this.canLoad(bomb);
      tear.el.disabled = !target;
      repair.el.disabled = target?.repair === undefined;
      tear.label(this.sure ? 'Sicher?' : word(L.PHRASES.tearDown, 'Abreißen'));
      const price = target?.repair === undefined ? '' : ` (${target.repair})`;
      repair.label(word(L.PHRASES.repair, 'Reparieren') + price);
      view.el.disabled = !flying() && this.host.lastImpact() === undefined;
      view.label(!flying() ? word(L.PHRASES.hitView, 'Trefferansicht')
        : this.host.wideView() ? word(L.PHRASES.flightView, 'Flugansicht') : word(L.PHRASES.bombView, 'Zielansicht'));
    });
  }

  private buildCentre(bottom: HTMLElement): void {
    const centre = this.picture(bottom, { part: L.CENTRE.castle, at: L.CENTRE.at });
    const castle = box(bottom);
    this.button(castle, 'taxDown', L.TAX_DOWN, () => this.tax(-5));
    this.button(castle, 'taxUp', L.TAX_UP, () => this.tax(5));
    const rate = this.text(L.TAX_TEXT, castle, { ...VALUE, align: 'centre' });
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
      const list = weaponList(game, this.me);
      const at = list.findIndex((w) => w.slot === this.host.slot());
      const next = list[(at + by + list.length) % list.length];
      if (next) this.host.chooseSlot(next.slot);
    };
    this.button(weapon, 'previous', L.ARROWS.previous, () => cycle(-1));
    this.button(weapon, 'next', L.ARROWS.next, () => cycle(1));
    const fire = this.button(weapon, 'fire', L.FIRE, () => this.host.fire(), L.FIRE_STEP);
    const target = this.buildTarget(bottom);
    const wheels = [...L.DIGITS.heading, ...L.DIGITS.value].map((x) => this.picture(weapon, { part: L.DIGITS.part, at: [x, L.DIGITS.y] }));

    this.paint.push(() => {
      const aiming = this.screen === 'weapon';
      this.cut(centre, aiming ? L.CENTRE.weapon : this.screen === 'target' ? L.CENTRE.magic : L.CENTRE.castle);
      castle.hidden = this.screen === 'target' || aiming;
      target();
      weapon.hidden = !aiming;
      const game = this.host.game()!;
      rate.set(`${castleOf(game, this.me).tax}%`);
      const w = this.weapon();
      if (!aiming || !w) return;
      const view = weaponsOf(game).find((v) => v.slot === this.host.slot());
      fire.disabled = isOver(game) || game.waiting.has(this.host.slot()) || !['turning', 'night', undefined].includes(view?.refusal);
      const { heading, roll, value } = counters(this.host.aim(), w.type, castleOf(game, this.me).start.type);
      // The last direction digit is a drum: it turns between digits with the half degrees (roll, in digit heights).
      const record = castleOf(game, this.me).weapons[this.host.slot()]!;
      const grey = greyCounters(this.host.aim(), record.lastShot, w.type, castleOf(game, this.me).start.type);
      [...digits(heading), ...digits(value)].forEach((d, i) => {
        const [, x, y] = L.DIGITS.part;
        const at = i === 2 ? roll : d;
        wheels[i]!.style.backgroundPosition = `${-x}px ${-(y + at * L.DIGITS.step)}px`;
        wheels[i]!.style.filter = (i < 3 ? grey.direction : grey.value) ? `brightness(${SHOT_GREY})` : '';
      });
    });
  }

  /** The opponent view: which castle a spell goes to, and the button that casts it. */
  private buildTarget(bottom: HTMLElement): () => void {
    const root = box(bottom);
    const cast = this.button(root, 'cast', L.TARGET.cast, () => this.castAt(), L.FIRE_STEP);
    const turn = (by: number) => (): void => this.nextTarget(by);
    const arrows = [this.button(root, 'previousTarget', L.TARGET.previous, turn(-1)), this.button(root, 'nextTarget', L.TARGET.next, turn(1))];
    const [sheet, x, y, w, h] = L.TARGET.marker;
    const marker = this.canvas(root, 'targetColour', L.TARGET.markerAt, w, h);
    let shown = '';
    return () => {
      root.hidden = this.aimed === undefined;
      if (!this.aimed) return;
      const game = this.host.game()!;
      cast.disabled = isOver(game);
      for (const arrow of arrows) arrow.disabled = rivalsOf(game.match.sim, this.me).length < 2;
      const colour = cssColour(teamColour(game, this.aimed.rival));
      if (colour === shown) return;
      shown = colour;
      marker.clearRect(0, 0, w, h);
      marker.drawImage(tinted(this.art.sheets[sheet].image, colour, [x, y, w, h]), 0, 0);
    };
  }

  private buildGauges(bottom: HTMLElement): void {
    const { track, light, trackSize: [width, height] } = L.GAUGES;
    const [sheet, sx, sy, sw, sh] = track;
    const { image } = this.art.sheets[sheet];
    const bars = new Map<number, Picture>();
    const bar = (colour: number): Picture => {
      let picture = bars.get(colour);
      if (!picture) bars.set(colour, picture = tinted(image, cssColour(colour), [sx, sy, sw, sh]));
      return picture;
    };
    const gauge = (id: string, g: typeof L.GAUGES.left): ((shown: { bar: Bar; label: string; colour?: string } | undefined) => void) => {
      const root = box(bottom);
      this.picture(root, g.frame);
      const to = this.canvas(root, id, g.track, width, height);
      const label = this.text(g.text, root, { font: 'tiny', colour: BLACK, align: 'centre' });
      return (shown) => {
        root.hidden = shown === undefined;
        if (!shown) return;
        const { bar: { width: filled, end, colour }, label: words } = shown;
        to.drawImage(bar(TRACK_COLOUR), 0, 0);
        if (filled > 0) to.drawImage(bar(colour), 0, 0, filled, height);
        to.fillStyle = BLACK;
        if (end !== undefined) to.fillRect(end, 0, 2, height);
        to.drawImage(image, light[1], light[2], light[3], light[4], 0, 2, width, light[4]);
        label.set(words, shown.colour);
      };
    };
    const left = gauge('leftGauge', L.GAUGES.left), right = gauge('rightGauge', L.GAUGES.right);
    // The magician's and the inventor's button below the work gauge (0x456c40, button 0x560738): off while they work.
    let roomScreen: Screen | undefined;
    const room = this.button(bottom, 'room', { part: L.RIGHT.part, at: [L.GAUGES.right.frame.at[0], L.GAUGES.right.frame.at[1] + 44] },
      () => { if (roomScreen) this.show(roomScreen); });
    room.hidden = true;
    const roomWords = this.text([L.RIGHT.part[3] / 2 + 6, 4], room, LABEL);
    const { building, weapon } = this.art.colours;
    const building_ = (name: string, durability: number, full: number) => ({
      bar: conditionBar(condition(durability, full), building), label: `${name} (${Math.max(1, Math.trunc((100 * durability) / full))}%)`,
    });
    const weapon_ = (name: string, durability: number, full: number) => ({
      bar: conditionBar(weaponCondition(condition(durability, full)), weapon),
      label: `${name} (${Math.max(1, Math.trunc((200 * durability) / full) - 100)}%)`,
    });
    this.paint.push(() => {
      const game = this.host.game()!;
      const { sim } = game.match;
      const me = castleOf(game, this.me);
      room.hidden = true;
      if (this.screen === 'weapon') {
        const w = this.weapon();
        if (!w) return;
        const under = w.flight ? undefined : me.cells[me.cellGrid[w.b * GRID_COLS + w.c]!];
        right(under && weapon_(this.word(L.PIECES + w.type), under.durability, fullDurability(under.type)));
        if (w.flight) {
          left({ bar: { width: w.flight.loaded ? BAR_WIDTH : 0, colour: READY_COLOUR }, label: flightText(me, w.flight) });
        } else if (w.countdown > 0) {
          left({ bar: progressBar(w.countdown, reloadTicks(sim, me, w.type), RELOADING_COLOUR), label: this.art.word(L.PHRASES.reloading, 'Lädt nach') });
        } else {
          const price = shotCost(sim, me, w.type);
          left({
            bar: { width: BAR_WIDTH, colour: READY_COLOUR }, label: `${price} ${this.art.word(L.PHRASES.gold, 'Gold')}`,
            ...(price > me.wealth.gold && { colour: TEXT_POOR }),
          });
        }
        return;
      }
      if (this.aimed) {
        const spell = buyEntries(sim, this.me, 'magic').find((e) => e.key === this.aimed!.spell);
        left({ bar: { width: 0, colour: READY_COLOUR }, label: spell ? this.entryName(spell) : '' });
        right(undefined);
        return;
      }
      const picked = this.host.controls()?.selection();
      const mark = picked && this.host.controls()!.marks()[0];
      const cell = mark && me.cells[me.cellGrid[mark.b * GRID_COLS + mark.c]!];
      left(cell && building_(this.word(L.PIECES + cell.type), cell.durability, fullDurability(cell.type)));
      if (cell && picked.weapon) right(weapon_(picked.name, cell.durability, fullDurability(cell.type)));
      else right(cell && this.workIn(cell));
      const menu = cell && !picked?.weapon ? ROOM_MENUS[cell.type] : undefined;
      if (cell && menu) {
        roomScreen = menu.screen;
        room.hidden = false;
        room.disabled = !this.workIn(cell)?.ready;
        roomWords.set(this.art.word(menu.phrase, menu.name));
      }
    });
  }

  /** What the Universalgenie or the magician in a building does. */
  private workIn(cell: SimCell): { bar: Bar; label: string; ready?: boolean } | undefined {
    const { sim } = this.host.game()!.match;
    const work = (left: number, full: number, phrase: number) =>
      ({ bar: progressBar(left, full, RESEARCH_COLOUR), label: this.word(phrase) });
    if (cell.type === INVENTOR) {
      const running = (sim.actions as SimAction[]).find((a) => a.owner === this.me && a.state === STATE.research);
      if (running) return work(running.end - sim.clock, researchTicks(running.type), L.RESEARCHES + running.type);
    } else if (cell.type === MAGIC_TOWER) {
      const { spell, rest, research } = sim.magic.players[this.me]!.magician;
      if (research > 0) return work(research, RESEARCH_SECONDS, L.PHRASES.learning);
      if (spell !== 0) {
        const { recovery } = spellInfo(spell);
        return work(Math.max(0, recovery - rest), recovery, L.PHRASES.resting);
      }
    } else {
      return undefined;
    }
    return { bar: { width: BAR_WIDTH, colour: READY_COLOUR }, label: this.art.word(L.PHRASES.ready, 'Bereit'), ready: true };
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

    const paper = this.canvas(bottom, 'messages', L.LOG.at, ...L.LOG.size);
    paper.setTransform(1, 0, 0, 1, -L.LOG.at[0], -L.LOG.at[1]);
    paper.fillStyle = BLACK;
    paper.fillRect(...L.LOG.paper);
    const { image } = this.art.sheets[L.LOG.sheet];
    for (const [sx, sy, sw, sh, dx, dy, dw, dh] of L.LOG.frame) paper.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
    const [textX, textY] = L.INFO.text;
    const lines = Array.from({ length: LOG_LINES }, (_, i) => {
      const line = this.text([textX, textY - i * L.LOG.pitch], bottom, { font: 'tiny', colour: WHITE });
      line.opacity = 0.78;
      return line;
    });
    const info = this.text(L.INFO.text, bottom, { font: 'tiny', colour: WHITE });
    const toggle = this.button(bottom, 'log', { part: L.INFO.middle.part, at: L.LOG.button }, () => {
      this.logOpen = !this.logOpen;
      this.host.redraw();
    });
    place(toggle, L.LOG.button, ...L.LOG.buttonSize);
    toggle.style.backgroundImage = 'none';
    toggle.setAttribute('aria-label', 'Messages');
    this.paint.push(() => {
      const { result, tick, turn } = status(this.host.game()!);
      const { latest, messages } = this.host.log;
      paper.canvas.hidden = !this.logOpen;
      toggle.setAttribute('aria-expanded', String(this.logOpen));
      lines.forEach((line, i) => line.set(this.logOpen ? messages.at(-1 - i)?.text ?? '' : ''));
      // The original shows the result on a screen of its own.
      const shown = latest && !this.logOpen ? fading(latest, tick) : 0;
      // HotSeat (the port's own): between two messages the line tells whose turn it is and how long it lasts.
      info.set(result || (shown > 0 ? latest!.text : turn ? `${turn.name}: ${turn.seconds} s` : ''));
      info.opacity = result || shown === 0 ? 1 : shown;
    });
  }

  private buildPanels(): void {
    const right = this.group('right');
    right.tabIndex = -1;
    const actions: Record<L.PanelId, { press(): void; on(): boolean }> = {
      options: { press: () => this.open('options'), on: () => true },
      support: {
        press: () => this.open('support'),
        on: () => {
          const game = this.host.game()!;
          return !isOver(game) && supportOpen(castleOf(game, this.me), game.match.chapter);
        },
      },
      mission: { press: () => this.toggleGoal(), on: () => this.host.goal() !== '' },
      magic: { press: () => this.show('magic'), on: () => this.has(MAGIC_TOWER) },
      research: { press: () => this.show('research'), on: () => this.has(INVENTOR) },
      autorepair: { press: () => this.openRepair(), on: () => repairAvailable(this.host.game()!, this.me) },
      weapons: { press: () => this.show('weapons'), on: () => true },
      buildings: { press: () => this.show('buildings'), on: () => true },
      weaponView: { press: () => this.weaponView(), on: () => weaponsOf(this.host.game()!).length > 0 },
      castleView: { press: () => this.castleView(), on: () => true },
    };
    L.RIGHT_PANEL.forEach(({ id, phrase }, i) => {
      const y = L.RIGHT.y + i * L.RIGHT.pitch;
      const el = this.button(right, id, { part: L.RIGHT.part, at: [0, y] }, () => actions[id].press(), L.ROW_STEP);
      slide(el, i);
      this.text([L.RIGHT.part[3] / 2 + 6, 4], el, LABEL).set(this.art.word(phrase, id));
      this.paint.push(() => { el.disabled = !actions[id].on(); });
    });

    const left = this.group('left');
    const entries = Array.from({ length: L.LEFT.max }, (_, i) => {
      const at: L.At = [0, L.LEFT.y - i * L.LEFT.pitch];
      const el = this.button(left, `entry${i}`, { part: L.LEFT.menu, at }, () => entry.press(i), L.ROW_STEP);
      slide(el, i);
      el.style.setProperty('--sheet', `url(${this.art.sheets.left.url})`);
      const point = (on: boolean) => (): void => {
        if (on) this.pointed = i;
        else if (this.pointed === i) this.pointed = undefined;
        this.describe();
      };
      el.addEventListener('pointerenter', point(true));
      el.addEventListener('pointerleave', point(false));
      el.addEventListener('focus', () => { if (el.matches(':focus-visible')) point(true)(); });
      el.addEventListener('blur', point(false));
      const [barX, barY] = L.LEFT.bar;
      const bar = this.canvas(el, `reload${i}`, [barX, barY], L.LEFT.barSize[0] + 2 + L.LEFT.cap[3] + 6, L.LEFT.barSize[1]);
      const weapon = this.text(L.LEFT.weaponText, el, { ...LABEL, align: 'left' });
      const piece = this.text(L.LEFT.menuText, el, LABEL);
      const poor = this.text(L.LEFT.menuText, el, { font: 'tiny', colour: '#ff0000', align: 'centre' });
      return { el, bar, weapon, piece, poor };
    });
    const entry = { press: (_: number) => undefined as void };
    this.paint.push(() => {
      const game = this.host.game()!;
      const { screen } = this;
      const listing = isBuyPage(screen) || screen === 'support' || screen === 'options';
      left.classList.toggle('open', listing);
      let rows: readonly Row[];
      this.listed = isBuyPage(screen) && !isOver(game) ? buyEntries(game.match.sim, this.me, screen) : [];
      this.supports = screen === 'support' ? this.supportPage() : [];
      if (screen === 'support') {
        rows = this.supports;
      } else if (screen === 'options') {
        rows = this.optionsPage();
      } else if (isBuyPage(screen)) {
        rows = this.listed.map((e) => ({
          name: this.entryName(e), on: !e.locked, chosen: this.isPlacing(e), press: () => { if (!e.locked) this.choose(screen, e); },
        }));
      } else {
        const { sim } = game.match, me = castleOf(game, this.me);
        rows = weaponList(game, this.me).map((w) => ({
          name: this.art.word(L.PIECES + w.type, w.name), on: true, chosen: this.screen === 'weapon' && w.slot === this.host.slot(),
          bar: w.reload > 0 ? progressBar(w.reload, reloadTicks(sim, me, w.type), RELOADING_COLOUR) : { width: BAR_WIDTH, colour: READY_COLOUR },
          press: () => { this.host.chooseSlot(w.slot); this.show('weapon'); },
        }));
      }
      entry.press = (i) => rows[i]?.press();
      entries.forEach(({ el, bar, weapon, piece, poor }, i) => {
        const row = rows[i];
        el.hidden = !row;
        if (!row) return;
        // A locked entry still opens its window, so it is not a disabled button.
        el.setAttribute('aria-disabled', String(!row.on));
        el.classList.toggle('locked', !row.on);
        el.classList.toggle('chosen', row.chosen ?? false);
        const part = listing ? L.LEFT.menu : L.LEFT.weapon;
        for (const [name, look] of [['--up', 0], ['--over', 1], ['--down', 2], ['--off', 3]] as const) {
          el.style.setProperty(name, `${-part[1]}px ${-(part[2] + look * L.ROW_STEP)}px`);
        }
        weapon.set(listing ? '' : row.name);
        const plain = row.on && row.colour === undefined;
        piece.set(listing && plain ? row.name : '');
        poor.set(listing && !plain ? row.name : '', row.colour);
        this.reloadBar(bar, row.bar);
      });
      this.describe();
    });
  }

  private supportPage(): Row[] {
    const game = this.host.game()!, { castles } = game.match.sim;
    const font = this.art.fonts.font('tiny');
    return supportRows(castles, this.me, castleOf(game, this.me)).map(({ side, on }) => ({
      name: cutToWidth(`${this.art.tip(L.TIPS.support).name || 'an'} ${this.nameOf(side)}`, L.NAME_WIDTH, (text) => font.length(text)),
      on: on && !isOver(game), colour: cssColour(teamColour(game, side)),
      press: () => {
        if (!on || isOver(game)) return;
        this.host.answer(giveGold(game, side), `Gold sent to ${sideName(game, side)}.`);
        this.back();
      },
    }));
  }

  /** What the window says about sending gold (0x4580b0, page 0x14). */
  private aboutSupport(on: boolean): BuildInfo {
    return {
      title: this.art.word(L.PHRASES.support, 'Unterstützen'), help: this.art.tip(L.TIPS.support).help, cost: GIFT_GOLD,
      model: { kind: 'chest' }, unavailable: !on,
    };
  }

  /** The game's entries, and above them two that only the port has. */
  private optionsPage(): Row[] {
    const { host, art } = this;
    const leaving = (press: () => void) => (): void => {
      this.back();
      press();
    };
    return [
      { name: art.tip(L.TIPS.sound).name || 'Sound options', on: true, press: () => this.show('sound') },
      { name: art.tip(L.TIPS.leave).name || 'Leave', on: true, press: () => host.leave() },
      ...(host.giveUp ? [{ name: art.tip(L.TIPS.giveUp).name || 'Give up', on: true, press: leaving(() => host.giveUp!()) }] : []),
      ...(host.restart ? [{ name: 'Neu starten', on: true, press: leaving(() => host.restart!()) }] : []),
      { name: 'Einfache Ansicht', on: true, press: leaving(() => host.usePanel()) },
    ];
  }

  // ---- the buy pages (P8.4fq) ----

  private has(type: number): boolean {
    const { sim } = this.host.game()!.match;
    return !sim.inputs.rules.action && count(sim.castles[this.me]!, type) > 0;
  }

  private entryName(entry: BuyEntry): string { return this.art.tip(entry.text).name || entry.name; }

  private isPlacing({ key }: BuyEntry): boolean {
    const type = this.host.controls()?.placing?.type;
    return isBuyPage(this.screen) && this.screen !== 'magic' && this.screen !== 'research' && type !== undefined && String(type) === key;
  }

  /** The window about the entry under the mouse. */
  private describe(): void {
    const support = this.supports[this.pointed ?? -1];
    if (support) return this.buildWindow.show(this.aboutSupport(support.on), this.scale);
    const entry = this.pointed === undefined || !isBuyPage(this.screen) ? undefined : this.listed[this.pointed];
    // Once a piece waits for its place, the castle has to be in sight.
    if (!entry || this.isPlacing(entry)) return this.buildWindow.show(undefined);
    const { cost, stock, piece, locked } = entry;
    this.buildWindow.show({
      title: this.entryName(entry), help: this.art.tip(entry.text).help, model: piece, unavailable: locked,
      ...(cost !== undefined && { cost }), ...(stock !== undefined && { stock }),
    }, this.scale);
  }

  private choose(page: BuyPage, entry: BuyEntry): void {
    const game = this.host.game()!, { key } = entry;
    if (page === 'buildings' || page === 'weapons') return this.choosePiece(Number(key), entry.name);
    if (page === 'magic' && asksForTarget(key)) {
      const [rival] = rivalsOf(game.match.sim, this.me);
      if (rival === undefined) return;
      this.aimed = { spell: key, rival };
      this.host.lookFromTower(rival);
      return this.show('target');
    }
    const { result, done } = page === 'magic' ? pressMagic(game, key, undefined) : pressResearch(game, key);
    this.host.answer(result, done);
  }

  private castAt(): void {
    if (!this.aimed) return;
    const { result, done } = pressMagic(this.host.game()!, this.aimed.spell, this.aimed.rival);
    if (result.ok) this.show('castle');
    this.host.answer(result, done);
  }

  private nextTarget(by: number): void {
    const list = rivalsOf(this.host.game()!.match.sim, this.me);
    if (!this.aimed || list.length === 0) return;
    this.aimed.rival = list[(list.indexOf(this.aimed.rival) + by + list.length) % list.length]!;
    this.host.lookFromTower(this.aimed.rival);
    this.host.redraw();
  }

  /** A rival that fell is not offered any more; without a tower or a rival there is nothing to cast. */
  private checkTarget(): void {
    const list = rivalsOf(this.host.game()!.match.sim, this.me);
    if (!this.aimed || list.length === 0 || !this.has(MAGIC_TOWER)) {
      this.aimed = undefined;
      this.host.lookFromTower(undefined);
      this.screen = 'castle';
    } else if (!list.includes(this.aimed.rival)) {
      this.aimed.rival = list[0]!;
      this.host.lookFromTower(this.aimed.rival);
    }
  }

  /** The bar behind a weapon's name, with a light at its end when the weapon is ready. */
  private reloadBar(to: CanvasRenderingContext2D, bar: Bar | undefined): void {
    const { canvas } = to;
    canvas.hidden = bar === undefined;
    if (!bar) return;
    const [, height] = L.LEFT.barSize;
    to.clearRect(0, 0, canvas.width, canvas.height);
    to.fillStyle = `${cssColour(bar.colour)}80`;
    to.fillRect(0, 0, bar.width, height);
    to.fillStyle = BLACK;
    if (bar.end !== undefined) to.fillRect(bar.end, 0, 2, height);
    const [sheet, x, y, w, h] = L.LEFT.cap;
    if (bar.end === undefined) to.drawImage(this.art.sheets[sheet].image, x, y, w, h, BAR_WIDTH + 8, 5, w, h);
  }

  private buildTutorial(): void {
    this.tutorialHud = new TutorialHud(this.root, this.art, () => this.refresh());
    this.paint.push(() => this.tutorialHud.paint(this.host.tutorial?.()));
  }

  private buildGoal(): void {
    const { y: top, size: [width, height] } = L.GOAL_WINDOW;
    const window_ = box(this.root, 'window');
    place(window_, [0, top], width, height);
    window_.style.left = `calc(50% - ${width / 2}px)`;
    let shown: string | undefined;
    this.paint.push(() => {
      window_.hidden = !this.goalOpen;
      if (!this.goalOpen) shown = undefined;
      else if (shown !== this.host.goal()) {
        shown = this.host.goal();
        const stone = stoneWindow(this.art.sheets.map.image, width, height);
        window_.replaceChildren(stone);
        drawTextBox(stone.getContext('2d')!, this.art.fonts, 'tiny', shown, {
          x: 16, y: 12, width: width - 32, line: 16, gap: 5, colour: WHITE, player: this.nameOf(this.me),
        });
        stone.textContent = shown;
        const time = playTime(status(this.host.game()!).tick);
        this.text([width - 18, height - 29], window_, { font: 'tiny', colour: '#ffffc8', align: 'right' }).set(time);
        this.barButton(window_, 'close', [(width - L.BAR_PART[3]) / 2, height - 42], () => this.toggleGoal())
          .label(this.art.word(L.PHRASES.back, 'Zurück'));
      }
    });
  }

  // ---- orders ----

  private weapon() {
    const game = this.host.game();
    return game ? castleOf(game, this.me).weapons[this.host.slot()] : undefined;
  }

  /** The castle that the second map shows: the one that the camera, or the weapon in the weapon view, looks at. */
  private faced(): { side: number; castle: SimCastle; turn: number } | undefined {
    const game = this.host.game()!;
    const { sim } = game.match;
    if (sim.magic.weather.fog) return undefined;
    const me = castleOf(game, this.me);
    const starts = sim.castles.map((c) => (c.lost ? undefined : c.start));
    starts[this.me] = me.start;
    const w = this.screen === 'weapon' ? this.weapon() : undefined;
    const heading = w ? this.host.aim().heading : Math.round((this.host.yaw() * 2048) / Math.PI);
    // A press on this map sets a zeppelin's course (the port's own control), so its map is never empty.
    const side = facedCastle(starts, this.me, { heading, ...(w && !w.flight && { from: weaponSpot(me, w) }), always: w?.flight !== undefined });
    if (side === undefined) return undefined;
    const castle = castleOf(game, side);
    return { side, castle, turn: mapTurn(me.start, castle.start) };
  }

  /** What Tear down and Repair act on: the weapon of the weapon view, else the chosen building. */
  private target(): { repair: number | undefined; tear(): OrderResult; fix(): OrderResult } | undefined {
    const game = this.host.game();
    const controls = this.host.controls();
    if (!game || !controls || isOver(game)) return undefined;
    if (this.screen === 'weapon') {
      const w = this.weapon(), me = castleOf(game, this.me);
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
    const { result, tax } = changeTax(game, by);
    this.host.answer(result, `Tax ${tax}%.`);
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
    else if (w) this.host.setAim(stepWeapon(this.host.aim(), w.type, castleOf(game, this.me).start.type, turn, raise));
  }

  /** A bomb can be loaded when the zeppelin is at rest, no bomb is on board and the fire button would take the order. */
  private canLoad(bomb: Flight): boolean {
    const game = this.host.game()!;
    const slot = this.host.slot();
    const view = weaponsOf(game).find((v) => v.slot === slot);
    return !bomb.loaded && !isOver(game) && !game.waiting.has(slot) && ['turning', 'night', undefined].includes(view?.refusal);
  }

  private resetOrLoad(): void {
    const bomb = this.weapon()?.flight;
    if (!bomb) this.reset();
    else if (this.canLoad(bomb)) this.host.fire();
  }

  private reset(): void {
    const aim = lastShotAim(this.host.game()!, this.host.slot(), 'button', this.me);
    if (aim) this.host.setAim(aim);
  }

  /** Over the castle view, like the game's screen 7. */
  private openRepair(): void {
    this.goalOpen = false;
    this.show('castle');
    this.repairWindow.show(this.host.game()!, this.me);
    this.host.redraw();
  }

  private toggleGoal(): void {
    if (PAGES.includes(this.screen)) this.back();
    this.repairWindow.close();
    this.goalOpen = !this.goalOpen;
    this.host.redraw();
  }

  private weaponView(): void {
    const list = weaponList(this.host.game()!, this.me);
    if (list.length === 0) return;
    if (!list.some((w) => w.slot === this.host.slot())) this.host.chooseSlot(list[0]!.slot);
    this.show('weapon');
    this.host.lookAtWeapon();
  }

  private castleView(): void {
    this.goalOpen = false;
    this.host.controls()?.deselect();
    this.host.lookAtCastle(this.me);
    this.show('castle');
  }

  private pickOwn(x: number, y: number): void {
    const cell = ownMapCell(x, y), controls = this.host.controls(), game = this.host.game();
    if (!cell || !controls || !game) return;
    this.host.mapPressed?.();
    const me = castleOf(game, this.me);
    const [b, c] = cell;
    const index = me.cells.findIndex((it) => {
      const n = it ? footprint(it.type) || 1 : 0;
      return it && b >= it.b && b < it.b + n && c >= it.c && c < it.c + n;
    });
    if (index < 0) return;
    const tap = controls.tap({ side: this.me, cell: index, at: cellCentre(me.cells[index]!) }, this.host.slot());
    if (tap.kind === 'weapon') this.host.chooseSlot(tap.slot);
    this.show(tap.kind === 'weapon' ? 'weapon' : 'castle');
  }

  /** A press on the other castle's map aims the chosen weapon there, or without one looks there. */
  private pickEnemy(x: number, y: number): void {
    const enemy = this.faced(), game = this.host.game();
    if (!enemy || !game) return;
    this.host.mapPressed?.();
    const at = castleGridToWorld(enemy.castle.start, ...mapToGrid(enemy.turn, x, y));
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

const SLIDE_MS = 400, ENTRY_MS = 256;
/** Entry `i` of an edge panel starts 16 ms after the one before; the whole slide takes 400 ms (0x45b450). */
const slide = (el: HTMLElement, i: number): void => el.style.setProperty('--wait', `${Math.min(16 * i, SLIDE_MS - ENTRY_MS)}ms`);

/** Middle of a castle's place, in world units. */
const castleMiddle = (castle: SimCastle): [number, number] => castleGridToWorld(castle.start, GRID_ROWS / 2, GRID_COLS / 2);

/** Seconds until each castle's Superwaffe stands (0x23854a0), 0 without one. */
const countdowns = (game: Game): number[] => {
  const { actions, castles, clock } = game.match.sim;
  return castles.map((_, side) => {
    const work = (actions as SimAction[]).find((a) => a.owner === side && a.state === STATE.build && a.type === TYPE_SUPERWEAPON);
    return work ? (work.end - clock) >> 4 : 0;
  });
};

/** Weapons on the second map have their own colours in the last levels of chapter 5 and in Action (0x45456f). */
function strongColours(game: Game): boolean {
  const { chapter, level, sim } = game.match;
  return chapter === 5 ? level > 8 : (chapter === 7 || chapter === 8) && sim.inputs.rules.action;
}

/** Clears a map and draws its grid and squares. */
function drawMap(to: CanvasRenderingContext2D, turn?: number, squares: readonly Square[] = []): void {
  to.fillStyle = '#000';
  to.fillRect(0, 0, L.MAPS.size, L.MAPS.size);
  if (turn === undefined) return;
  const { across, down, box: [x, y, w, h] } = gridLines(turn);
  to.fillStyle = '#404040';
  for (const at of down) to.fillRect(at, y, 1, h);
  for (const at of across) to.fillRect(x, at, w, 1);
  for (const s of squares) {
    to.fillStyle = cssColour(s.colour);
    to.fillRect(s.x, s.y, s.side, s.side);
  }
}

/** Time of the match as in the goal window. */
function playTime(tick: number): string {
  const seconds = tick >> 4;
  const two = (n: number): string => String(n).padStart(2, ' ');
  return `${Math.trunc(seconds / 3600)}h ${two(Math.trunc(seconds / 60) % 60)}m ${two(seconds % 60)}s`;
}
