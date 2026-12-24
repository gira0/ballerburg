// When a match may turn violent (P8.5fg; notes/P8.3pi-level-wind-spells-truce.md): two limits of the level record that the
// fire function 0x4241f0 checks. Each side has a time before which it can neither fire nor cast (+0x100). On top of that
// the computer castles keep the peace for some minutes (+0x104), until anybody fires or a spell starts.

import { isComputer, type Sim } from './state.js';
import { TICK_SHIFT } from '../turns.js';

const seconds = (sim: Sim): number => sim.clock >> TICK_SHIFT;

/** The delay of the side alone: all that a zeppelin waits for (0x424388, 0x424466, 0x42456b). */
export const attackDelayed = (sim: Sim, owner: number): boolean => seconds(sim) < sim.magic.delay[owner]!;

/** Whether the level still forbids a castle to fire (0x424376..0x424f45). */
export function tooEarlyToFire(sim: Sim, owner: number): boolean {
  if (attackDelayed(sim, owner)) return true;
  return isComputer(sim.castles[owner]!) && seconds(sim) < sim.truce * 60;
}

/** A shot (0x406d15), a zeppelin's bomb (0x407db1) or the start of a spell (0x40af33) ends the peace of the computer castles for good. */
export function endTruce(sim: Sim): void {
  sim.truce = 0;
}
