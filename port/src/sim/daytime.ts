// The time of day in a match and what night forbids (P8.3qc; notes/P8.3qc-night-and-fog.md). The game keeps a clock of its
// own for the day (0x2378c58) beside the tick counter: the level record sets where it starts and whether it runs (+0xf5).
// The computer's aim gets worse at night (sim/cpu.ts), and two bytes of the record forbid shots or work then.
// Checked against the original functions in an emulator (tools_src/night_fog_vectors.py).

import { levelNow } from './economy.js';
import { isComputer, type Sim } from './state.js';

/** One day in ticks, about eight and a half minutes. 0x800 is noon, 0x1800 midnight. */
export const DAY_TICKS = 0x2000;
/** Night lies between these, both excluded (0x4079ac, 0x4079b3). */
const DUSK = 0x1400, DAWN = 0x1c00;

/** Setting +0xf5 of the level record. */
export const DAY_TIME = { runs: 0, morning: 1, noon: 2, night: 3, runsToo: 4 } as const;
/** Where the clock starts per setting (0x412022..0x412052). */
const START: readonly number[] = [0, 0, 0x800, 0x1800, 0];

export interface Daytime {
  /** 0x2378c58. It does not wrap; a view takes it modulo DAY_TICKS. */
  clock: number;
  /** 0x2378c74, set at the start of every tick. */
  night: boolean;
}

/** A match without a level record stands at noon, like all four modes of the Freies Spiel. */
const modeOf = (sim: Sim): number => levelNow(sim)?.dayTime ?? DAY_TIME.noon;

export function isNight(clock: number, mode: number): boolean {
  const time = clock & (DAY_TICKS - 1);
  return mode === DAY_TIME.night || (time > DUSK && time < DAWN);
}

/** The day at the start of a match (0x412012). A later stage goes on with the clock of the one before. */
export function firstDay(sim: Sim): Daytime {
  const mode = modeOf(sim), clock = START[mode] ?? 0;
  return { clock, night: isNight(clock, mode) };
}

/** Before the orders of a tick (0x4079a0). */
export function startOfTick(sim: Sim): void {
  sim.day.night = isNight(sim.day.clock, modeOf(sim));
}

/** After a tick (0x40e2df): the clock runs with two of the settings only. */
export function endOfTick(sim: Sim): void {
  const mode = modeOf(sim);
  if (mode === DAY_TIME.runs || mode === DAY_TIME.runsToo) sim.day.clock += 1;
}

/** Hour tiles of the settings whose light stands still (0x44d55c, 0x44d572, 0x44d588). */
const FIXED_HOURS: Readonly<Record<number, number>> = { [DAY_TIME.morning]: 0xf0, [DAY_TIME.noon]: 0x40, [DAY_TIME.night]: 0xc0 };

/**
 * Hour tile of the light picture with its fraction, 0 up to 256: 0x40 is noon, 0xc0 midnight. The light of `runsToo` goes
 * eight times as fast (0x44d532); no record on the media has it.
 */
export function hourOfClock(clock: number, mode: number): number {
  const pace = mode === DAY_TIME.runsToo ? 8 : 1;
  return FIXED_HOURS[mode] ?? (clock * pace % DAY_TICKS) / 32;
}

export function hourOf(sim: Sim): number {
  return hourOfClock(sim.day.clock, modeOf(sim));
}

/** Whether the level lets nobody fire at this hour (+0xf6; 0x424224). */
export const peaceAtNight = (sim: Sim): boolean => sim.day.night && levelNow(sim)?.peaceAtNight === true;

/**
 * Whether a person's builders sleep: nothing is bought, built, repaired or torn down (+0xf7). In the game the menus check it
 * (0x45a4fd, 0x4537b4, 0x453870), not the orders. A computer castle has the same rule in its planner, except for tearing down.
 */
export function buildersSleep(sim: Sim, owner: number): boolean {
  const castle = sim.castles[owner]!;
  return sim.day.night && !castle.rules.nightWork && !isComputer(castle);
}
