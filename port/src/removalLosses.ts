// Gold and people lost with a building: 0x4185d0 (P8.3lcc; notes/P8.3lcc-removal-losses.md).
// Checked against the original function run in an emulator (tools_src/removal_losses_vectors.py), not in play.

import { COUNTER_GROUP, isUnderConstruction, type CastleCell, type CastleWorld, type RemovalEvent } from './removal.js';

const TYPE_FARM = 0x12;
const TYPE_TREASURY = 0x18;
/** Gold that is safe without a Schatzkammer (0x418929, 0x4189ea). */
export const SAFE_GOLD = 2000;
/** People that one finished Bauernhaus houses (0x418b01, 0x414d46). */
export const PEOPLE_PER_FARM = 10;
/** Entries of the table 0x2397920 (0x42ce59). */
export const MAX_FIGURES = 255;

/** Gold and people of one castle. */
export interface Wealth {
  /** 0x237f420: gold, int32. */
  gold: number;
  /** 0x237f428: price of a person's orders that have not started yet, 0 or negative; they pay when they start. */
  account: number;
  /** 0x237f424: gold of a computer castle that is not in a pot yet (`base` in income.ts), int32. */
  unassigned: number;
  /** 0x237f4e0, 0x237f4dc, 0x237f4e4, 0x237f4e8: pots 1..4 of a computer castle, as in income.ts. */
  pots: [number, number, number, number];
  /** 0x237f498 is not 0: the castle keeps its gold in `unassigned` and the pots. */
  usesPots: boolean;
  /** 0x237f4a8, int16. */
  people: number;
  /** 0x237f4ac: room for people, uint16. */
  peopleRoom: number;
  /** 0x23809ee: people lost so far, uint16; the end-of-round score shows it. */
  peopleLost: number;
}

export type LossEvent =
  /** With `reshare` set, the caller runs the income split (applyIncome in income.ts) once after the removal. */
  | { kind: 'gold'; owner: number; lost: number; reshare: boolean }
  /** `lost` people leave the building; `figures` of them get a walking figure. */
  | { kind: 'people'; owner: number; lost: number; figures: number };

export const NO_WEALTH = (): Wealth => ({
  gold: 0, account: 0, unassigned: 0, pots: [0, 0, 0, 0], usesPots: false, people: 0, peopleRoom: 0, peopleLost: 0,
});

const int16 = (v: number): number => (v << 16) >> 16;

function loseGold(wealth: Wealth, treasuries: number, owner: number, events: RemovalEvent[]): void {
  const total = wealth.usesPots ? wealth.gold + wealth.unassigned : wealth.gold;
  const lost = Math.trunc((total - SAFE_GOLD) / treasuries);
  if (lost <= 0) return;
  if (wealth.usesPots) {
    wealth.unassigned = total - lost;
    wealth.gold = 0;
    wealth.pots = [0, 0, 0, 0];
  } else {
    wealth.gold -= lost;
  }
  events.push({ kind: 'gold', owner, lost, reshare: wealth.usesPots });
}

function losePeople(w: CastleWorld, farms: number, owner: number, events: RemovalEvent[]): void {
  const { wealth } = w.castles[owner]!;
  // The game keeps the quotient in one byte.
  const lost = Math.trunc(wealth.people / farms) & 0xff;
  const take = (from: Wealth): void => {
    from.people = int16(from.people - lost);
    from.peopleLost = (from.peopleLost + lost) & 0xffff;
  };
  take(wealth);
  wealth.peopleRoom = (farms - 1) * PEOPLE_PER_FARM;
  const figures = Math.min(lost, MAX_FIGURES - w.figures);
  w.figures += figures;
  // Each figure draws the two coordinates of its goal (0x42cc5e, 0x42cc8c). This moves a Statue's later draws.
  for (let i = 0; i < 2 * figures; i++) w.rng.next();
  const attacker = w.castles[w.attacker]?.wealth;
  if (w.sharedLossPlayer === owner && attacker !== undefined) {
    take(attacker);
    if (attacker.people < 0) attacker.people = 0;
  }
  if (lost > 0) events.push({ kind: 'people', owner, lost, figures });
}

/**
 * What goes with a building that is being removed. Its finished counter must already be lowered. A Schatzkammer
 * takes its share of the gold above 2000, a Bauernhaus its share of the people. A building under construction or
 * torn down by its owner takes nothing.
 */
export function loseWithBuilding(w: CastleWorld, owner: number, cell: CastleCell, events: RemovalEvent[]): void {
  if (cell.demolished === true || isUnderConstruction(cell)) return;
  const castle = w.castles[owner]!;
  const before = castle.finished[COUNTER_GROUP[cell.type]!]! + 1;
  if (cell.type === TYPE_TREASURY) loseGold(castle.wealth, before, owner, events);
  if (cell.type === TYPE_FARM) losePeople(w, before, owner, events);
}
