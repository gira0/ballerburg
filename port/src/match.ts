// A match (P8.3k, P8.3p; notes/P8.3p-real-time-match-core.md): the real-time core (sim/) with the rules around it.
//   sim/         one tick queue for building, buying, repair, tearing down, shots and reload
//   turns.ts     the HotSeat turn gate: chapter 5 above level 8 (P4.5k). All other matches run in real time
//   modes        Freies Spiel (P8.3n; notes/P8.3n-free-play-mode-gates.md, from P4.13 and P4.13a), optional:
//     - Action (0) has no economy: gold stays 0, nothing is built or repaired, and a castle without weapons loses;
//     - the minutes of a mode are a par time for the score, not a limit (notes/P4.13-mode-start-sets.md).
//   campaign/    the level that is played, when there is one: its start values, goals and stages (setup.ts)
// No game bytes are copied here: tables are passed in by the caller.

import { FREE_CHAPTER_LEVELS } from './campaign/freePlay.js';
import type { CollisionTables } from './collision.js';
import type { ShotTables, Wind } from './shotPhysics.js';
import { giveOrder, type Refusal } from './sim/orders.js';
import { createSim, tickSim } from './sim/sim.js';
import { TYPE_PALACE, noAutoRepair, type CastleSetup, type Sim, type SimRules } from './sim/state.js';
import { SLOTS, stepTurn, turnsEnabled, type TurnState } from './turns.js';

export { VIEW_CENTRE } from './castles.js';

/** Cell type of the palace (P4.5h, ballerburg-palace-cell-writer). Losing it ends the side's round. */
export const PALACE_TYPE = TYPE_PALACE;

/** Most buildings of a castle in a match without a level record, which has its own number: the size of the cell list. */
export const BUILDING_LIMIT = 200;

/** Freie Spiel mode index (DAT_02378ca2, P4.13 section 1). Frei has no plain index yet, so it is not here. */
export const FREE_MODE = { action: 0, schnell: 1, taktik: 2, strategie: 3 } as const;
export type FreeMode = (typeof FREE_MODE)[keyof typeof FREE_MODE];

/** The rules of a mode index. Throws for an index that is not one of the four named modes. */
export function modeRules(mode: number): (typeof FREE_CHAPTER_LEVELS)[number] {
  const rules = Number.isInteger(mode) ? FREE_CHAPTER_LEVELS[mode] : undefined;
  if (rules === undefined) throw new RangeError('Freie Spiel mode must be 0..3');
  return rules;
}

export interface MatchConfig {
  chapter: number;
  level: number;
  terrain: CollisionTables;
  shots: ShotTables;
  /** 33..40 (aim.ts matchGravity). */
  gravity: number;
  /** Wind of the match (sim/wind.ts); calm without it. */
  wind?: readonly Wind[];
  /** One per side. */
  castles: readonly CastleSetup[];
  seed: number;
  /** Freie Spiel mode index (FREE_MODE). Undefined means no mode gates. */
  mode?: number;
  /** Rules of a chosen level (campaign/setup.ts). Without them the mode decides. */
  rules?: SimRules;
}

export interface Match {
  readonly chapter: number;
  readonly level: number;
  /** Freie Spiel mode index, or undefined when the match has no mode. */
  readonly mode: number | undefined;
  readonly sim: Sim;
  turn: TurnState;
}

export function newMatch(cfg: MatchConfig): Match {
  const { castles, chapter, level, terrain, shots, gravity, mode } = cfg;
  if (castles.length < 1 || castles.length > SLOTS) throw new RangeError('1..4 sides');
  const action = cfg.rules?.action ?? (mode !== undefined && modeRules(mode).mode === FREE_MODE.action);
  const setups = action ? castles.map((c) => ({ ...c, gold: 0 })) : castles;
  const sim = createSim(setups, {
    terrain, shots, gravity, ...(cfg.wind && { wind: cfg.wind }),
    rules: { stagedSpells: chapter >= 5 && chapter !== 6, ...(cfg.rules ?? { action, buildingLimit: BUILDING_LIMIT }) },
  }, cfg.seed);
  if (turnsEnabled(chapter, level)) for (const castle of sim.castles) castle.autoRepair = noAutoRepair();
  return {
    chapter,
    level,
    mode,
    sim,
    turn: { turn: 0, current: 0, alive: Array.from({ length: SLOTS }, (_, k) => k < castles.length) },
  };
}

/** Gives an order for a side. In a HotSeat match only the side on turn may act. Returns why it was refused. */
export function orderInMatch(m: Match, side: number, order: unknown): Refusal | 'turn' | undefined {
  if (turnsEnabled(m.chapter, m.level)) {
    if (side !== m.turn.current) return 'turn';
    // HotSeat has no automatic repair, and an order must not turn it on (0x427008).
    if ((order as { k?: unknown } | null)?.k === 'priorities') return 'mode';
  }
  return giveOrder(m.sim, side, order);
}

/** Advances the match by one game tick. Returns true when the round is over. */
export function tickMatch(m: Match): boolean {
  if (m.sim.over) return true;
  const tick = m.sim.clock;
  tickSim(m.sim, turnsEnabled(m.chapter, m.level) ? m.turn.current : undefined);
  const alive = m.turn.alive.map((_, k) => m.sim.castles[k]?.lost === false);
  // The turn passes at the end of its tick, after the round check (0x415012, then 0x41583a).
  m.turn = stepTurn({ ...m.turn, alive }, tick, m.chapter, m.level);
  return m.sim.over;
}

/** Sides that lost, lowest first. */
export function losers(m: Match): number[] {
  return m.sim.castles.flatMap((c, i) => (c.lost ? [i] : []));
}
