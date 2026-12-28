// The form of the free play with own rules (P8.5fb), on its own page (web/own-rules.html). What the switches do to each other
// and to the match is in campaign/ownRules.ts; this file only shows it. Start hands the choice over in the link.

import { CAMPAIGNS } from '../campaign/missions.js';
import {
  DEFAULT_PLAYERS, HOTSEAT_PLAYERS, MONEY, NEVER, TEAMS, VALUES, ownQuery, parseOwn, playersProblem, presetRules, stepped, toggled,
  type Amount, type OwnPlayer, type OwnRules, type Switch,
} from '../campaign/ownRules.js';
import { SIDES } from '../campaign/levelRecord.js';
import { CPU_LEVELS, FREE_MAPS, choiceQuery, ownChoice } from '../campaign/setup.js';

export const OWN_RULES_KEY = 'ballerburg.ownRules.v1';
/** The options of HotSeat with own rules (P8.5ha), kept apart from the Frei tab's. */
export const HOTSEAT_RULES_KEY = 'ballerburg.hotSeatRules.v1';

/** The HotSeat variant: two persons, no castle rows, no landscape and no Start (the menu's HotSeat part starts). */
export interface HotSeatOptions {
  readonly store: string;
  /** Called with the rules at once and after each change. */
  readonly changed: (rules: OwnRules) => void;
}

const PRESETS = ['Taktik', 'Strategie'] as const;

type Row = readonly [name: Switch, label: string] | readonly [name: Amount, label: string, unit?: string];
const GROUPS: readonly (readonly [title: string, rows: readonly Row[]])[] = [
  ['Allowed in the match', [
    ['build', 'Buildings and weapons'], ['repair', 'Repairs'], ['magic', 'Magic'], ['research', 'Research'],
    ['zeppelin', 'Zeppelin and Ballista'], ['queenWeapon', "The queens' own weapons"], ['superweapon', 'Superwaffe'],
  ]],
  ['Each castle starts with', [
    ['gold', 'Gold'], ['farms', 'Bauernhäuser'], ['catapults', 'Katapulte'], ['cannons', 'Kanonen'],
    ['mason', 'Steinmetz'], ['smithy', 'Waffenschmiede'], ['treasury', 'Schatzkammer'], ['genius', 'Universalgenie'], ['tower', 'Magierturm'],
  ]],
  ['Time', [
    ['peace', 'No shots at the start', 'min'], ['suddenDeath', 'Building and repairs end after', 'min'],
    ['day', 'Day and night change'], ['peaceAtNight', 'No shots at night'], ['restAtNight', 'No building at night'],
  ]],
  ['World', [['farmPeople', 'People each Bauernhaus brings'], ['windStrength', 'Wind strength'], ['windChange', 'Wind changes']]],
];
const AMOUNTS = new Set<string>(Object.keys(VALUES));
const isAmount = (name: string): name is Amount => AMOUNTS.has(name);

const STYLE = `
  .own-rules fieldset { border: 1px solid #555; border-radius: 4px; margin: 0.8rem 0; }
  .own-rules .row { display: flex; justify-content: space-between; align-items: center; gap: 1rem; min-height: 2.75rem; }
  .own-rules .groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(17rem, 1fr)); gap: 0 1rem; align-items: start; }
  .own-rules button, .own-rules select { font: inherit; min-height: 2.75rem; }
  .own-rules button { min-width: 2.75rem; }
  .own-rules .row > span { white-space: nowrap; }
  .own-rules input[type=checkbox] { width: 1.4rem; height: 1.4rem; }
  .own-rules output { display: inline-block; min-width: 4.5rem; text-align: center; }
  .own-rules .player { display: flex; flex-wrap: wrap; gap: 0.3rem 1rem; align-items: center; margin: 0.4rem 0; }
  .own-rules .player b { min-width: 6.5rem; }
  .own-rules [data-start] { font-weight: bold; padding: 0 1.5rem; }
`;

const options = (values: readonly (readonly [value: number | string, text: string | number])[]): string =>
  values.map(([value, text]) => `<option value="${value}">${text}</option>`).join('');

const rowHtml = ([name, label]: Row): string => (isAmount(name)
  ? `<div class="row">${label} <span><button type="button" data-less="${name}" aria-label="${label}: less">−</button>`
    + `<output data-amount="${name}"></output><button type="button" data-more="${name}" aria-label="${label}: more">+</button></span></div>`
  : `<label class="row">${label} <input type="checkbox" data-switch="${name}"></label>`);

const UNITS = new Map(GROUPS.flatMap(([, rows]) => rows.map((row) => [row[0] as string, row[2] ?? ''] as const)));
const amountText = (rules: OwnRules, name: Amount): string => (name === 'suddenDeath' && rules[name] === NEVER ? 'never'
  : name === 'peace' && rules[name] === 0 ? 'none' : `${rules[name]} ${UNITS.get(name)}`.trim());

const playerHtml = (i: number): string => `<div class="player" data-player="${i}"><b>${i === 0 ? 'You' : `Computer ${i}`}</b>
  ${i === 0 ? '' : `<label>Level <select data-field="level">${options([...(i > 1 ? [[0, 'none'] as const] : []),
    ...Array.from({ length: CPU_LEVELS }, (_, n) => [n + 1, n + 1] as const)])}</select></label>`}
  <label>Realm <select data-field="queen">${options([['', 'Random'], ...CAMPAIGNS.map((name, q) => [q, name] as const)])}</select></label>
  <label>Team <select data-field="team">${options(Array.from({ length: TEAMS }, (_, t) => [t, t + 1] as const))}</select></label>
  <label>Money <select data-field="money">${options(MONEY.map((m) => [m, `× ${m / 2}`] as const))}</select></label></div>`;

/** What was set last time, or the game's own start values. */
function load(key: string, players: readonly OwnPlayer[], seat: boolean): { rules: OwnRules; map: string } {
  const q = new URLSearchParams(localStorage.getItem(key) ?? '');
  const map = q.get('map') ?? '';
  return {
    rules: parseOwn(q.get('rules') ?? '', q.get('players') ?? '', seat) ?? presetRules(0, players),
    map: FREE_MAPS.some((n) => String(n) === map) ? map : '',
  };
}

/** Fills `root` with the form; with `seat`, the options of HotSeat (P8.5ha). */
export function mountOwnRules(root: HTMLElement, seat?: HotSeatOptions): void {
  const seated = HOTSEAT_PLAYERS;
  let { rules, map } = load(seat?.store ?? OWN_RULES_KEY, seat ? seated : DEFAULT_PLAYERS, seat !== undefined);
  // The rows keep what was set in them, also while an opponent is switched off.
  const rows: OwnPlayer[] = seat ? [...rules.players] : Array.from({ length: SIDES }, (_, i) => rules.players[i] ?? { ...DEFAULT_PLAYERS[1]!, level: 0 });

  const style = document.createElement('style');
  style.textContent = STYLE;
  const form = document.createElement('div');
  form.innerHTML = `
    <fieldset><legend>Match</legend>
      <label class="row">Start from the rules of <select data-preset>${options(PRESETS.map((name, i) => [i, name] as const))}</select></label>
      <p data-note>Another choice here sets all rules below back.</p>
      <label class="row" data-landscape>Landscape <select data-map>${options([['', 'Random'], ...FREE_MAPS.map((n) => [n, `Level ${n}`] as const)])}</select></label>
    </fieldset>
    <fieldset data-castles><legend>Castles</legend>${rows.map((_, i) => playerHtml(i)).join('')}
      <p>Castles of the same team are allies.</p></fieldset>
    <div class="groups">${GROUPS.map(([title, list]) => `<fieldset><legend>${title}</legend>${list.map(rowHtml).join('')}</fieldset>`).join('')}</div>
    <p role="alert" data-problem></p>
    <button type="button" data-start>Start</button>
    <button type="button" data-reset>Back to the preset</button>
    <p>Some rules need others, so a switch can turn others with it. Your choice is kept in this browser.</p>`;
  root.classList.add('own-rules');
  root.append(style, form);
  if (seat) {
    // Two persons: of a castle row only the money is theirs to set here (the menu has the realms), and the menu starts the match.
    const castles = form.querySelector<HTMLElement>('[data-castles]')!;
    castles.querySelector('legend')!.textContent = 'Money of the two players';
    castles.querySelector('p')!.remove();
    castles.querySelectorAll<HTMLElement>('[data-player] label').forEach((label) => {
      if (label.querySelector('[data-field="money"]') === null) label.hidden = true;
    });
    castles.querySelectorAll('[data-player] b').forEach((name, i) => { name.textContent = `Player ${i + 1}`; });
    form.querySelector<HTMLElement>('[data-landscape]')!.hidden = true;
    form.querySelector<HTMLElement>('[data-start]')!.hidden = true;
    form.querySelector<HTMLElement>('[data-note]')!.hidden = true;
  }

  const all = <T extends HTMLElement>(selector: string): T[] => [...form.querySelectorAll<T>(selector)];
  const one = <T extends HTMLElement>(selector: string): T => form.querySelector<T>(selector)!;
  const preset = one<HTMLSelectElement>('[data-preset]');
  const mapChoice = one<HTMLSelectElement>('[data-map]');
  const start = one<HTMLButtonElement>('[data-start]');

  const fresh = (preset: 0 | 1): OwnRules => presetRules(preset, seat ? seated : DEFAULT_PLAYERS);

  function set(next: OwnRules): void {
    rules = { ...next, players: seat ? [...rows] : rows.filter((p, i) => i === 0 || p.level > 0) };
    show();
    const problem = seat ? undefined : playersProblem(rules.players);
    one('[data-problem]').textContent = problem ?? '';
    start.disabled = problem !== undefined;
    if (problem === undefined) localStorage.setItem(seat?.store ?? OWN_RULES_KEY, new URLSearchParams({ ...ownQuery(rules), map }).toString());
    seat?.changed(rules);
  }

  function show(): void {
    preset.value = String(rules.preset);
    mapChoice.value = map;
    for (const box of all<HTMLInputElement>('[data-switch]')) box.checked = rules[box.dataset.switch as Switch];
    for (const out of all('[data-amount]')) out.textContent = amountText(rules, out.dataset.amount as Amount);
    for (const b of all<HTMLButtonElement>('[data-less]')) b.disabled = stepped(rules, b.dataset.less as Amount, -1) === rules;
    for (const b of all<HTMLButtonElement>('[data-more]')) b.disabled = stepped(rules, b.dataset.more as Amount, 1) === rules;
    for (const field of all<HTMLSelectElement>('[data-field]')) {
      const row = Number(field.closest<HTMLElement>('[data-player]')!.dataset.player);
      const name = field.dataset.field as keyof OwnPlayer;
      field.value = String(rows[row]![name] ?? '');
      if (name !== 'level') field.disabled = !seat && row > 0 && rows[row]!.level === 0;
    }
  }

  preset.addEventListener('change', () => set(fresh(preset.value === '1' ? 1 : 0)));
  one('[data-reset]').addEventListener('click', () => set(fresh(rules.preset)));
  mapChoice.addEventListener('change', () => {
    map = mapChoice.value;
    set(rules);
  });
  for (const box of all('[data-switch]')) box.addEventListener('change', () => set(toggled(rules, box.dataset.switch as Switch)));
  for (const b of all('[data-less]')) b.addEventListener('click', () => set(stepped(rules, b.dataset.less as Amount, -1)));
  for (const b of all('[data-more]')) b.addEventListener('click', () => set(stepped(rules, b.dataset.more as Amount, 1)));
  for (const field of all<HTMLSelectElement>('[data-field]')) {
    field.addEventListener('change', () => {
      const row = Number(field.closest<HTMLElement>('[data-player]')!.dataset.player);
      rows[row] = { ...rows[row]!, [field.dataset.field!]: field.value === '' ? undefined : Number(field.value) };
      set(rules);
    });
  }
  start.addEventListener('click', () => {
    if (seat) return;
    location.href = `index.html?${choiceQuery(ownChoice(rules, map === '' ? undefined : Number(map)))}`;
  });
  set(rules);
}
