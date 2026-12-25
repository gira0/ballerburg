// Who has won or lost a match (P8.5fa; notes/P8.5fa-play-missions-and-modes.md): 0x4163f0 judges a level by its record,
// 0x4174b0 ends the round or goes on to the level's next stage. A match without a level record ends when one side is left.

import { judgeAction } from '../campaign/freePlay.js';
import { FREE_CHAPTER, TUTORIAL_CHAPTER, judge, type Verdict } from '../campaign/goals.js';
import { FIRST_BUILDING, BUILDING_BITS } from '../campaign/levelRecord.js';
import { TICK_SHIFT, TURN_CHAPTER } from '../turns.js';
import { applyLevel, levelNow } from './economy.js';
import { TYPE_PALACE, count, type Sim, type SimCastle } from './state.js';
import { stampTime, stands } from './tally.js';

function lose(sim: Sim, side: number): void {
  const castle = sim.castles[side]!;
  if (castle.lost) return;
  stampTime(sim, side);
  castle.lost = true;
  sim.events.push({ kind: 'lost', side });
}

function endRound(sim: Sim): void {
  if (sim.over) return;
  sim.over = true;
  sim.events.push({ kind: 'over', losers: sim.castles.flatMap((c, i) => (c.lost ? [i] : [])) });
}

const humanOf = (sim: Sim): number => {
  const side = levelNow(sim)!.human;
  return sim.castles.findIndex((c) => c.side === side);
};

/** A team has won (0x4174b0): the next stage of the level if it is the human's and there is one, else the end. */
function teamWins(sim: Sim, team: number): void {
  const { goals } = sim.inputs.rules;
  if (goals && sim.castles[humanOf(sim)]!.team === team && sim.stage + 1 < goals.records.length) {
    // Only the record changes: the clock, the castles and their gold and people go on as they are.
    sim.stage += 1;
    applyLevel(sim);
    sim.events.push({ kind: 'stage', stage: sim.stage });
    return;
  }
  for (const [i, castle] of sim.castles.entries()) if (castle.team !== team) lose(sim, i);
  sim.tally.winners = team;
  endRound(sim);
}

function humanLoses(sim: Sim): void {
  lose(sim, humanOf(sim));
  endRound(sim);
}

/** The finished Superwaffe wins the round for its builder's team (0x40883d, P5.8b). */
export const superweaponFinished = (sim: Sim, owner: number): void => teamWins(sim, sim.castles[owner]!.team);

/**
 * A computer castle without its palace counts as a person's from now on (0x418752): it gives no more orders, and its
 * Steinmetz repairs by himself. The gold he spares is in the byte where the planner kept its stage (0x237f441).
 */
function retire(castle: SimCastle): void {
  castle.level = 0;
  castle.wealth.usesPots = false;
  castle.autoRepair = { ...castle.autoRepair, keep: (castle.cpu.economyStage << 24) >> 24 };
}

/** A palace fell to `sim.attacker` (0x4186af..0x4187bc). In Action that loses the match for the attacker. */
export function palaceFell(sim: Sim, owner: number): void {
  const { action, goals } = sim.inputs.rules;
  const castle = sim.castles[owner]!;
  // In HotSeat the round check alone decides: this rule asks for chapter 7 or 8 (0x41864d).
  if (goals === undefined || goals.chapter === TURN_CHAPTER || sim.over) return;
  if (!action) {
    if (castle.level > 0) {
      retire(castle);
      lose(sim, owner);
    }
    return;
  }
  if (!action || goals === undefined || sim.over) return;
  if (sim.attacker === owner) {
    // The game does not offer to tear down a palace; an order that does is a surrender here.
    lose(sim, owner);
    endRound(sim);
    return;
  }
  teamWins(sim, castle.team);
}

/** Building types a castle has finished, among those a goal can name. */
const standing = (castle: SimCastle): number[] =>
  Array.from({ length: BUILDING_BITS }, (_, n) => FIRST_BUILDING + n).filter((type) => count(castle, type) > 0);

function judgeLevel(sim: Sim): Verdict {
  const { action, goals } = sim.inputs.rules;
  const { chapter, level } = goals!;
  const human = humanOf(sim);
  if (action && chapter === FREE_CHAPTER) {
    for (const [i, c] of sim.castles.entries()) if (i !== human && c.liveWeapons === 0) lose(sim, i);
    return judgeAction(human, sim.castles.map((c) => ({ present: true, team: c.team, weapons: c.liveWeapons })));
  }
  for (const [i, c] of sim.castles.entries()) if (c.firstLevel > 0 && count(c, TYPE_PALACE) === 0) lose(sim, i);
  const sides = [];
  for (const c of sim.castles) sides[c.side] = { palace: count(c, TYPE_PALACE) > 0, buildings: standing(c) };
  const own = sim.castles[human]!;
  return judge(levelNow(sim)!, {
    units: sim.clock >> TICK_SHIFT, sides, gold: own.wealth.gold, people: own.wealth.people, research: own.research,
    owed: sim.owed,
  }, chapter, level);
}

/**
 * Round check, every 32 ticks. `onTurn` is the side on turn in a HotSeat match: the game tests that side alone against the
 * limit, and when it is out it loses alone and nobody has won (0x4169ad, P7.7).
 */
export function checkRound(sim: Sim, onTurn?: number): void {
  if (sim.over) return;
  for (const [i, castle] of sim.castles.entries()) if (stands(sim, castle)) stampTime(sim, i);
  if (sim.inputs.rules.goals && onTurn === undefined) {
    // Nobody wins or loses a tutorial: its steps lead to the end (0x415006 skips the check).
    if (sim.inputs.rules.goals.chapter === TUTORIAL_CHAPTER) return;
    const { outcome } = judgeLevel(sim);
    if (outcome === 'won') teamWins(sim, sim.castles[humanOf(sim)]!.team);
    else if (outcome === 'lost') humanLoses(sim);
    return;
  }
  // No palace, in Action no weapon, or out of time.
  const units = sim.clock >> TICK_SHIFT;
  const beaten = (c: SimCastle): boolean => (sim.inputs.rules.action ? c.liveWeapons === 0 : count(c, TYPE_PALACE) === 0);
  const late = (c: SimCastle): boolean => c.limitMinutes > 0 && units > c.limitMinutes * 60;
  const checked = onTurn === undefined ? undefined : sim.castles[onTurn];
  if (checked && (beaten(checked) || late(checked))) {
    lose(sim, onTurn!);
    endRound(sim);
    return;
  }
  for (const [i, castle] of sim.castles.entries()) if (beaten(castle) || (!checked && late(castle))) lose(sim, i);
  const left = sim.castles.filter((c) => !c.lost);
  if (left.length < sim.castles.length && new Set(left.map((c) => c.team)).size <= 1) {
    if (left[0]) sim.tally.winners = left[0].team;
    endRound(sim);
  }
}
