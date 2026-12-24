// What each castle has spent on research, as the lines C103 and C107 see it (P8.4db;
// notes/P8.4da-campaign-and-comparison-lines.md). The game compares the last sample of its statistics curve and not the
// sum itself: FUN_00417770 takes a sample every 16 << n ticks, and FUN_00417e30 halves a full curve and raises n.

import { FIRST_RESEARCH, RESEARCH_COST } from './cpuPlannerTables.js';
import { TYPE_PALACE, count, type Sim, type SimCastle } from './sim/state.js';

const SAMPLES = 50;
/** Samples are taken when the tick has this value under the mask (0x415713). */
const PHASE = 5;
/** A sample is a byte in units of 100 gold (0x23809fc / 100). */
const UNIT = 100;

export class ResearchSpending {
  /** 0x23809fc: the price is added when the research ends (0x409c44). */
  private readonly spent: number[] = [];
  private last: number[] = [];
  private filled = 0;
  private slowdown = 0;

  finished(side: number, id: number): void {
    this.spent[side] = (this.spent[side] ?? 0) + (RESEARCH_COST[id - FIRST_RESEARCH] ?? 0);
  }

  /** Call once per tick. */
  tick(sim: Sim): void {
    if ((sim.clock & ((16 << this.slowdown) - 1)) !== PHASE) return;
    const before = this.last;
    const { action } = sim.inputs.rules;
    // The curve of a beaten castle stays level.
    const beaten = (c: SimCastle): boolean => (action ? c.liveWeapons === 0 : count(c, TYPE_PALACE) === 0);
    this.last = sim.castles.map((c, i) =>
      (beaten(c) ? before[i] ?? 0 : Math.trunc((this.spent[i] ?? 0) / UNIT) & 0xff));
    if (++this.filled < SAMPLES) return;
    this.last = this.last.map((v, i) => (v + (before[i] ?? 0)) >> 1);
    this.filled = SAMPLES / 2;
    this.slowdown += 1;
  }

  /** The last sample of a castle. */
  of(side: number): number { return this.last[side] ?? 0; }
}
