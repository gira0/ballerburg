// The turn clock of the battle screen in a HotSeat match (P8.4fr). Only a game in turns has one (turns.ts): the seconds
// left of the turn on, counted with the same rule as the clock of the original (hudPages.ts turnSeconds, 0x4516b0).
import type { Match } from '../match.js';
import { TURN_UNITS, turnsEnabled } from '../turns.js';
import { turnSeconds } from './hudPages.js';

/** Whose turn runs and its seconds left, or nothing when the match runs in real time. */
export function turnClockOf(m: Match): { side: number; seconds: number } | undefined {
  if (!turnsEnabled(m.chapter, m.level)) return undefined;
  return { side: m.turn.current, seconds: turnSeconds(m.turn.turn, TURN_UNITS, m.sim.clock) };
}
