// The chosen level on the battle page (P8.5fa): reads the choice from the link of menu.html, plans the match from the
// picked folder, shows goals, tax and gifts, and records a won mission so that the next one opens in the menu.

import type { CastleDoc } from '../castles.js';
import type { CollisionTables } from '../collision.js';
import { giveGold, isOver, newLevelGame, setTax, sideName, status, type Game, type OrderResult } from '../play.js';
import type { ShotTables } from '../shotPhysics.js';
import { TAX_STEP, levelNow } from '../sim/economy.js';
import { FREE_CHAPTER_LEVELS } from './freePlay.js';
import { describeGoals } from './goals.js';
import { CAMPAIGNS, LEVELS, isUnlocked } from './missions.js';
import { hotSeatGoals, playerNames } from './hotSeat.js';
import { loadProfiles, recordWin, saveProfiles, type KeyValue } from './profiles.js';
import { keepRecords, type Gained } from './records.js';
import { parseChoice, planLevel, type Choice, type LevelPlan, type LevelSource } from './setup.js';
import { entryFiles } from './userRecords.js';

export interface LevelPage {
  /**
   * Plans the chosen level from the picked folder. Returns the level id to show, or undefined without a choice.
   * Throws when the folder lacks something the level needs.
   */
  load(files: ReadonlyMap<string, File>, base: string, castles: CastleDoc | null): Promise<string | undefined>;
  /** Starts the chosen level, or undefined when there is none or another landscape is shown. */
  start(terrain: CollisionTables, shots: ShotTables, seed: number, shown: string): Game | undefined;
  /** Shows the state of the match and records a win. */
  follow(game: Game | null): void;
  /** What the result screen needs to know about the finished match (P8.4r). */
  outcome(): Outcome;
  /** The text of the battle screen's goal window; `word` looks up a phrase of ml_phrasen.dat. */
  goalText(word: (index: number) => string): string;
}

export interface Outcome {
  /** Chapter of the original: 1..4 the campaigns, 6 the tutorials, 7 HotSeat, 8 free play; 0 without a level. */
  readonly chapter: number;
  /** The link of the mission after a won one; undefined when there is none. */
  readonly next?: string;
  /** New medals and whose they are. */
  readonly medals?: { readonly owner: string; readonly gained: readonly Gained[] };
}

export function choiceName(c: Choice): string {
  if (c.kind === 'mission') return `${CAMPAIGNS[c.mission.chapter - 1]}, mission ${c.mission.level}`;
  if (c.kind === 'tutorial') return `Tutorial ${c.tutorial}`;
  if (c.kind === 'hotseat') return `HotSeat, ${FREE_CHAPTER_LEVELS[c.mode].name}`;
  if (c.own) return `Your own rules (${FREE_CHAPTER_LEVELS[c.mode].name}) against ${c.enemies}`;
  return `${FREE_CHAPTER_LEVELS[c.mode].name} against ${c.enemies} (level ${c.cpuLevel})`;
}

const ACTION_GOALS = {
  win: ['Destroy every enemy weapon.'], lose: ['You lose your last weapon.', 'You destroy an enemy palace.'],
};

/** Phrase of the briefing of mission 1 of the first campaign; the 32 follow each other (table 0x53602c, 0x455c70). */
const BRIEFING = 530;

/**
 * A mission has the game's own briefing, as the original's goal window (0x455c70). Elsewhere it is the panel's lines,
 * each on its own: the window knows the game's codes, so "@n" breaks a line.
 */
export function goalWindowText(choice: Choice | undefined, lines: readonly string[], word: (index: number) => string): string {
  const briefing = choice?.kind === 'mission'
    ? word(BRIEFING + (choice.mission.chapter - 1) * LEVELS + choice.mission.level - 1) : '';
  return briefing || lines.join(' @n');
}

const levelId = (map: number): string => `Level${String(map).padStart(2, '0')}`;

/** Records a won mission for the selected player. Returns what to tell the player. */
export function keepWin(store: KeyValue, choice: Choice, units: number): string {
  if (choice.kind !== 'mission') return '';
  const profiles = loadProfiles(store);
  const mask = profiles.list[profiles.active]?.mask;
  if (mask === undefined) return 'Add a player in the menu to keep your progress.';
  if (!isUnlocked(mask, choice.mission)) return 'This mission was still locked, so the win does not count.';
  saveProfiles(store, recordWin(profiles, choice.mission, units));
  return choice.mission.level < LEVELS ? `Mission ${choice.mission.level + 1} is open now.` : 'The campaign is won.';
}

export function mountLevel(
  panel: HTMLElement, search: string, store: KeyValue, log: (line: string) => void, won?: (choice: Choice) => void,
): LevelPage {
  const choice = parseChoice(search);
  let source: LevelSource | undefined;
  let plan: LevelPlan | undefined;
  /** Next plan of a free match, drawn in advance so that Restart does not have to wait for the files. */
  let next: LevelPlan | undefined;
  let saved: Game | undefined;
  let running: Game | null = null;
  let shownStage = -1;
  let shownSide = -1;
  let result: Outcome = { chapter: 0 };

  const el = (tag: string, text: string): HTMLElement => {
    const e = document.createElement(tag);
    e.textContent = text;
    return e;
  };
  const list = (title: string, items: readonly string[]): HTMLElement[] => {
    const ul = document.createElement('ul');
    ul.append(...items.map((item) => el('li', item)));
    return items.length === 0 ? [] : [el('strong', title), ul];
  };
  const button = (id: string, text: string, act: () => OrderResult | undefined): HTMLButtonElement => {
    const b = document.createElement('button');
    b.id = id;
    b.type = 'button';
    b.textContent = text;
    b.addEventListener('click', () => {
      const r = act();
      if (r && !r.ok) log(r.reason!);
      follow(running);
    });
    return b;
  };

  const heading = el('h3', choice ? choiceName(choice) : '');
  const goals = document.createElement('div');
  const money = document.createElement('div');
  const tax = el('span', '');
  tax.id = 'tax';
  const gifts = document.createElement('span');
  const outcome = el('p', '');
  outcome.id = 'levelOutcome';
  const step = (by: number) => () => (running ? setTax(running, status(running).tax + by) : undefined);
  money.append(tax, button('taxLess', 'Tax −', step(-TAX_STEP)), button('taxMore', 'Tax +', step(TAX_STEP)), gifts);
  const menu = document.createElement('a');
  menu.href = 'menu.html';
  menu.textContent = 'Menu';
  panel.append(heading, goals, money, outcome, menu);

  function follow(game: Game | null): void {
    const { sim } = game?.match ?? {};
    const rec = sim && levelNow(sim);
    const fresh = running !== game || sim?.stage !== shownStage || game?.me !== shownSide;
    running = game;
    money.hidden = game === null || sim!.inputs.rules.action;
    if (game === null || sim === undefined) {
      goals.replaceChildren();
      outcome.textContent = '';
      shownStage = -1;
      return;
    }
    const { people, tax: percent } = status(game);
    tax.textContent = `People ${people} of ${sim.castles[game.me]!.wealth.peopleRoom}, tax ${percent}%. `;
    if (fresh) {
      shownStage = sim.stage;
      shownSide = game.me;
      const side = (slot: number): string => {
        const i = sim.castles.findIndex((c) => c.side === slot);
        return i < 0 ? `side ${slot + 1}` : sideName(game, i);
      };
      const { win, lose } = choice?.kind === 'hotseat' ? hotSeatGoals(choice.mode)
        : rec && sim.inputs.rules.action ? ACTION_GOALS : rec ? describeGoals(rec, side) : { win: [], lose: [] };
      // A tutorial has steps in place of goals (tutorialPage.ts).
      if (choice?.kind === 'tutorial') goals.replaceChildren();
      else goals.replaceChildren(
        ...list(sim.inputs.rules.goals && sim.inputs.rules.goals.records.length > 1 ? `To win stage ${sim.stage + 1}` : 'To win',
          rec && win.length === 0 ? ['Be the only side with a palace.'] : win),
        ...list('You lose if', lose),
      );
      gifts.replaceChildren(...sim.castles.flatMap((_, i) => (i === game.me ? [] : [
        button(`give${i}`, `Give ${sideName(game, i)} 1000 gold`, () => giveGold(game, i)),
      ])));
      outcome.textContent = '';
    }
    if (rec && choice && isOver(game) && saved !== game) {
      saved = game;
      const { me } = game, victory = !sim.castles[me]!.lost;
      outcome.textContent = victory ? keepWin(store, choice, sim.tally.castles[me]!.time) : '';
      // The records (P8.5fh). In HotSeat the medals go to the player on turn, who is the one the round is judged for.
      const player = choice.kind === 'hotseat' ? choice.players[me] : undefined;
      const gained = keepRecords(store, sim, me, (i) => sideName(game, i), player);
      const profiles = loadProfiles(store);
      const owner = profiles.list[player ?? profiles.active]?.name ?? sideName(game, me);
      const { chapter, level } = sim.inputs.rules.goals!;
      result = {
        chapter,
        ...(victory && choice.kind === 'mission' && level < LEVELS ? { next: `index.html?mission=${chapter}_${level + 1}` } : {}),
        ...(gained.length > 0 ? { medals: { owner, gained } } : {}),
      };
      if (victory) won?.(choice);
    }
  }

  const draw = async (map?: number): Promise<LevelPlan> => planLevel(
    (choice!.kind === 'free' || choice!.kind === 'hotseat') && map !== undefined ? { ...choice!, map } : choice!, source!, Date.now() >>> 0,
  );

  follow(null);
  return {
    goalText: (word) => goalWindowText(choice,
      Array.from(panel.querySelectorAll('h3, strong, li'), (e) => e.textContent ?? ''), word),

    async load(files, base, castles) {
      if (choice === undefined) return undefined;
      plan = undefined;
      if (castles === null) throw new Error('castles.json is not in the folder; run npm run assets again.');
      const read = async (path: string): Promise<Uint8Array> => {
        const file = files.get(base + path);
        if (file === undefined) throw new Error(`${base + path} is not in the folder.`);
        return new Uint8Array(await file.arrayBuffer());
      };
      const manifest: unknown = JSON.parse(new TextDecoder().decode(await read('manifest.json')));
      source = { files: entryFiles(manifest), read, castles };
      plan = await draw();
      next = undefined;
      return levelId(plan.map);
    },
    start(terrain, shots, seed, id) {
      if (plan === undefined || id !== levelId(plan.map)) return undefined;
      plan = next ?? plan;
      void draw(plan.map).then((p) => { next = p; });
      return newLevelGame(terrain, shots, seed, plan, choice?.kind === 'hotseat' ? playerNames(store, choice.players) : undefined);
    },
    follow,
    outcome: () => result,
  };
}

