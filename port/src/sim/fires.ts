// Fires in a match (P8.3pa; notes/P8.3pa-shot-impacts.md): 0x4491d0 starts one, 0x412e50 counts them down once per
// tick, 0x405670 damages the buildings around one and lets it spread. Checked against the original functions in an
// emulator (tools_src/impact_vectors.py). The game also draws random numbers for the flames; they decide nothing,
// because every rule that needs a random number seeds the generator first, so they are left out here.

import { WALK_RADIUS2_DAMAGE, WALK_RADIUS2_EFFECT, WALK_WINDOW } from '../areaWalk.js';
import { Lcg } from '../computerOpponent.js';
import { areaDamage, areaDamageForType } from '../damage.js';
import type { RemovalEvent } from '../removal.js';
import { buildingsNear, damagePlaced } from './impacts.js';
import type { Sim } from './state.js';

export interface Fire {
  x: number;
  z: number;
  /** 0 or 1, index of FIRE_TICKS. Rain puts out the lower kind only (0x412f50). */
  kind: number;
  /** Ticks left. */
  left: number;
}

/** How long a fire of each kind burns (0x449364, 0x449376). */
const FIRE_TICKS = [600, 1200] as const;
const MAX_FIRES = 50;
/** Kind of fire per hit type (0x40ad26): Feuerkatapult, Heiße Gina, Feuerballista and weapon 0x31. */
export const FIRE_KIND: Readonly<Record<number, number>> = { 1: 0, 3: 1, 10: 0, 15: 0 };
/** A fire does damage every 64 ticks, and may spread every 128. */
const BURN_MASK = 63, SPREAD_MASK = 127;

export function startFire(sim: Sim, x: number, z: number, kind: number): void {
  if (sim.fires.length < MAX_FIRES) sim.fires.unshift({ x, z, kind, left: FIRE_TICKS[kind]! });
}

/** Rain puts out the fires of kind 0 (0x412f50); Greek fire keeps burning. */
export function putOutFires(sim: Sim): void {
  sim.fires = sim.fires.filter((f) => f.kind !== 0);
}

/** One tick of all fires, newest first. New fires wait for the next tick. */
export function tickFires(sim: Sim, removals: RemovalEvent[]): void {
  let spreads = false;
  for (const fire of [...sim.fires]) {
    fire.left -= 1;
    if (fire.left === 0) {
      sim.fires = sim.fires.filter((f) => f !== fire);
    } else if ((fire.left & BURN_MASK) === 0) {
      // The game sets this once and never clears it: every later fire of the same tick may spread too.
      if ((fire.left & SPREAD_MASK) === 0) spreads = true;
      burn(sim, fire, spreads, removals);
    }
  }
}

/** A building burns once per map square that it touches: the game does not keep track of the ones it has damaged here. */
function burn(sim: Sim, fire: Fire, spreads: boolean, removals: RemovalEvent[]): void {
  for (const placed of buildingsNear(sim, fire.x, fire.z, WALK_WINDOW, WALK_WINDOW)) {
    const dx = fire.x - placed.x, dz = fire.z - placed.z;
    const far = dx * dx + dz * dz;
    const damage = areaDamage(areaDamageForType(placed.building.shape.type), placed.castle.research);
    if (far >= WALK_RADIUS2_EFFECT || damage === 0) continue;
    if (spreads) {
      sim.rng = new Lcg(((dz << 7) | dx) ^ sim.clock);
      if ((sim.rng.next() & 3) === 0 && (dx !== 0 || dz !== 0)) startFire(sim, placed.x, placed.z, fire.kind);
    }
    if (far < WALK_RADIUS2_DAMAGE) damagePlaced(sim, placed, damage, removals);
  }
}
