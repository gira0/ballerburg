// Repair of a castle cell or building: FUN_00486db0 in Ballerburg.exe (P8.3ca; notes/P8.3ca-repair-income.md).
// Verified from the decompile: the durability is the byte at cell+4 (docs/spec/damage.md), the maximum is the
// byte at 0x53516c + type, and the price is the cost table entry (economy.ts) times 75 %, scaled by the
// missing share of durability. The original is C integer arithmetic; Math.trunc matches it for these
// non-negative values.

import { buildingCost } from './economy.js';

export const MAX_HP_TABLE = 0x53516c;

export interface RepairOrder {
  /** Durability points added (0 when nothing is repaired). */
  units: number;
  /** Gold taken from cash plus Girokonto. */
  spend: number;
}

/**
 * Repair order for a cell of `type` with durability `dur` (0..max), when the player has `spendable` gold
 * (cash counter plus Girokonto). `maxHp` is the table byte at MAX_HP_TABLE + type. `cost` is the full price: with a
 * 3 x 3 weapon selected the game takes the weapon's price for the platform below it (P8.3p).
 */
export function repairOrder(
  type: number, maxHp: number, dur: number, spendable: number, cost = buildingCost(type),
): RepairOrder {
  if (cost === undefined) throw new Error(`type ${type} has no cost (P4.6g)`);
  const missingPct = 100 - Math.trunc((dur * 100) / maxHp);
  const price = Math.trunc((missingPct * cost * 75) / 10000);
  let units: number;
  let spend: number;
  if (spendable < price) {
    // Cannot pay in full: buy as many points as the whole spendable sum allows.
    units = Math.trunc((maxHp * spendable * 100) / (cost * 75));
    spend = units > 0 ? spendable : 0;
    if (maxHp - dur <= units + 1) units = maxHp - dur;
  } else {
    units = maxHp - dur;
    spend = price;
  }
  if (units <= 0) return { units: 0, spend: 0 };
  return { units, spend };
}
