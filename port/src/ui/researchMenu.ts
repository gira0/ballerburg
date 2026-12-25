// The research menu of the match page (P8.3qg; notes/P8.3rd-magic-and-research-menus.md), with the rows of the game's own menu
// (0x483460 case 0x10): what the level allows and the castle can research now, and "cancel" while a research runs.
import { FIRST_RESEARCH, RESEARCH_COST } from '../cpuPlannerTables.js';
import { HUMAN, castleOf, orderFor, reasonText, type Game, type OrderResult } from '../play.js';
import { allowed } from '../sim/economy.js';
import { spendable } from '../sim/orders.js';
import { STATE } from '../sim/queue.js';
import { RESEARCH_TIME, refundOf, researchOf, researchRefusal } from '../sim/research.js';
import { RESEARCH_ROWS, readyFor, researchName } from '../sim/researchMenu.js';
import { count, type OrderRecord } from '../sim/state.js';
import type { MenuRow } from './menuRows.js';

const TYPE_INVENTOR = 0x1a;
export const STOP = 'stop';

export interface ResearchView { readonly state: string; readonly rows: readonly MenuRow[] }

const priceOf = (id: number): number => RESEARCH_COST[id - FIRST_RESEARCH]!;

/** The menu, or undefined when this match has no research for the player. */
export function researchView(g: Game): ResearchView | undefined {
  const { sim } = g.match;
  const castle = castleOf(g, HUMAN);
  const genius = count(castle, TYPE_INVENTOR) > 0;
  if (sim.inputs.rules.action || (!genius && !allowed(sim, castle, TYPE_INVENTOR))) return undefined;
  if (!genius) return { state: 'You need a Universalgenie.', rows: [] };
  const rows: MenuRow[] = [];
  for (const { id, name } of RESEARCH_ROWS) {
    const why = researchRefusal(castle, id) ?? (researchOf(sim, HUMAN) !== 0 ? 'busy' : undefined);
    if (why === 'mode' || why === 'known' || !readyFor(castle, id)) continue;
    const blocked = why ?? (spendable(castle) < priceOf(id) ? 'gold' : undefined);
    rows.push({ key: String(id), text: `${name}, ${priceOf(id)} gold, ${RESEARCH_TIME[id - FIRST_RESEARCH]} s`, blocked: blocked && reasonText(blocked) });
  }
  const running = sim.actions.find((a) => a.owner === HUMAN && a.state === STATE.research) as OrderRecord | undefined;
  if (running) {
    rows.push({ key: STOP, text: `Cancel (${refundOf(running.type)} gold back)` });
    return { state: `${researchName(running.type)}: ${Math.ceil((running.end - sim.clock) / 16)} s left.`, rows };
  }
  return { state: rows.length === 0 ? 'Everything is known.' : 'Your Universalgenie is free.', rows };
}

/** Does what a row of the menu says, with the text for the log. */
export function pressResearch(g: Game, key: string): { result: OrderResult; done: string } {
  if (key !== STOP) return { result: orderFor(g, { k: 'research', id: Number(key) }), done: `Research started: ${researchName(Number(key))}.` };
  const id = researchOf(g.match.sim, HUMAN);
  return { result: orderFor(g, { k: 'stopResearch' }), done: id === 0 ? '' : `Research cancelled: ${researchName(id)}, ${refundOf(id)} gold back.` };
}
