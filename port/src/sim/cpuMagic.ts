// The magician of a computer castle in a match (P8.3rf; notes/P8.3rf-cpu-magic.md): what the planner (cpuPlanner.ts
// planSpell, 0x4158c6..0x41603f) reads and writes of him, and its cast order. The planner has checked tower, rest and gold
// itself, by slightly other rules than a person's menu, so the order is not checked again: 0x4071c0 does not either.

import type { CpuOrder } from '../cpuPlanner.js';
import type { CpuCastle, CpuRules } from '../cpuPlannerState.js';
import type { SpellId } from '../spells.js';
import { queueSpell } from './magic.js';
import type { Sim } from './state.js';

type MagicianFields = Pick<CpuCastle, 'spells' | 'spell' | 'learnTime' | 'charge' | 'spellsRunning'>;

/** The magician under the planner's names. Writing `learnTime` and `spell` starts a research, as in the game. */
export function magicianView(sim: Sim, owner: number): MagicianFields {
  const player = sim.magic.players[owner]!;
  const { magician } = player;
  return {
    get spells() { return magician.known; },
    get spell() { return magician.spell; },
    set spell(id) { magician.spell = id; },
    get learnTime() { return magician.research; },
    set learnTime(seconds) { magician.research = seconds; },
    get charge() { return magician.rest; },
    set charge(seconds) { magician.rest = seconds; },
    get spellsRunning() { return player.activeSpells; },
  };
}

/** The level's limits on magic. They come from the match, not from the castle's rules, and the truce can end early. */
export const magicRules = (sim: Sim, owner: number): Pick<CpuRules, 'spells' | 'spellStart' | 'spellMinutes'> => ({
  spells: sim.magic.allowed[owner]!,
  spellStart: sim.magic.delay[owner]! / 10,
  spellMinutes: sim.truce,
});

/** Carries out the planner's cast order with the random numbers it has drawn: first the word, then the 24 bytes. */
export function castPlanned(sim: Sim, owner: number, { id, target, rolls }: Extract<CpuOrder, { kind: 'spell' }>): void {
  const [word, ...bytes] = rolls;
  queueSpell(sim, owner, id as SpellId, target, { word: word!, bytes: bytes.map((roll) => roll & 0xff) });
}
