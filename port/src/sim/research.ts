// Research in a match (P8.3qa, P8.3qh; notes/P8.3pf-research-end.md): order 0x4072d0 with its handlers 0x409a80 (start),
// 0x409b90 (every tick) and 0x409bf0 (end), and 0x409610, which gives walls, towers and weapons that stand their better
// version. The same for a person and a computer castle. Checked against the original functions in an emulator
// (tools_src/research_vectors.py).

import { FIRST_RESEARCH, RESEARCH_COST } from '../cpuPlannerTables.js';
import { fullDurability } from '../damage.js';
import { GRID_EMPTY } from '../removal.js';
import type { Refusal } from './orders.js';
import { STATE } from './queue.js';
import {
  WEAPON_STATE, count, enqueue, isComputer, type OrderRecord, type Sim, type SimCastle,
} from './state.js';
import { RELOAD, of } from './tables.js';
import { enterMap } from './impacts.js';

/** Research time per id in units of 16 ticks: int16 at 0x535090 + 2 * id. */
export const RESEARCH_TIME: readonly number[] = [
  35, 30, 15, 30, 150, 20, 20, 60, 30, 30, 30, 50, 30, 50, 50, 50, 30, 30, 30, 30,
];
const TICK_UNIT = 16;
const TYPE_INVENTOR = 0x1a;
/** Set in the key of a research order: neither a cell nor a weapon can cancel it. */
export const KEY_RESEARCH = 0x30;

/** Better versions by research id, in the game's order: every type from `from` to `to` becomes `by` higher. */
const UPGRADES: Readonly<Record<number, readonly { from: number; to: number; by: number }[]>> = {
  0x5b: [{ from: 12, to: 12, by: 1 }, { from: 0, to: 5, by: 6 }],
  0x5d: [{ from: 0x2e, to: 0x2e, by: 1 }],
  0x62: [{ from: 0x2b, to: 0x2b, by: 1 }],
  0x63: [{ from: 0x33, to: 0x33, by: -3 }],
  0x64: [{ from: 0x22, to: 0x22, by: 2 }],
  0x66: [{ from: 0x23, to: 0x23, by: 2 }],
};
/** What can no longer be built afterwards, as a mask of the types that stay. */
const BUILDINGS_LEFT: Readonly<Record<number, number>> = { 0x5b: 0x3fffefc0 };
const WEAPONS_LEFT: Readonly<Record<number, number>> = {
  0x5d: 0xfefff, 0x62: 0xffdff, 0x63: 0xdffff, 0x64: 0xffffe, 0x66: 0xffffd,
};
/** Most weapons after the four steps of Waffenausbau. */
const WEAPON_CAP: Readonly<Record<number, number>> = { 0x6a: 3, 0x6b: 4, 0x6c: 6, 0x6d: 8 };

const bitOf = (id: number): number => 1 << (id - FIRST_RESEARCH);
export const researchTicks = (id: number): number => (RESEARCH_TIME[id - FIRST_RESEARCH] ?? 0) * TICK_UNIT;

/** Why a castle cannot begin this research now; gold is not looked at. */
export function researchRefusal(castle: SimCastle, id: number): Refusal | undefined {
  if (RESEARCH_COST[id - FIRST_RESEARCH] === undefined) return 'unknown type';
  if ((castle.rules.research & bitOf(id)) === 0) return 'mode';
  if ((castle.research & bitOf(id)) !== 0) return 'known';
  if (count(castle, TYPE_INVENTOR) === 0) return 'missing';
  return castle.researching === 0 ? undefined : 'busy';
}

/** The research that runs or begins on the next tick, or 0. The castle itself knows it from the start tick on (0x409b71). */
export const researchOf = (sim: Sim, owner: number): number => sim.castles[owner]!.researching
  || ((sim.actions.find((a) => a.owner === owner && a.state === STATE.research) as OrderRecord | undefined)?.type ?? 0);

/** Half the price, which a cancelled research gives back. */
export const refundOf = (id: number): number => RESEARCH_COST[id - FIRST_RESEARCH]! >> 1;

/** Queues the end of the running research for the next tick (0x407390). `refund`: the player cancels it. */
export function cancelResearch(sim: Sim, owner: number, refund: boolean): void {
  const start = sim.clock + 1;
  enqueue(sim, {
    state: STATE.cancelResearch, owner, key: owner | KEY_RESEARCH, index: GRID_EMPTY, type: 0, start, end: start, b: 0, c: 0,
    turn: 0, count: refund ? 1 : 0,
  });
}

/** The handler of that order (0x409f60). A research that ended on this very tick stays finished and gives nothing back. */
export function stopResearch(sim: Sim, { owner, count: refund }: OrderRecord): void {
  const running = sim.actions.find((a) => a.owner === owner && a.state === STATE.research);
  if (running === undefined) return;
  const castle = sim.castles[owner]!;
  if (refund === 1 && isComputer(castle)) castle.wealth.unassigned += refundOf(running.type);
  else if (refund === 1) castle.wealth.gold += refundOf(running.type);
  castle.researching = 0;
  sim.actions = sim.actions.filter((a) => a !== running);
}

/** One tick of a research (0x409b90). Without a finished Universalgenie it stops, and its price is lost. */
export function tickResearch(sim: Sim, a: OrderRecord): void {
  if (count(sim.castles[a.owner]!, TYPE_INVENTOR) === 0) cancelResearch(sim, a.owner, false);
}

/** The end of a research (0x409bf0). What stands already gets better on the next tick. */
export function endResearch(sim: Sim, a: OrderRecord): void {
  const castle = sim.castles[a.owner]!;
  const id = a.type;
  sim.tally.castles[a.owner]!.research += RESEARCH_COST[id - FIRST_RESEARCH]!;
  castle.researching = 0;
  castle.research |= bitOf(id);
  castle.rules.buildings &= BUILDINGS_LEFT[id] ?? -1;
  castle.rules.weapons &= WEAPONS_LEFT[id] ?? -1;
  castle.weaponCap = WEAPON_CAP[id] ?? castle.weaponCap;
  if (UPGRADES[id] !== undefined) {
    const start = sim.clock + 1;
    enqueue(sim, { ...a, state: STATE.upgrade, start, end: start });
  }
  sim.events.push({ kind: 'researched', side: a.owner, id });
}

/** A castle that knows the Doppelkatapult from the start gets its Katapulte replaced on tick 1 (0x4a13f2, 0x4074b0). */
export function upgradeStart(sim: Sim, owner: number): void {
  const id = 0x64;
  if ((sim.castles[owner]!.research & bitOf(id)) === 0) return;
  const start = sim.clock + 1;
  enqueue(sim, { state: STATE.upgrade, owner, key: owner | KEY_RESEARCH, index: GRID_EMPTY, type: id, start, end: start, b: 0, c: 0, turn: 0, count: 0 });
}

/**
 * Turns the old versions into the new ones (0x409610). A wall or tower gains the difference in durability and enters the
 * map of buildings again, so shots meet its new faces and height; a weapon has to load from the start.
 */
export function upgradePieces(sim: Sim, a: OrderRecord): void {
  const castle = sim.castles[a.owner]!;
  for (const { from, to, by } of UPGRADES[a.type] ?? []) {
    for (const index of castle.cellOrder) {
      const cell = castle.cells[index]!;
      if (cell.type < from || cell.type > to) continue;
      // A site keeps its order for the old version; the end of the work goes by that one (construction.ts finish).
      if (cell.construction) cell.construction.ordered = cell.type;
      cell.type += by;
      cell.durability += fullDurability(from + by) - fullDurability(from);
      // The game also takes the marks of a site or a repair off. A site that falls now counts as a finished building.
      cell.flags &= 0x3fff;
      cell.shape = { type: cell.type, turn: (castle.start.type + (cell.flags >> 12)) & 3 };
      enterMap(castle, index);
    }
    for (const weapon of castle.weapons) {
      if (weapon === undefined || weapon.type < from || weapon.type > to) continue;
      weapon.type += by;
      weapon.state = WEAPON_STATE.reloading;
      weapon.countdown = of(RELOAD, weapon.type) * TICK_UNIT;
    }
  }
}
