// Match loop (P8.3k; notes/P8.3k-match-loop.md): one state machine that ties the ported rules together.
//   turns.ts      turn order and round end by palace removal or time limit (P8.3e, P8.3j)
//   income.ts     per-turn income pots (P8.3cb)
//   repair.ts     repair price and points (P8.3ca)
//   damage.ts     direct hit damage per hit type and durability (P8.3d)
//   construction.ts durability build-up of new cells over the build time (P8.3if)
//   collision.ts  shot collision walk 0x4019b0 (P8.3a)
// The rules are the ported ones. The glue between them is marked UNVERIFIED where the EXE has not been
// checked at run time (see the notes file for the list and the follow-up P8.3ka):
//   - income is paid once per turn advance, and the income base is set to the side's `turnBase` each turn;
//   - a shot hits the cell whose footprint contains the hit point;
//   - the palace standing test uses the cells of type 29, not the two counters of FUN_004163f0;
//   - area damage to neighbouring cells is not applied (timed effects are open);
//   - Girokonto is not modelled: repairs are paid from cash only;
//   - the shot is a ready collision record; the launch and flight model (shotPhysics.ts) is not wired in.
// Freie Spiel mode gates (P8.3n; notes/P8.3n-free-play-mode-gates.md, from P4.13 and P4.13a). The mode is optional:
// without one the match has no mode gates, as before. With a mode:
//   - Action (0) has no economy: cash stays 0, no income is paid, and repair does nothing (P4.6h, P4.13 section 2);
//   - the default time limit per side is the mode's minutes (10 / 15 / 45 / 60; P4.13 section 4);
//   - the weapon factor (n + 1) / 2 is defined for the non-Action modes (see weaponFactor for the manual conflict);
//   - the allowance bytes of FUN_00480e50 are listed per mode with their meaning left unnamed (P4.13 section 3a).
// The palace rule is used in every mode. The Action win rule is not verified (follow-up P8.3na).
// No game bytes are copied here: tables are passed in by the caller.

import { CELL, FLAG_HIT, collide, type CollisionTables, type ShotRecord } from './collision.js';
import { stepConstruction, type Construction } from './construction.js';
import { applyDirectHit, fullDurability } from './damage.js';
import { buildingCost } from './economy.js';
import { applyIncome, NO_GATES, type IncomeGates, type IncomeState } from './income.js';
import { repairOrder } from './repair.js';
import {
  SLOTS,
  TICK_SHIFT,
  roundResult,
  stepTurn,
  type RoundResult,
  type TurnState,
  turnsEnabled,
} from './turns.js';

/** Cell type of the palace (P4.5h, ballerburg-palace-cell-writer). Losing it ends the side's round. */
export const PALACE_TYPE = 29;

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

export interface Cell {
  /** Cell type (the building type id; 0..47). */
  type: number;
  /** World x of the cell origin. The cell covers [x, x + size). */
  x: number;
  /** World z of the cell origin. The cell covers [z, z + size). */
  z: number;
  /** Edge of the footprint in world units; CELL when absent (castleLayout.ts sets the building's own size). */
  size?: number;
  durability: number;
  alive: boolean;
  /** Set while the cell is being built (construction.ts). */
  construction?: Construction;
}

export interface SideSetup {
  /** Player kind (DAT_0237f487); only kinds 0..2 have a verified income row (P8.3cb). */
  kind: number;
  /** Income base paid into the routine at each turn advance. UNVERIFIED source (caller supplies it). */
  turnBase: number;
  /** Starting cash (DAT_0237f420). */
  cash: number;
  cells: Cell[];
  /** Time limit in minutes; 0 means no limit (turns.ts, inferred). */
  limitMinutes?: number;
  /** Gate inputs of the income routine; the default is NO_GATES (the gate counts are not wired in). */
  gates?: IncomeGates;
}

export interface MatchConfig {
  chapter: number;
  level: number;
  tables: CollisionTables;
  sides: readonly SideSetup[];
  /** Freie Spiel mode index (FREE_MODE). Undefined means no mode gates (the match as before P8.3n). */
  mode?: number;
}

export type MatchEvent =
  | { type: 'turn'; turn: number; current: number }
  | { type: 'income'; side: number; cash: number }
  | { type: 'shot-miss'; side: number }
  | { type: 'hit'; side: number; target: number; cell: number; damage: number; removed: boolean }
  | { type: 'repair'; side: number; cell: number; units: number; spend: number }
  | { type: 'end'; losers: number[]; tick: number };

export interface Side {
  readonly kind: number;
  readonly turnBase: number;
  readonly limitMinutes: number;
  /** False in Action (mode gate): no income is paid and repairs are refused. */
  readonly economy: boolean;
  readonly gates: IncomeGates;
  readonly cells: Cell[];
  income: IncomeState;
}

export interface Match {
  readonly chapter: number;
  readonly level: number;
  /** Freie Spiel mode index, or undefined when the match has no mode. */
  readonly mode: number | undefined;
  readonly tables: CollisionTables;
  readonly sides: Side[];
  /** Game ticks (the tick counter; a turn lasts 30 units of 16 ticks). */
  tick: number;
  turn: TurnState;
  /** Round result; `over` is sticky once a side has lost. */
  result: RoundResult;
  events: MatchEvent[];
}

export interface HitReport {
  target: number;
  cell: number;
  damage: number;
  removed: boolean;
}

export function newMatch(cfg: MatchConfig): Match {
  if (cfg.sides.length < 1 || cfg.sides.length > SLOTS) throw new RangeError('1..4 sides');
  const rules = cfg.mode === undefined ? undefined : modeRules(cfg.mode);
  const sides: Side[] = cfg.sides.map((s) => {
    const economy = rules?.economy ?? true;
    return {
      kind: s.kind,
      turnBase: s.turnBase,
      limitMinutes: s.limitMinutes ?? rules?.limitMinutes ?? 0,
      economy,
      gates: s.gates ?? NO_GATES,
      cells: s.cells.map((c) => ({ ...c, ...(c.construction && { construction: { ...c.construction } }) })),
      income: { base: s.turnBase, cash: economy ? s.cash : 0, pots: [0, 0, 0, 0] },
    };
  });
  const alive = Array.from({ length: SLOTS }, (_, k) => k < sides.length);
  return {
    chapter: cfg.chapter,
    level: cfg.level,
    mode: cfg.mode,
    tables: cfg.tables,
    sides,
    tick: 0,
    turn: { turn: 0, current: 0, alive },
    result: { over: false, losers: [] },
    events: [],
  };
}

/** Turn order is enforced only where turns.ts enforces it (chapter 5 above level 8); elsewhere any side may act. */
function assertOnTurn(m: Match, side: number): void {
  if (turnsEnabled(m.chapter, m.level) && side !== m.turn.current) {
    throw new Error(`side ${side} is not on turn (current ${m.turn.current})`);
  }
}

function palaceStanding(side: Side): boolean {
  return side.cells.some((c) => c.alive && c.type === PALACE_TYPE);
}

/** Round end check (turns.ts roundResult). Called after every tick and every hit. */
function checkRound(m: Match): void {
  if (m.result.over) return;
  const result = roundResult({
    palaceStanding: m.sides.map(palaceStanding),
    elapsedUnits: m.tick >> TICK_SHIFT,
    limitMinutes: m.sides.map((s) => s.limitMinutes),
  });
  if (!result.over) return;
  m.result = result;
  const alive = m.turn.alive.map((_, k) => k < m.sides.length && !result.losers.includes(k));
  m.turn = { ...m.turn, alive };
  m.events.push({ type: 'end', losers: [...result.losers], tick: m.tick });
}

/** Income of every live side, once per turn advance (UNVERIFIED timing; P8.3ka). */
function payIncome(m: Match): void {
  m.sides.forEach((side, i) => {
    if (m.turn.alive[i] === false || !side.economy) return;
    const base = { ...side.income, base: side.turnBase };
    side.income = applyIncome(base, side.kind, side.gates);
    m.events.push({ type: 'income', side: i, cash: side.income.cash });
  });
}

/** One build tick for every live cell. The owner flags are 0: research is not modelled in the match. */
function buildCells(m: Match): void {
  for (const side of m.sides) {
    for (const cell of side.cells) if (cell.alive) stepConstruction(cell, m.tick);
  }
}

/** Advance one game tick: construction, the turn check (turns.ts) and the round check. Returns true when the match is over. */
export function tickMatch(m: Match): boolean {
  if (m.result.over) return true;
  m.tick += 1;
  buildCells(m);
  const next = stepTurn(m.turn, m.tick, m.chapter, m.level);
  if (next !== m.turn) {
    m.turn = next;
    payIncome(m);
    m.events.push({ type: 'turn', turn: next.turn, current: next.current });
  }
  checkRound(m);
  return m.result.over;
}

/** Tick until the turn counter changes or the match ends. Returns the number of ticks used. */
export function runToNextTurn(m: Match, maxTicks = 1 << 16): number {
  const start = m.turn.turn;
  let n = 0;
  while (!m.result.over && m.turn.turn === start && n < maxTicks) {
    tickMatch(m);
    n += 1;
  }
  return n;
}

/**
 * The current side fires one shot. `rec` is the shot record; the collision walk (collision.ts, mode 1 with no
 * hooks) decides where it lands. A hit on a live cell of any side applies direct damage of hit type `hitType`.
 * Returns the hit report, or null for a miss (ground or nothing).
 */
export function fire(m: Match, side: number, rec: ShotRecord, hitType: number): HitReport | null {
  if (m.result.over) throw new Error('match is over');
  assertOnTurn(m, side);
  collide(rec, m.tables, 1);
  if ((rec.flag & FLAG_HIT) === 0) {
    m.events.push({ type: 'shot-miss', side });
    return null;
  }
  const [hx, , hz] = rec.hit;
  const hit = findCell(m, hx, hz);
  if (hit === null) {
    m.events.push({ type: 'shot-miss', side });
    return null;
  }
  return strike(m, side, hit, hitType);
}

/** Throws unless `side` may fire now. */
export function assertCanFire(m: Match, side: number): void {
  if (m.result.over) throw new Error('match is over');
  assertOnTurn(m, side);
}

/** Direct hit on one cell: durability, removal, event and round check. */
export function strike(m: Match, side: number, hit: { target: number; cell: number }, hitType: number): HitReport {
  const cell = m.sides[hit.target]!.cells[hit.cell]!;
  const before = cell.durability;
  const r = applyDirectHit(before, hitType);
  cell.durability = r.durability;
  if (r.removed) cell.alive = false;
  // Damage taken: the whole durability when the cell goes, else the difference (damage.ts applyDamage).
  const damage = r.removed ? before : before - r.durability;
  const report: HitReport = { target: hit.target, cell: hit.cell, damage, removed: r.removed };
  m.events.push({ type: 'hit', side, ...report });
  checkRound(m);
  return report;
}

/** Column or row of a view cell whose origin is the level's centre (view cell 64 = world 0). */
export const VIEW_CENTRE = 64;

/**
 * The shot of the page (aim.ts flight) resolved against the castles: `cells` are the view cells the shot passed,
 * in order, ending at its terrain hit. The first cell that holds a live cell of another side takes the hit. Own
 * cells are never hit (no friendly fire). Returns null when the shot passes no enemy cell (a miss).
 */
export function resolvePath(m: Match, side: number, cells: readonly (readonly [number, number])[], hitType: number): HitReport | null {
  assertCanFire(m, side);
  for (const [col, row] of cells) {
    const x = (col - VIEW_CENTRE) * CELL + CELL / 2;
    const z = (row - VIEW_CENTRE) * CELL + CELL / 2;
    const hit = findEnemyCell(m, side, x, z);
    if (hit !== null) return strike(m, side, hit, hitType);
  }
  m.events.push({ type: 'shot-miss', side });
  return null;
}

/** True when the cell's footprint contains (x, z). */
function covers(cell: Cell, x: number, z: number): boolean {
  const size = cell.size ?? CELL;
  return x >= cell.x && x < cell.x + size && z >= cell.z && z < cell.z + size;
}

/** Live cell of a side other than `shooter` whose square contains (x, z). */
export function findEnemyCell(m: Match, shooter: number, x: number, z: number): { target: number; cell: number } | null {
  for (let s = 0; s < m.sides.length; s++) {
    if (s === shooter || m.turn.alive[s] === false) continue;
    const cells = m.sides[s]!.cells;
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c]!;
      if (cell.alive && covers(cell, x, z)) {
        return { target: s, cell: c };
      }
    }
  }
  return null;
}

/** Live cell whose square contains (x, z), searched side by side in order. UNVERIFIED lookup (see header). */
export function findCell(m: Match, x: number, z: number): { target: number; cell: number } | null {
  for (let s = 0; s < m.sides.length; s++) {
    if (m.turn.alive[s] === false) continue;
    const cells = m.sides[s]!.cells;
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c]!;
      if (cell.alive && covers(cell, x, z)) {
        return { target: s, cell: c };
      }
    }
  }
  return null;
}

/**
 * Repair one of the current side's cells (repair.ts, P8.3ca). Pays from cash only (Girokonto open).
 * Returns the points added and the gold spent; no cost means the type is not repairable (no cost, P4.6g).
 */
export function repair(m: Match, side: number, cellIndex: number): { units: number; spend: number } {
  if (m.result.over) throw new Error('match is over');
  assertOnTurn(m, side);
  const s = m.sides[side]!;
  const cell = s.cells[cellIndex];
  if (cell === undefined || !cell.alive) throw new Error('no live cell at that index');
  if (cell.construction !== undefined) return { units: 0, spend: 0 }; // refused and refunded (0x406b3e, 0x486f01)
  if (!s.economy) return { units: 0, spend: 0 }; // Action: no repair (mode gate, P8.3n)
  if (buildingCost(cell.type) === undefined) return { units: 0, spend: 0 };
  const max = fullDurability(cell.type);
  const order = repairOrder(cell.type, max, cell.durability, s.income.cash);
  cell.durability = Math.min(max, cell.durability + order.units);
  s.income = { ...s.income, cash: s.income.cash - order.spend };
  m.events.push({ type: 'repair', side, cell: cellIndex, units: order.units, spend: order.spend });
  return order;
}
