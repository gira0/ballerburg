// How strong a castle looks to the computer when it chooses whom to attack (0x41f780; P8.3qf, notes/P8.3qf-castle-strength.md).
// It never looks at the castle itself, only at the newest sample of tally.ts, which can be old: a sample comes every 16
// ticks at first and more seldom the longer the match lasts.

import { GRID_COLS } from '../removal.js';
import { isComputer, type Sim } from './state.js';

/** Tiles whose marks lie in memory just before the first sample: rows 28..31, columns 22 and 23. */
const LAST_ROWS = 28, LAST_COLS = 22;

/**
 * Before the first sample (tick 5) the game reads the word in front of the list of samples. That is the end of the map that
 * remembers walls and towers, two bits per tile (0x2380704), so a computer castle with walls in that corner looks strong. The
 * game keeps this map for computer castles only (0x4082a2).
 */
function wordBefore(marks: Uint8Array): number {
  let word = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 2; col++) word |= marks[(LAST_ROWS + row) * GRID_COLS + LAST_COLS + col]! << (8 * col + 2 * row);
  }
  return word;
}

/** Strength of a castle as a 16-bit word (0x23807c2 + 2 * number of samples). */
export function strengthSeen(sim: Sim, owner: number): number {
  const sample = sim.tally.castles[owner]!.samples.at(-1);
  if (sample !== undefined) return sample.strength & 0xffff;
  const castle = sim.castles[owner]!;
  return isComputer(castle) ? wordBefore(castle.cpu.marks) : 0;
}
