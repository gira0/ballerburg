// The HotSeat part of the menu page (P8.5h): two different players from the list, a queen for each, a landscape and a mode.
import type { HotSeatChoice } from '../campaign/hotSeat.js';
import { FREE_CHAPTER_LEVELS } from '../campaign/freePlay.js';
import { CAMPAIGNS } from '../campaign/missions.js';
import { ownMode, type OwnRules } from '../campaign/ownRules.js';
import type { Profiles } from '../campaign/profiles.js';
import { FREE_MAPS } from '../campaign/setup.js';
import { HOTSEAT_RULES_KEY, mountOwnRules } from '../ui/ownRulesPanel.js';

export interface HotSeatMenu {
  /** Call whenever the players change. */
  show(profiles: Profiles): void;
}

/** `open` shows the briefing of a mode; `choice` reads the boxes when Start is pressed. */
export function mountHotSeat(section: HTMLElement, open: (name: string, choice: () => HotSeatChoice) => void): HotSeatMenu {
  const select = (label: string, id: string, options: readonly (readonly [string, string])[]): HTMLSelectElement => {
    const box = document.createElement('select');
    box.id = id;
    box.add(new Option('Random', ''));
    for (const [text, value] of options) box.add(new Option(text, value));
    const line = document.createElement('label');
    line.append(label, box, ' ');
    boxes.append(line);
    return box;
  };
  const title = document.createElement('h2');
  title.textContent = 'HotSeat';
  const about = document.createElement('p');
  const boxes = document.createElement('p');
  const modes = document.createElement('div');
  section.append(title, about, boxes, modes);
  const realms = CAMPAIGNS.map((name, i) => [name, String(i)] as const);
  const sides = [1, 2].map((n) => ({
    player: select(`Player ${n}: `, `seat${n}`, []), queen: select('realm: ', `seatQueen${n}`, realms),
  }));
  const map = select('Landscape: ', 'seatMap', FREE_MAPS.map((m) => [`Level ${m}`, String(m)] as const));
  const [one, two] = sides as [typeof sides[number], typeof sides[number]];
  const numberOf = (box: HTMLSelectElement): number | undefined => (box.value === '' ? undefined : Number(box.value));

  // Nobody plays against themselves: choosing the other one's player swaps the two.
  let before = ['', ''];
  const remember = (): void => { before = [one.player.value, two.player.value]; };
  for (const [i, { player }] of sides.entries()) {
    player.addEventListener('change', () => {
      const other = sides[1 - i]!.player;
      if (other.value === player.value) other.value = before[i]!;
      remember();
    });
  }
  // The options of own rules (P8.5ha): their last choice starts the match as Taktik or Strategie.
  let own: OwnRules | undefined;
  const choiceOf = (mode: HotSeatChoice['mode'], rules?: OwnRules): HotSeatChoice => {
    const chosen = numberOf(map);
    return {
      kind: 'hotseat', mode, players: [numberOf(one.player)!, numberOf(two.player)!], queens: [numberOf(one.queen), numberOf(two.queen)],
      ...(chosen !== undefined && { map: chosen }), ...(rules && { own: rules }),
    };
  };
  const optionsBox = document.createElement('details');
  const optionsTitle = document.createElement('summary');
  optionsTitle.textContent = 'Options of HotSeat (own rules)';
  const optionsPanel = document.createElement('div');
  optionsBox.append(optionsTitle, optionsPanel);
  mountOwnRules(optionsPanel, { store: HOTSEAT_RULES_KEY, changed: (rules) => { own = rules; } });
  const ownButton = document.createElement('button');
  ownButton.type = 'button';
  ownButton.textContent = 'Own rules';
  ownButton.addEventListener('click', () => open('Own rules', () => choiceOf(ownMode(own!), own)));
  // The original's HotSeat screen (0x4782e0) has no Action tab.
  modes.append(...FREE_CHAPTER_LEVELS.filter(({ mode }) => mode !== 0).map(({ mode, name }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = name;
    b.addEventListener('click', () => open(name, () => choiceOf(mode)));
    return b;
  }), ownButton, optionsBox);

  return {
    show({ list, active }) {
      const enough = list.length >= 2;
      about.textContent = enough ? 'Two people on this device take turns of half a minute. The first player begins.'
        : 'Two people on this device take turns. Add a second player above to use it.';
      boxes.hidden = modes.hidden = !enough;
      if (!enough) return;
      const kept = [one.player.value, two.player.value].map((v) => (v !== '' && list[Number(v)] ? v : undefined));
      for (const { player } of sides) player.replaceChildren(...list.map((p, i) => new Option(p.name, String(i))));
      const first = kept[0] ?? String(active);
      one.player.value = first;
      two.player.value = kept[1] !== undefined && kept[1] !== first ? kept[1] : String(first === '0' ? 1 : 0);
      remember();
    },
  };
}
