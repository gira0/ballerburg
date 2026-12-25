// Until when a person may build and repair (P8.5fb; notes/P8.5fb-own-rules-page.md): the minutes +0xfd and +0xfe of the level record.
// The game takes the buttons away afterwards (0x45a4b2, 0x45a553, 0x45a5ba, 0x4538c3); here the order is refused. The computer
// castles look at the same minutes in their plans (cpuPlanner.ts).

import { TICK_SHIFT } from '../turns.js';
import { levelNow } from './economy.js';
import { isComputer, type Sim, type SimCastle } from './state.js';

const past = (sim: Sim, minutes: number): boolean => sim.clock >> TICK_SHIFT > minutes * 60;

export const tooLateToBuild = (sim: Sim, castle: SimCastle): boolean =>
  !isComputer(castle) && levelNow(sim) !== undefined && past(sim, castle.rules.buildMinutes);

export const tooLateToRepair = (sim: Sim, castle: SimCastle): boolean =>
  !isComputer(castle) && levelNow(sim) !== undefined && past(sim, castle.rules.repairMinutes);

/** After this time the building list has no walls and towers any more (0x483b19). Only the list tests it, not the order. */
export const tooLateForWalls = (sim: Sim, castle: SimCastle): boolean =>
  !isComputer(castle) && levelNow(sim) !== undefined && past(sim, castle.rules.wallMinutes);
