// Build-up of a cell's durability over its build time (P8.3if; notes/P8.3if-durability-build-up.md).
//   orderConstruction  the order queue entry 0x406aa5: start tick and build time
//   stepConstruction   one run of the queue pump 0x4079a0 for this cell: start 0x408100, build tick 0x408570,
//                      finish 0x408620 (with the Mauerausbau change of wall and tower type)
// Checked against the original functions run in an emulator (tools_src/build_progress_vectors.py), not in play.
// Not ported from the finish handler: speech, redraw, the wall shape choice (0x42cff0), the effects of finished
// buildings (Bauernhaus, Erfinder, Magierturm) and the Superwaffe win.

import { fullDurability, startingDurability } from './damage.js';

/** Build time per cell type 0..0x21 in units of 16 ticks: int16 table at 0x535090. */
export const BUILD_TIME_TABLE_VA = 0x535090;
export const BUILD_TIME: readonly number[] = [
  10, 10, 10, 10, 10, 10, 15, 15, 15, 15, 15, 15, 18, 24, 24, 0, 0, 90, 9, 15, 15, 18, 24, 60, 15, 30, 32, 32,
  15, 50, 0, 0, 0, 0,
];
const TICKS_PER_UNIT_SHIFT = 4;

/** Player flag of the finished research Mauerausbau (bit 0x2 of 0x237f42c, tested at 0x40868a). */
export const FLAG_MAUERAUSBAU = 0x2;
const LAST_SMALL_WALL = 5;
const LARGE_WALL = 6;
const SMALL_TOWER = 12;
const LARGE_TOWER = 13;

export interface Construction {
  /** Tick on which the cell appears; the build ticks follow it. */
  readonly startTick: number;
  /** Build ticks left (low 12 bits of the cell's second word). */
  ticksLeft: number;
  /** Build ticks until the next durability point (cell byte +5). */
  countdown: number;
  /** Type that was ordered, when Mauerausbau made the cell better during the work (sim/research.ts). */
  ordered?: number;
}

/** The part of a castle cell that construction changes. `construction` is absent once the cell is finished. */
export interface BuildableCell {
  type: number;
  durability: number;
  construction?: Construction;
}

/** Build time of a cell type in game ticks. 0 means the cell is finished at once. */
export function buildTicks(type: number): number {
  return (BUILD_TIME[type] ?? 0) << TICKS_PER_UNIT_SHIFT;
}

/** Build ticks per durability point, less one: the value the countdown restarts from (0x4081bb..0x4081e1). */
function countdownStart(type: number): number {
  return Math.trunc(buildTicks(type) / fullDurability(type)) - 1;
}

/**
 * Durability and construction state of a cell ordered on `tick`. It appears on the next tick. A type without a build
 * time is finished at once here; the game finishes it on that next tick.
 */
export function orderConstruction(type: number, tick: number): Pick<BuildableCell, 'durability' | 'construction'> {
  const ticksLeft = buildTicks(type);
  const durability = startingDurability(type, ticksLeft);
  if (ticksLeft === 0) return { durability };
  return { durability, construction: { startTick: tick + 1, ticksLeft, countdown: countdownStart(type) } };
}

/** Finish a cell (0x408620). With Mauerausbau small walls and towers become large ones and keep their share. */
function finish(cell: BuildableCell, ownerFlags: number): void {
  const small = cell.construction?.ordered ?? cell.type;
  if ((ownerFlags & FLAG_MAUERAUSBAU) !== 0) {
    if (small <= LAST_SMALL_WALL) cell.type = LARGE_WALL;
    else if (small === SMALL_TOWER) cell.type = LARGE_TOWER;
  }
  const full = fullDurability(cell.type);
  if (full !== fullDurability(small)) cell.durability = Math.trunc((cell.durability * full) / fullDurability(small));
  cell.durability = Math.min(cell.durability, full);
  delete cell.construction;
}

/** Run one game tick for a cell. Does nothing when the cell is finished or appears on or after this tick. */
export function stepConstruction(cell: BuildableCell, tick: number, ownerFlags = 0): void {
  const c = cell.construction;
  if (c === undefined || tick <= c.startTick) return;
  c.ticksLeft -= 1;
  if (c.countdown > 0) {
    c.countdown -= 1;
  } else {
    c.countdown = countdownStart(cell.type);
    cell.durability += 1;
  }
  if (c.ticksLeft === 0) finish(cell, ownerFlags);
}
