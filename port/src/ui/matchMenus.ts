// The magic and research menus as panels of the match page (P8.3rd, P8.3qg). What they show is in magicMenu.ts and researchMenu.ts.
import { HUMAN, isOver, type Game, type OrderResult } from '../play.js';
import { magicView, pressMagic } from './magicMenu.js';
import { SPELLS } from '../spells.js';
import { MenuRows } from './menuRows.js';
import { pressResearch, researchView } from './researchMenu.js';

export interface MenuPage {
  game(): Game | null;
  /** Shows the player why an order was refused, or what was done. */
  answer(result: OrderResult, done: string): void;
  /** The menu offers a spell for a castle to choose: the look from the magic tower goes there (P8.4i). Undefined: no more. */
  aimMagic?(rival: number | undefined): void;
}

export interface MatchMenus {
  /** Brings the panels up to the match; the page calls it whenever it draws. */
  refresh(): void;
  close(): void;
}

const element = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement): HTMLElementTagNameMap[K] =>
  parent.appendChild(document.createElement(tag));

/** One panel with a heading, a line of state and rows, opened and closed by a button in the match panel. */
class Panel {
  readonly state: HTMLElement;
  readonly rows: MenuRows;
  readonly extra: HTMLElement;

  constructor(readonly box: HTMLElement, readonly toggle: HTMLButtonElement, title: string, press: (key: string) => void, closed: () => void) {
    const head = element('div', box);
    head.className = 'head';
    element('strong', head).textContent = title;
    const close = element('button', head);
    close.textContent = 'Close';
    close.addEventListener('click', () => {
      this.open(false);
      closed();
    });
    this.state = element('div', box);
    this.extra = element('div', box);
    this.extra.hidden = true;
    const list = element('div', box);
    list.className = 'rows';
    this.rows = new MenuRows(list, press);
    this.open(false);
  }

  get isOpen(): boolean { return !this.box.hidden; }

  open(yes: boolean): void {
    this.box.hidden = !yes;
    this.toggle.setAttribute('aria-expanded', String(yes));
  }

  show(view: { state: string; rows: Parameters<MenuRows['show']>[0] } | undefined): void {
    this.toggle.hidden = view === undefined;
    if (view === undefined) this.open(false);
    if (view === undefined || !this.isOpen) return;
    if (this.state.textContent !== view.state) this.state.textContent = view.state;
    this.rows.show(view.rows);
  }
}

export function mountMenus(
  boxes: { magic: HTMLElement; research: HTMLElement; magicButton: HTMLButtonElement; researchButton: HTMLButtonElement }, page: MenuPage,
): MatchMenus {
  const act = (order: (game: Game) => { result: OrderResult; done: string }): void => {
    const game = page.game();
    if (game === null) return;
    const { result, done } = order(game);
    page.answer(result, done);
  };
  const goal = document.createElement('select');
  const target = (): number | undefined => (goal.value === '' ? undefined : Number(goal.value));
  const magic = new Panel(boxes.magic, boxes.magicButton, 'Magic', (key) => act((g) => pressMagic(g, key, target())), () => refresh());
  const research = new Panel(boxes.research, boxes.researchButton, 'Research', (key) => act((g) => pressResearch(g, key)), () => refresh());
  const label = element('label', magic.extra);
  label.append('Target: ', goal);
  goal.addEventListener('change', refresh);

  /** The choice of a target only shows when there is one to make. */
  function listTargets(targets: readonly { side: number; name: string }[]): void {
    const key = targets.map((t) => t.side).join();
    if (goal.dataset.key !== key) {
      const before = goal.value;
      goal.dataset.key = key;
      goal.replaceChildren(...targets.map((t) => new Option(t.name, String(t.side))));
      if (targets.some((t) => String(t.side) === before)) goal.value = before;
    }
    magic.extra.hidden = targets.length < 2;
  }

  let looking: number | undefined;
  function look(rival: number | undefined): void {
    if (rival === looking) return;
    looking = rival;
    page.aimMagic?.(rival);
  }

  function refresh(): void {
    const game = page.game();
    const playing = game !== null && !isOver(game) && !game.match.sim.castles[HUMAN]!.lost ? game : undefined;
    let view = playing && magicView(playing, target());
    if (playing && view) {
      const before = target();
      listTargets(view.targets);
      if (target() !== before) view = magicView(playing, target());
    }
    magic.show(view);
    research.show(playing && researchView(playing));
    const directed = view?.rows.some((r) => SPELLS.some((s) => s.target === 'directed' && String(s.id) === r.key));
    look(magic.isOpen && directed ? target() : undefined);
  }

  for (const [panel, other] of [[magic, research], [research, magic]] as const) {
    panel.toggle.addEventListener('click', () => {
      other.open(false);
      panel.open(!panel.isOpen);
      refresh();
    });
  }
  const close = (): void => {
    magic.open(false);
    research.open(false);
    look(undefined);
  };
  return { refresh, close };
}
