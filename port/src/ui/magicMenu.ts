// The magic menu of the match page (P8.3rd; notes/P8.3rd-magic-and-research-menus.md), with the rows of the game's own menu
// (0x483460 case 0x0f): learnt spells, "research" and "cancel research". Which spell a research brings, the game draws.
import { CELL } from '../collision.js';
import { VIEW_CENTRE } from '../castles.js';
import { HUMAN, castleOf, cellsOf, orderFor, reasonText, sideName, type Game, type OrderResult } from '../play.js';
import { allowed } from '../sim/economy.js';
import { learnRefusal, shieldCentre, spellRefusal } from '../sim/magic.js';
import { count } from '../sim/state.js';
import { MAGIC_TOWER, READY, SHIELD_RADIUS, SPELLS, spellInfo } from '../spells.js';
import type { MenuRow } from './menuRows.js';

const TYPE_CRATER = 0x10;
export const LEARN = 'learn', STOP = 'stop';

export interface MagicView {
  /** What the magician does. */
  readonly state: string;
  readonly rows: readonly MenuRow[];
  /** Enemy castles a directed spell can go to. */
  readonly targets: readonly { readonly side: number; readonly name: string }[];
}

/** Castles of other teams that still stand. */
export function enemiesOf(g: Game): number[] {
  const { castles } = g.match.sim;
  return castles.flatMap((c, side) => (c.team !== castles[HUMAN]!.team && !c.lost ? [side] : []));
}

function stateText(g: Game): string {
  const { sim } = g.match;
  const { magician } = sim.magic.players[HUMAN]!;
  if (count(castleOf(g, HUMAN), MAGIC_TOWER) === 0) return reasonText('no tower');
  if (magician.research > 0) return `Your magician learns a new spell: ${magician.research} s left.`;
  const wait = sim.magic.delay[HUMAN]! + 1 - (sim.clock >> 4);
  if (wait > 0) return `No magic for another ${wait} s.`;
  if (magician.rest === READY) return 'Your magician is ready.';
  const after = SPELLS.find((s) => s.id === magician.spell);
  return after ? `Your magician rests: ${Math.max(1, after.recovery - magician.rest)} s left.` : reasonText('resting');
}

/** The menu, or undefined when this match has no magic for the player. */
export function magicView(g: Game, target: number | undefined): MagicView | undefined {
  const { sim } = g.match;
  const castle = castleOf(g, HUMAN);
  const tower = count(castle, MAGIC_TOWER) > 0;
  if (sim.inputs.rules.action || (!tower && !allowed(sim, castle, MAGIC_TOWER))) return undefined;
  const targets = enemiesOf(g).map((side) => ({ side, name: sideName(g, side) }));
  const { known, research } = sim.magic.players[HUMAN]!.magician;
  const rows: MenuRow[] = [];
  if (tower) {
    for (const { id, name, cost } of SPELLS) {
      if ((known & (1 << (id - 0x6e))) === 0) continue;
      const why = spellRefusal(sim, HUMAN, id, target ?? HUMAN);
      rows.push({ key: String(id), text: `${name}, ${cost} gold`, blocked: why && reasonText(why) });
    }
    const why = learnRefusal(sim, HUMAN);
    if (why === undefined) rows.push({ key: LEARN, text: 'Learn a new spell (30 s, free)' });
    if (research > 0) rows.push({ key: STOP, text: 'Cancel learning' });
  }
  return { state: stateText(g), rows, targets };
}

/** Does what a row of the menu says, with the text for the log. */
export function pressMagic(g: Game, key: string, target: number | undefined): { result: OrderResult; done: string } {
  if (key === LEARN) return { result: orderFor(g, { k: 'learn' }), done: 'Your magician looks for a new spell.' };
  if (key === STOP) return { result: orderFor(g, { k: 'stopLearning' }), done: 'Learning cancelled.' };
  const spell = spellInfo(Number(key));
  return { result: orderFor(g, { k: 'cast', spell: spell.id, target: target ?? HUMAN }), done: `${spell.name}: ${spell.cost} gold.` };
}

const SHIELDS = ['', 'against stones', 'against guns', 'against stones and guns'];

/** Shields, weather and craters that are there now, in words; empty without any. */
export function effectsText(g: Game): string {
  const { players, weather } = g.match.sim.magic;
  const shields = players.flatMap((p, side) => (p.shield === 0 ? [] : [`${sideName(g, side)} ${SHIELDS[p.shield]}`]));
  const craters = players.flatMap((_, side) => {
    const n = cellsOf(g, side).filter((c) => c.type === TYPE_CRATER).length;
    return n === 0 ? [] : [`${sideName(g, side)} ${n}`];
  });
  const parts = [
    ...(shields.length > 0 ? [`Shields: ${shields.join(', ')}`] : []),
    ...(weather.rain > 0 ? ['Rain: guns and rockets cannot fire'] : []),
    ...(weather.fog ? ['Fog'] : []),
    ...(weather.storms > 0 ? ['Storm'] : []),
    ...(craters.length > 0 ? [`Lava craters: ${craters.join(', ')}`] : []),
  ];
  return parts.map((p) => `${p}.`).join(' ');
}

/** Marks on the level map, in view cells: circles of the shields, squares of the craters. */
export function paintMagic(ctx: Pick<CanvasRenderingContext2D, 'fillStyle' | 'strokeStyle' | 'lineWidth' | 'fillRect' | 'beginPath' | 'arc' | 'stroke'>, g: Game): void {
  const { castles, magic } = g.match.sim;
  for (const [side, castle] of castles.entries()) {
    ctx.fillStyle = '#ff7a1f';
    for (const cell of cellsOf(g, side)) {
      if (cell.type === TYPE_CRATER) ctx.fillRect(cell.x / CELL + VIEW_CENTRE, cell.z / CELL + VIEW_CENTRE, cell.size / CELL, cell.size / CELL);
    }
    if (magic.players[side]!.shield === 0) continue;
    const [x, , z] = shieldCentre(castle);
    ctx.strokeStyle = '#9fd8ff';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.arc(x / CELL + VIEW_CENTRE, z / CELL + VIEW_CENTRE, SHIELD_RADIUS / CELL, 0, 2 * Math.PI);
    ctx.stroke();
  }
}
