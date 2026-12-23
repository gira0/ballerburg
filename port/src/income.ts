// Per-turn income: FUN_00418fc0 in Ballerburg.exe (P8.3cb; notes/P8.3cb-income-mode-gates.md).
// The routine splits each player's income base into four pots (percentages from the player's kind row),
// caps each pot at 3000, and then moves pot amounts with gates that count buildings (FUN_004210e0) and
// check the build order (FUN_0041aaa0). This file is a literal port of the arithmetic. The gate inputs are
// passed in because two of them are not yet named (the letter-mask test and the bonus count, P8.3cc).
// C integer division truncates toward zero; Math.trunc matches it. The `(x + (x >> 31 & 3)) >> 2` idiom
// in the original is a division by 4 that truncates toward zero, written here as cdiv4.

/** Table of per-kind rows at 0x5354ce, stride 20; the kind is the byte at player record + 0x...87 (DAT_0237f487). */
export const KIND_ROW_TABLE = 0x5354ce;
export const KIND_ROW_STRIDE = 20;
/** Byte at row + 10 indexes the threshold table at 0x5353d5. */
export const THRESHOLD_TABLE = 0x5353d5;

export interface KindRow {
  /** Percentages of the income base for pot 1..4 (row + 5, + 4, + 6, + 7 in that order in the original). */
  pct: readonly [number, number, number, number];
  /** Index into THRESHOLD_TABLE (row + 10). Equal to the kind for the verified rows. */
  thresholdIndex: number;
}

// Rows 0..2 read from the EXE (P8.3cb). Each row sums to 100. Rows 3..7 do not fit this layout
// (sums 8, 275, 0, 0, 60 when read the same way), so they are refused until they are traced.
const KIND_ROWS: readonly KindRow[] = [
  { pct: [30, 15, 30, 25], thresholdIndex: 0 },
  { pct: [35, 10, 30, 25], thresholdIndex: 1 },
  { pct: [25, 20, 25, 30], thresholdIndex: 2 },
];

/** Bytes at 0x5353d5, indices 0..7 (30, 30, 30, 100, 100, 100, 140, 140). Only indices 0..2 are used by the verified rows. */
export const THRESHOLDS: readonly number[] = [30, 30, 30, 100, 100, 100, 140, 140];

export function kindRow(kind: number): KindRow {
  const row = KIND_ROWS[kind];
  if (row === undefined) throw new Error(`kind ${kind} has no verified income row (P8.3cb)`);
  return row;
}

/** Building type to counter slot, bytes at 0x536520 for types 0..47 (FUN_004210e0 reads it). */
export const COUNTER_SLOT_TABLE: readonly number[] = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 2, 2, 17, 17, 15, 5, 6, 7, 8, 9, 17,
  10, 11, 12, 13, 14, 16, 17, 17, 17, 17, 0, 0, 27, 30, 39, 45, 54, 57, 75, 78,
  99, 108, 114, 120,
];

/** Per-slot counts: `complete` is the byte at 0x237f4b6 + 2*slot, `pending` the byte at +1 (writers in P8.3cb notes). */
export interface SlotCounts {
  complete: number;
  pending: number;
}

/**
 * FUN_004210e0(player, type, includePending): number of the player's buildings in the counter group of `type`.
 * Slots 0 and 1 form one group, slots 2..4 another (the original sums three), every other slot counts alone.
 * `includePending` adds the pending counter of the same slots.
 */
export function countBuildings(slots: readonly SlotCounts[], type: number, includePending: boolean): number {
  const slot = COUNTER_SLOT_TABLE[type];
  if (slot === undefined) throw new Error(`type ${type} is outside the counter table`);
  const group = slot === 0 || slot === 1 ? [0, 1] : slot === 2 ? [2, 3, 4] : [slot];
  let total = 0;
  for (const s of group) {
    const c = slots[s];
    if (c === undefined) throw new Error(`counter slot ${s} missing`);
    total += c.complete + (includePending ? c.pending : 0);
  }
  return total;
}

export interface IncomeState {
  /** Income base for the turn (DAT_0237f424), reduced by every amount paid into a pot. */
  base: number;
  /** Cash (DAT_0237f420). */
  cash: number;
  /** Pot 1..4 (DAT_0237f4e0, DAT_0237f4dc, DAT_0237f4e4, DAT_0237f4e8). */
  pots: readonly [number, number, number, number];
}

/** Gate results that FUN_00418fc0 reads. Names of the unmarked ones are open (P8.3cc). */
export interface IncomeGates {
  /** FUN_004210e0(p, 0x1a, 1): Erfinder count (incl. pending). */
  erfinder: number;
  /** The letter-mask test `(mask & playerFlags) == mask` built from the first loop of the routine (unverified name). */
  letterMaskSatisfied: boolean;
  /** FUN_004210e0(p, 0x18, 1): Schatzkammer count. */
  schatzkammer: number;
  /** FUN_0041aaa0(p) == 0x11: the kind's build order is complete. */
  buildOrderDone: boolean;
  /** FUN_004210e0(p, 0x12, 1): Bauernhaus count. */
  bauernhaus: number;
  /** Feature bit 0x40000 of DAT_023999b4[level*0x51 + p]. */
  featureBit: boolean;
  /** DAT_0237f4a8 (word): the player's short counter compared with the threshold. */
  shortValue: number;
  /** FUN_004210e0(p, 0x14, 1): Steinmetz count. */
  steinmetz: number;
  /** puVar5[DAT_0237f441] == 0x11: the stage code of the kind's row (unverified meaning). */
  stageDone: boolean;
  /** (byte DAT_0237f497) <= (byte DAT_0237f495 + byte DAT_0237f496): a threshold test on three counters (unverified). */
  counterThreshold: boolean;
  /** Number of letters matched by the first loop (the bonus applies at 4 or more). */
  letterCount: number;
}

// C integer division by 4 for `(x + (x >> 31 & 3)) >> 2`: truncates toward zero.
function cdiv4(x: number): number {
  return Math.trunc((x + (x < 0 ? 3 : 0)) / 4);
}

/**
 * One income tick for a player of `kind`, a literal port of FUN_00418fc0 (P8.3cb).
 * Returns the new state; the input is not modified.
 */
export function applyIncome(state: IncomeState, kind: number, g: IncomeGates): IncomeState {
  const row = kindRow(kind);
  const B = state.base;
  let base = B;
  let cash = state.cash;
  const pots = [...state.pots];
  let excess = 0;

  // Letter bonus: with 4 or more matched letters, a sixth of pot 3's share goes to each of pots 1, 2, 4.
  const pct = [...row.pct];
  if (g.letterCount > 3) {
    const t = Math.trunc(pct[2]! / 6);
    pct[0]! += t;
    pct[1]! += t;
    pct[3]! += t;
    pct[2]! -= 3 * t;
  }

  // Pots 1..4 in order. Each takes pct% of B, is added to cash, is capped at 3000 (overflow to `excess`),
  // and is taken from the base.
  for (let k = 0; k < 4; k++) {
    const amt = Math.trunc((B * pct[k]!) / 100);
    pots[k]! += amt;
    cash += amt;
    if (pots[k]! > 3000) {
      excess += pots[k]! - 3000;
      pots[k] = 3000;
    }
    base -= amt;
  }

  const potSum = pots[0]! + pots[1]! + pots[2]! + pots[3]!;

  // Excess above the caps: a quarter to each pot, the remainder moves from cash into the base.
  if (excess > 0) {
    const q = cdiv4(excess);
    for (let k = 0; k < 4; k++) pots[k]! += q;
    cash -= excess - 4 * q;
    base += excess - 4 * q;
  }

  // Erfinder: a third of pot 3 goes to pots 1, 2 and 4 when no Erfinder is built or the mask test holds.
  if (g.erfinder === 0 || g.letterMaskSatisfied) {
    const t = Math.trunc(pots[2]! / 3);
    pots[0]! += t;
    pots[1]! += t;
    pots[3]! += t;
    pots[2]! -= 3 * t;
  }

  // Schatzkammer: without one, with more than 1900 in pot 3 plus base and the build order complete,
  // pot 3 goes to pot 4, a quarter of pot 2 and a fifth of pot 1 go to pot 4, pot 3 is zeroed.
  if (g.schatzkammer === 0 && potSum + base > 0x76c && g.buildOrderDone) {
    const q2 = cdiv4(pots[1]!);
    const q1 = Math.trunc(pots[0]! / 5);
    pots[3]! += pots[2]! + q2 + q1;
    pots[1]! -= q2;
    pots[0]! -= q1;
    pots[2] = 0;
  }

  // Bauernhaus: with fewer than 3 (or a short counter under 10) and the feature bit, everything goes to pot 4.
  if ((g.bauernhaus < 3 || g.shortValue < 10) && g.featureBit) {
    pots[3] = potSum;
    pots[0] = 0;
    pots[1] = 0;
    pots[2] = 0;
  }

  // Steinmetz: without one, a third of pot 1 goes to pot 4. With one and the stage done, a third of pot 4
  // goes to pots 1, 2 and 3, and three thirds leave pot 4.
  if (g.steinmetz === 0) {
    pots[3]! += Math.trunc(pots[0]! / 3);
    pots[0]! -= Math.trunc(pots[0]! / 3);
  } else if (g.stageDone) {
    const t = Math.trunc(pots[3]! / 3);
    pots[0]! += t;
    pots[1]! += t;
    pots[2]! += t;
    pots[3]! -= 3 * t;
  }

  // Build order complete (or the counter threshold): a tenth of pot 1 goes to pot 4.
  if (g.buildOrderDone || g.counterThreshold) {
    const t = Math.trunc(pots[0]! / 10);
    pots[3]! += t;
    pots[0]! -= t;
  }

  // Short counter under the kind's threshold: a tenth of pot 2 goes to pots 1 and 4, twice that leaves pot 2.
  if (g.shortValue < THRESHOLDS[row.thresholdIndex]!) {
    const t = Math.trunc(pots[1]! / 10);
    pots[0]! += t;
    pots[3]! += t;
    pots[1]! -= 2 * t;
  }

  return { base, cash, pots: [pots[0]!, pots[1]!, pots[2]!, pots[3]!] };
}

/** Gates that are all closed: the state after the percentage split alone (useful for tests and the first turn). */
export const NO_GATES: IncomeGates = {
  erfinder: 0,
  letterMaskSatisfied: false,
  schatzkammer: 1,
  buildOrderDone: false,
  bauernhaus: 0,
  featureBit: false,
  shortValue: 100,
  steinmetz: 1,
  stageDone: false,
  counterThreshold: false,
  letterCount: 0,
};
