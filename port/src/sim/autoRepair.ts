// The Steinmetz repairs by himself (P8.3s; notes/P8.3s-whole-tick-comparison.md): 0x426fa0, once every 64 ticks for every
// castle of a person. It picks one damaged building by price, weapon and priority and repairs it as the menu would.
// Checked against the original over whole ticks of a match (tools_src/whole_tick_vectors.py).

import { cdiv } from '../shotPhysics.js';
import { fullDurability } from '../damage.js';
import { buildingCost } from '../economy.js';
import { GRID_COLS } from '../removal.js';
import { buildersSleep } from './daytime.js';
import { orderRepair, spendable } from './orders.js';
import { CELL_REPAIRING, count, isComputer, type Sim, type SimCastle, type SimCell } from './state.js';
import { WEAPON_COST, of } from './tables.js';

const ROUND_MASK = 0x3f, ROUND_TICK = 3;
const TYPE_MASON = 0x14, TYPE_CRATER = 0x10, TYPE_PALACE = 0x1d;
/** Types from here on carry no price of their own: the platforms, which take the price of their weapon. */
const FIRST_NON_BUILDING = 0x22;
/** Weapon slots below this one raise the score of the building under them (0x427326). */
const MAX_SLOT = 0x0d;
const WEAPON_BONUS = 60;
const REPAIR_PERCENT = 75;

const int16 = (v: number): number => (v << 16) >> 16;

function costFor(castle: SimCastle, cell: SimCell): number {
  if (cell.type <= TYPE_PALACE) return buildingCost(cell.type) ?? 0;
  const above = castle.weapons[castle.weaponGrid[cell.b * GRID_COLS + cell.c]!];
  return above ? of(WEAPON_COST, above.type) : 0;
}

/** How urgent a building is, and what its repair costs; undefined when it needs none. */
function rate(castle: SimCastle, cell: SimCell): { score: number; price: number } | undefined {
  const { type } = cell;
  if (type === TYPE_CRATER || type >= FIRST_NON_BUILDING || (cell.flags & CELL_REPAIRING) !== 0) return undefined;
  const { priority, threshold } = castle.autoRepair;
  const damage = 100 - Math.trunc((cell.durability * 100) / fullDurability(type));
  const weight = (priority[type >> 4]! >>> (2 * (type & 15))) & 3;
  if (damage < 100 - threshold || weight === 0) return undefined;
  const price = int16(Math.trunc((costFor(castle, cell) * REPAIR_PERCENT * damage) / 10000));
  if (price <= 0) return undefined;
  const armed = castle.weaponGrid[cell.b * GRID_COLS + cell.c]! < MAX_SLOT;
  const score = int16(((price >> 1) + (armed ? WEAPON_BONUS : 0)) * weight);
  return { price, score: count(castle, type, true) > 1 ? cdiv(score, 2) : score };
}

function repairOne(sim: Sim, owner: number): void {
  const castle = sim.castles[owner]!;
  const budget = spendable(castle) - 100 * castle.autoRepair.keep;
  if (budget <= 0 || count(castle, TYPE_MASON) === 0 || sim.clock >> 4 > castle.rules.repairMinutes * 60
    || buildersSleep(sim, owner)) return;
  let best: { index: number; score: number; price: number } | undefined;
  for (const index of castle.cellOrder) {
    const rated = rate(castle, castle.cells[index]!);
    if (rated && rated.score > (best?.score ?? 0)) best = { index, ...rated };
  }
  if (best === undefined) return;
  const cell = castle.cells[best.index]!;
  const full = fullDurability(cell.type);
  const price = Math.min(best.price, budget);
  // The game keeps the points in one byte.
  let points = Math.trunc((price * full * 100) / (costFor(castle, cell) * REPAIR_PERCENT)) & 0xff;
  if (full - cell.durability <= points + 1) points = full - cell.durability;
  if (points < 1 || cell.demolished) return;
  castle.wealth.gold -= price;
  orderRepair(sim, owner, best.index, points);
}

/** The automatic repair of every castle of a person. */
export function autoRepair(sim: Sim): void {
  if ((sim.clock & ROUND_MASK) !== ROUND_TICK) return;
  for (const [owner, castle] of sim.castles.entries()) if (!isComputer(castle)) repairOne(sim, owner);
}
