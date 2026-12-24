// The score at the end of a match (P8.5ff; notes/P8.5fe-score-and-transporter.md): one column per castle, the best first,
// with the values that are compared, the par time and what the score is made of.

import { parMinutes, scoresOf, timeText, type CastleScore, type ScoreField } from '../sim/score.js';
import type { Sim } from '../sim/state.js';

const percentText = (n: number): string => (n < 0 ? 'under 10 shots' : `${n}%`);
const ROWS: readonly (readonly [ScoreField, string, ((n: number) => string)?])[] = [
  ['shots', 'Shots'], ['hits', 'Hits'], ['rate', 'Hit rate', percentText], ['damage', 'Damage done'], ['income', 'Income'],
  ['gold', 'Gold left'], ['castle', 'Worth of the castle'], ['ammunition', 'Spent on shots'], ['research', 'Research'],
  ['magic', 'Magic'], ['people', 'People'], ['peopleLost', 'People lost'], ['time', 'Time', timeText],
];

export interface ScoreTable {
  /** First cell of every row is its name. The first row holds the names of the castles. */
  rows: { cells: string[]; best: boolean[] }[];
  notes: string[];
}

/** The texts of the table; `name` gives the name of a castle. */
export function scoreTable(sim: Sim, name: (castle: number) => string): ScoreTable {
  const scores = scoresOf(sim);
  const row = (title: string, text: (s: CastleScore) => string, best: (s: CastleScore) => boolean = () => false): ScoreTable['rows'][number] =>
    ({ cells: [title, ...scores.map(text)], best: [false, ...scores.map(best)] });
  const par = parMinutes(sim.inputs.rules);
  const early = scores.find((s) => s.timeBonus > 0);
  const winner = scores.find((s) => s.won);
  return {
    rows: [
      row('', (s) => name(s.castle)),
      row('Score', (s) => String(s.points)),
      ...ROWS.map(([field, title, text = String]) => row(title, (s) => text(s.values[field]), (s) => s.best.includes(field))),
      row('Strength', (s) => String(s.strength)),
      row('Bonus', (s) => `${s.percent}%`),
    ],
    notes: [
      'Score is strength times bonus. Each value marked with ★ is the best and adds 5%.',
      `Par time: ${par} minutes. ${early ? `The win before it adds ${early.timeBonus}%.`
        : winner ? 'The win came later and adds nothing.' : 'Only a win before it adds to the score.'}`,
    ],
  };
}

export interface ScorePanel {
  /** Shows the table once the match is over, and hides it otherwise. Cheap to call at every repaint. */
  follow(sim: Sim | undefined, name: (castle: number) => string): void;
}

export function mountScore(panel: HTMLElement): ScorePanel {
  let shown: Sim | undefined;
  panel.hidden = true;
  return {
    follow(sim, name) {
      const over = sim?.over ? sim : undefined;
      if (over === shown) return;
      shown = over;
      panel.hidden = over === undefined;
      panel.replaceChildren();
      if (over === undefined) return;
      const { rows, notes } = scoreTable(over, name);
      const table = document.createElement('table');
      const caption = table.createCaption();
      caption.textContent = 'Score';
      for (const { cells, best } of rows) {
        const tr = table.insertRow();
        for (const [i, text] of cells.entries()) {
          const cell = document.createElement(i === 0 || rows[0]!.cells === cells ? 'th' : 'td');
          cell.textContent = best[i] ? `★ ${text}` : text;
          tr.append(cell);
        }
      }
      panel.append(table, ...notes.map((note) => {
        const p = document.createElement('p');
        p.textContent = note;
        return p;
      }));
    },
  };
}
