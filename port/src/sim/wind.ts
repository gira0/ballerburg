// Wind of a match (P8.3pc; 0x411f20, notes/P8.3pa-shot-impacts.md): 256 entries of 32 ticks each, drawn from the seed
// of the match before it starts, and a base wind that a storm changes. Checked against the original function in an
// emulator (tools_src/impact_vectors.py).

import { Lcg } from '../computerOpponent.js';
import { CALM, SINE, type Wind } from '../shotPhysics.js';
import type { Sim } from './state.js';

/** Speed per wind strength 0..8 of the menu: int32 at 0x534ed8. */
export const WIND_SPEED = [0, 10, 25, 45, 70, 100, 135, 175, 220] as const;
/** Shortest time without a change per setting 0..5 of the menu, in entries: int32 at 0x534ec0. 0 never changes. */
export const WIND_HOLD = [64, 32, 16, 8, 4, 1] as const;
const ENTRIES = 256;
/** A stretch that would end behind this entry lasts to the end of the table. */
const LAST_CHANGE = 0xf6;
/** Largest turn at a change: 60 degrees in 1/4096 turns. */
const SWING = 682;

export interface WindSetting {
  strength: number;
  change: number;
  /** Direction at the start, 1/4096 turns (+0xee of the level record); 0 without one. */
  angle?: number;
}

export function windTable(seed: number, { strength, change, angle: first = 0 }: WindSetting): Wind[] {
  const speed = WIND_SPEED[strength], hold = WIND_HOLD[change];
  if (speed === undefined || hold === undefined) throw new RangeError(`wind strength ${strength}, change ${change}`);
  const blow = (angle: number): Wind => [(speed * SINE[(angle + 0x400) & 0xfff]!) >> 12, (speed * SINE[angle]!) >> 12];
  if (change === 0) return new Array<Wind>(ENTRIES).fill(blow(first & 0xfff));
  const rng = new Lcg(seed);
  const table: Wind[] = [];
  let angle = first;
  while (table.length < ENTRIES) {
    let end = table.length + (rng.next() & 31) + hold;
    if (end > LAST_CHANGE) end = ENTRIES;
    angle = (angle + rng.below(2 * SWING + 1) - SWING) & 0xfff;
    const wind = blow(angle);
    while (table.length < end) table.push(wind);
  }
  return table;
}

/** Wind that the aim of a computer castle allows for (0x422d04, 0x4255d3): none in fog. The balls meet it all the same. */
export const windSeen = (sim: Sim): Wind => (sim.magic.weather.fog ? CALM : windAt(sim, sim.clock));

/** Wind that a ball meets at a tick (0x4a0090). */
export function windAt(sim: Sim, tick: number): Wind {
  const [x, z] = sim.inputs.wind?.[(tick >> 5) & (ENTRIES - 1)] ?? CALM;
  // A storm changes the base wind (0x2399868).
  const [bx, bz] = sim.magic.weather.wind;
  return [x + bx, z + bz];
}
