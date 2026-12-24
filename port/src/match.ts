// A match (P8.3k, P8.3p; notes/P8.3p-real-time-match-core.md): the real-time core (sim/) with the rules around it.
//   sim/         one tick queue for building, buying, repair, tearing down, shots and reload
//   turns.ts     the HotSeat turn gate: chapter 5 above level 8 (P4.5k). All other matches run in real time
//   modes        Freies Spiel (P8.3n; notes/P8.3n-free-play-mode-gates.md, from P4.13 and P4.13a), optional:
//     - Action (0) has no economy: gold stays 0, nothing is built or repaired, and a castle without weapons loses;
//     - the default time limit per castle is the mode's minutes (10 / 15 / 45 / 60; P4.13 section 4);
//     - the weapon factor (n + 1) / 2 is defined for the other modes (see weaponFactor for the manual conflict);
//     - the allowance bytes of FUN_00480e50 are listed per mode with their meaning left unnamed (P4.13 section 3a).
// No game bytes are copied here: tables are passed in by the caller.

import type { CollisionTables } from './collision.js';
import type { ShotTables, Wind } from './shotPhysics.js';
import { giveOrder, type Refusal } from './sim/orders.js';
import { createSim, tickSim } from './sim/sim.js';
import { TYPE_PALACE, type CastleSetup, type Sim } from './sim/state.js';
import { SLOTS, stepTurn, turnsEnabled, type TurnState } from './turns.js';

export { VIEW_CENTRE } from './castles.js';

/** Cell type of the palace (P4.5h, ballerburg-palace-cell-writer). Losing it ends the side's round. */
export const PALACE_TYPE = TYPE_PALACE;

/** Most buildings of a castle (0x2399978). UNVERIFIED for single modes: the size of the game's cell list. */
export const BUILDING_LIMIT = 200;

/** Freie Spiel mode index (DAT_02378ca2, P4.13 section 1). Frei has no plain index yet, so it is not here. */
export const FREE_MODE = { action: 0, schnell: 1, taktik: 2, strategie: 3 } as const;
export type FreeMode = (typeof FREE_MODE)[keyof typeof FREE_MODE];

export interface ModeRules {
  readonly name: string;
  /** Time limit used when a side has none, in minutes (FUN_004283b0 threshold, P4.13 section 4). */
  readonly limitMinutes: number;
  /** False in Action: no income, no build or repair, cash stays 0 (P4.13 section 2, P4.6h). */
  readonly economy: boolean;
  /** Allowance bytes written by FUN_00480e50 (P4.13 section 3a): fixed entries only, index -> value. Meaning unnamed. */
  readonly allowance: Readonly<Record<number, number>>;
}

/** Mode rules by index. Values are the ones read from the EXE (notes/P4.13-freie-spiel-modes.md). */
export const FREE_MODE_RULES: readonly ModeRules[] = [
  { name: 'Action', limitMinutes: 10, economy: false, allowance: { 0x25: 8, 0x27: 2, 0x29: 2, 0x2b: 1 } },
  { name: 'Schnellspiel', limitMinutes: 15, economy: true, allowance: { 0x25: 8, 0x27: 2, 0x29: 2, 0x2b: 1 } },
  { name: 'Taktik', limitMinutes: 45, economy: true, allowance: { 0x25: 6, 0x29: 1 } },
  { name: 'Strategie', limitMinutes: 60, economy: true, allowance: { 0x25: 3, 0x29: 1 } },
];

/** The rules of a mode index. Throws for an index that is not one of the four named modes. */
export function modeRules(mode: number): ModeRules {
  const rules = Number.isInteger(mode) ? FREE_MODE_RULES[mode] : undefined;
  if (rules === undefined) throw new RangeError('Freie Spiel mode must be 0..3');
  return rules;
}

/**
 * Weapon amount factor for `enemies` opponents (FUN_0042a080, P4.13 section 3b): 1 in Action, (n + 1) / 2 otherwise.
 * The code applies it to every non-Action mode; the manual states it for Schnellspiel only. This is UNVERIFIED at
 * run time and is the open check in P8.3na.
 */
export function weaponFactor(mode: number, enemies: number): number {
  modeRules(mode);
  if (!Number.isInteger(enemies) || enemies < 1 || enemies > 3) throw new RangeError('1..3 enemies');
  return mode === FREE_MODE.action ? 1 : (enemies + 1) / 2;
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
  /** One per side. A castle without `limitMinutes` gets the limit of the mode. */
  castles: readonly CastleSetup[];
  seed: number;
  /** Freie Spiel mode index (FREE_MODE). Undefined means no mode gates. */
  mode?: number;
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
  const rules = mode === undefined ? undefined : modeRules(mode);
  const economy = rules?.economy ?? true;
  const setups = castles.map((c) => ({
    ...c,
    gold: economy ? c.gold : 0,
    limitMinutes: c.limitMinutes ?? rules?.limitMinutes ?? 0,
  }));
  return {
    chapter,
    level,
    mode,
    sim: createSim(setups, {
      terrain, shots, gravity, ...(cfg.wind && { wind: cfg.wind }),
      rules: { action: !economy, buildingLimit: BUILDING_LIMIT, stagedSpells: chapter >= 5 && chapter !== 6 },
    }, cfg.seed),
    turn: { turn: 0, current: 0, alive: Array.from({ length: SLOTS }, (_, k) => k < castles.length) },
  };
}

/** Gives an order for a side. In a HotSeat match only the side on turn may act. Returns why it was refused. */
export function orderInMatch(m: Match, side: number, order: unknown): Refusal | 'turn' | undefined {
  if (turnsEnabled(m.chapter, m.level) && side !== m.turn.current) return 'turn';
  return giveOrder(m.sim, side, order);
}

/** Advances the match by one game tick. Returns true when the round is over. */
export function tickMatch(m: Match): boolean {
  if (m.sim.over) return true;
  tickSim(m.sim);
  const alive = m.turn.alive.map((_, k) => m.sim.castles[k]?.lost === false);
  m.turn = stepTurn({ ...m.turn, alive }, m.sim.clock, m.chapter, m.level);
  return m.sim.over;
}

/** Sides that lost, lowest first. */
export function losers(m: Match): number[] {
  return m.sim.castles.flatMap((c, i) => (c.lost ? [i] : []));
}
