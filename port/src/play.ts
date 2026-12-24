// Playable match on the browser page (P8.5e). Glue between the ported rules and the page:
//   match.ts          one state machine: turns, round end, castle cells, shot resolution
//   economy.ts        building costs (buy menu)
//   aim.ts            the page's shot (flight model over the level's own terrain, P8.5b, P8.5c)
//   computerOpponent.ts the CPU castle (P8.3m)
// Placeholder and UNVERIFIED parts, all marked where they are used:
//   - castle layout: with castle_layouts.json the castles are the game's own (castleLayout.ts, P8.5ef). Without it
//     each castle is a fixed slot pattern around its anchor from the start table (castles.ts, P8.5ea);
//   - starting cash, income base and CPU level are placeholders chosen here, not read from the game;
//   - a turn ends when its side fires or passes; the turn clock is not run in real time (the ticks run at once);
//   - weapons are the four CPU weapon types with the cost id mapping of damage.ts (hit type = type - 0x22).
// No game bytes in this file: tables and terrain come from the caller.

import { clampAim, flight, headingToward, matchGravity, START_CELL, type Aim, type Flight } from './aim.js';
import { CELL, type CollisionTables } from './collision.js';
import { orderConstruction } from './construction.js';
import { fullDurability } from './damage.js';
import { ComputerOpponent, Lcg, solvePower, WEAPON_SHARE } from './computerOpponent.js';
import { BUILDING_COSTS, buildingCost } from './economy.js';
import {
  PALACE_TYPE, VIEW_CENTRE, newMatch, resolvePath, runToNextTurn, type Cell, type HitReport, type Match,
  type MatchEvent, type SideSetup,
} from './match.js';
import { turnsEnabled } from './turns.js';
import { freePlace, resolveFlight, type MatchCastles } from './castleLayout.js';
import type { CastleAnchors } from './castles.js';
import type { ShotTables } from './shotPhysics.js';

/** Chapter and level that turn the turn gate on (turns.ts turnsEnabled: chapter 5, level above 8). */
export const PLAY_CHAPTER = 5;
export const PLAY_LEVEL = 9;
export const HUMAN = 0;
export const CPU = 1;
/** Placeholder: starting gold of each side (the game's start value is not decoded here). */
export const START_CASH = 1500;
/** Placeholder: income base paid at each turn advance. */
export const TURN_BASE = 200;
/** Placeholder: the CPU's level (1..10). */
export const CPU_LEVEL = 5;
/** Placeholder: the CPU castle anchor, mirrored on the start cell of the human. */
export const CPU_ANCHOR: readonly [number, number] = [88, 80];
export const HUMAN_ANCHOR: readonly [number, number] = START_CELL;

/** Weapons the human can fire: the CPU's four shot types (WEAPON_SHARE). Names are placeholders. */
export const WEAPONS: readonly { type: number; name: string }[] = WEAPON_SHARE.map(([type], i) => ({
  type,
  name: `Weapon ${'ABCD'[i] ?? i}`,
}));

/** Offsets of castle cells from the anchor, in view cells. Index 0 is the palace. Placeholder pattern. */
export const SLOT_OFFSETS: readonly (readonly [number, number])[] = [
  [0, 0], [-2, 0], [2, 0], [-1, -1], [1, -1], [-3, 0], [3, 0], [-2, -1], [2, -1], [-1, 1], [1, 1],
  [-3, -1], [3, -1], [-2, 1], [2, 1], [-4, 0], [4, 0],
];

/** Cells every castle starts with besides the palace (placeholder): two wall pieces. */
const START_TYPES: readonly { slot: number; type: number }[] = [{ slot: 1, type: 0 }, { slot: 2, type: 0 }];

export interface Game {
  readonly terrain: CollisionTables;
  /** The castle anchors of the two sides: from the game's start table when known, else the placeholders. */
  readonly anchors: CastleAnchors;
  /** The game's own castles (P8.5ef), or undefined with the placeholder pattern. */
  readonly castles?: MatchCastles;
  readonly shots: ShotTables;
  /** Gravity of this match, 33..40 (aim.ts matchGravity). */
  readonly gravity: number;
  readonly match: Match;
  readonly cpu: ComputerOpponent;
  /** How many events of the match were already reported (see freshEvents). */
  seen: number;
  /** Shots fired by the human and by the CPU. */
  fired: [number, number];
  /** Called after every shot of either side (the page's sounds, soundPlayer.ts). */
  onShot?: (shot: FiredShot) => void;
}

/** Cell origin in world units of a view cell (the cell covers [origin, origin + CELL)). */
export function cellOrigin(col: number, row: number): [number, number] {
  return [(col - VIEW_CENTRE) * CELL, (row - VIEW_CENTRE) * CELL];
}

/** View cell that holds the centre of a castle cell. */
export function viewCellOf(cell: Pick<Cell, 'x' | 'z' | 'size'>): [number, number] {
  const half = (cell.size ?? CELL) / 2;
  return [Math.floor((cell.x + half) / CELL) + VIEW_CENTRE, Math.floor((cell.z + half) / CELL) + VIEW_CENTRE];
}

/** Castle cells at the start: the palace on the anchor and the starting pieces. */
export function startCastle(anchor: readonly [number, number]): Cell[] {
  const cell = (slot: number, type: number): Cell => {
    const [dc, dr] = SLOT_OFFSETS[slot]!;
    const [x, z] = cellOrigin(anchor[0] + dc, anchor[1] + dr);
    return { type, x, z, durability: fullDurability(type), alive: true };
  };
  return [cell(0, PALACE_TYPE), ...START_TYPES.map((s) => cell(s.slot, s.type))];
}

function setupFor(cells: readonly Cell[], kind: number): SideSetup {
  return { kind, turnBase: TURN_BASE, cash: START_CASH, cells: [...cells] };
}

/**
 * A new match on the given terrain. The human moves first; the CPU shoots from its anchor. `castles` are the game's
 * own layouts; with bare anchors each side gets the placeholder pattern.
 */
export function newGame(
  terrain: CollisionTables, shots: ShotTables, seed = 1,
  castles: CastleAnchors | MatchCastles = { human: HUMAN_ANCHOR, cpu: CPU_ANCHOR },
): Game {
  const real = 'anchors' in castles ? castles : undefined;
  const anchors = 'anchors' in castles ? castles.anchors : castles;
  const match = newMatch({
    chapter: PLAY_CHAPTER,
    level: PLAY_LEVEL,
    tables: terrain,
    sides: [
      setupFor(real?.human.cells ?? startCastle(anchors.human), 0),
      setupFor(real?.cpu.cells ?? startCastle(anchors.cpu), 1),
    ],
  });
  const rng = new Lcg(seed);
  const gravity = matchGravity(rng.next());
  return {
    terrain,
    anchors,
    ...(real && { castles: real }),
    shots,
    gravity,
    match,
    cpu: new ComputerOpponent(CPU_LEVEL, rng, shots, anchors.cpu, gravity),
    seen: 0,
    fired: [0, 0],
  };
}

export const turnsOn = (g: Game): boolean => turnsEnabled(g.match.chapter, g.match.level);

export function isOver(g: Game): boolean {
  return g.match.result.over;
}

/** Buildable types: every building with a cost, except the palace (one per castle). */
export function buildChoices(): { type: number; cost: number; model: string }[] {
  return BUILDING_COSTS.filter((b) => b.cost > 0 && b.type !== PALACE_TYPE).map((b) => ({
    type: b.type, cost: b.cost, model: b.model,
  }));
}

/** A new cell on the first free slot of the placeholder pattern, or undefined when it is full. */
function freeSlot(cells: readonly Cell[], anchor: readonly [number, number], type: number): Cell | undefined {
  for (const [dc, dr] of SLOT_OFFSETS) {
    const [x, z] = cellOrigin(anchor[0] + dc, anchor[1] + dr);
    if (!cells.some((c) => c.alive && c.x === x && c.z === z)) return { type, x, z, durability: fullDurability(type), alive: true };
  }
  return undefined;
}

export interface BuyResult { ok: boolean; reason?: string }

/** The human buys a building for the castle (economy.ts cost, place chosen by freePlace or freeSlot). It is built up while the clock runs; the turn does not end. */
export function buy(g: Game, type: number): BuyResult {
  if (isOver(g)) return { ok: false, reason: 'The round is over.' };
  if (g.match.turn.current !== HUMAN) return { ok: false, reason: 'Not your turn.' };
  const cost = buildingCost(type);
  if (cost === undefined) return { ok: false, reason: `Type ${type} is not a building.` };
  const side = g.match.sides[HUMAN]!;
  if (side.income.cash < cost) return { ok: false, reason: `Need ${cost} gold, have ${side.income.cash}.` };
  const cell = g.castles ? freePlace(g.castles.human, side.cells, type) : freeSlot(side.cells, g.anchors.human, type);
  if (cell === undefined) return { ok: false, reason: 'No free place in the castle.' };
  side.cells.push({ ...cell, ...orderConstruction(type, g.match.tick) });
  side.income = { ...side.income, cash: side.income.cash - cost };
  return { ok: true };
}

/** Human cell targets are the palace, else the first live cell (the CPU's aim point). */
function humanTarget(g: Game): [number, number] | undefined {
  const cells = g.match.sides[HUMAN]!.cells;
  const palace = cells.find((c) => c.alive && c.type === PALACE_TYPE);
  const pick = palace ?? cells.find((c) => c.alive);
  return pick === undefined ? undefined : viewCellOf(pick);
}

/** Aim that the page's solver would use to hit `target` from the human's anchor with this weapon (for scripted play). */
export function aimAt(g: Game, target: readonly [number, number], weapon: number): Aim {
  const heading = headingToward(g.anchors.human, target) ?? 0;
  const elevation = g.shots.elevation(weapon);
  const power = solvePower(g.shots, g.terrain, heading, elevation, target, g.anchors.human, weapon, g.gravity);
  return clampAim({ heading, elevation, power });
}

export interface ShotOutcome {
  flight: Flight;
  report: HitReport | null;
}

export interface FiredShot extends ShotOutcome {
  weapon: number;
  /** The castle cell the shot struck: the flight's cell nearest to it, and its type. Undefined when the shot hit no castle. */
  struck?: { cell: [number, number]; type: number };
}

/** What a flight strikes: by footprint and height in the game's own castles, by view cell in the placeholder pattern. */
function resolve(g: Game, side: number, f: Flight, weapon: number): HitReport | null {
  const hitType = weapon - 0x22;
  return g.castles ? resolveFlight(g.match, side, f, g.terrain, hitType) : resolvePath(g.match, side, f.cells, hitType);
}

/** The cell of the flight nearest to `to`: a shot can clip a building whose centre lies in a cell it never entered. */
function nearestCell(f: Flight, to: readonly [number, number]): [number, number] {
  const distance = (c: readonly [number, number]): number => Math.hypot(c[0] - to[0], c[1] - to[1]);
  return f.cells.reduce((best, c) => (distance(c) < distance(best) ? c : best));
}

function reportShot(g: Game, weapon: number, outcome: ShotOutcome): void {
  const { report } = outcome;
  const cell = report ? g.match.sides[report.target]!.cells[report.cell]! : undefined;
  g.onShot?.({ ...outcome, weapon, ...(cell && { struck: { cell: nearestCell(outcome.flight, viewCellOf(cell)), type: cell.type } }) });
}

/** The human fires one shot with the page's aim. The turn then passes to the CPU and back. */
export function humanShot(g: Game, weapon: number, aim: Aim): ShotOutcome {
  if (isOver(g)) throw new Error('The round is over.');
  if (g.match.turn.current !== HUMAN) throw new Error('Not your turn.');
  const f = flight(g.shots, g.terrain, clampAim(aim), g.gravity, g.anchors.human, weapon);
  const report = resolve(g, HUMAN, f, weapon);
  g.fired[HUMAN] += 1;
  reportShot(g, weapon, { flight: f, report });
  advance(g);
  return { flight: f, report };
}

/** The human ends the turn without firing. */
export function pass(g: Game): void {
  if (isOver(g)) throw new Error('The round is over.');
  if (g.match.turn.current !== HUMAN) throw new Error('Not your turn.');
  advance(g);
}

/** One CPU salvo at the human's palace (or the first live cell), resolved against the castles. */
export function cpuShot(g: Game): ShotOutcome | null {
  const target = humanTarget(g);
  if (target === undefined) return null;
  const salvo = g.cpu.fire(g.terrain, target);
  const report = resolve(g, CPU, salvo.flight, salvo.weapon);
  g.fired[CPU] += 1;
  const outcome = { flight: salvo.flight, report };
  reportShot(g, salvo.weapon, outcome);
  return outcome;
}

/**
 * Runs the clock to the next turn, then lets the CPU play its turns until it is the human's move again or the
 * round ends. Without turns (other chapters) the match simply runs to the next turn counter change.
 */
export function advance(g: Game): void {
  runToNextTurn(g.match);
  while (!isOver(g) && g.match.turn.current === CPU) {
    cpuShot(g);
    if (isOver(g)) break;
    runToNextTurn(g.match);
  }
}

export interface Status {
  turn: number;
  current: number;
  over: boolean;
  /** Text of the round result, empty while the round goes on. */
  result: string;
  cash: number;
  palaceHp: [number, number];
  cellsAlive: [number, number];
  fired: [number, number];
}

export function status(g: Game): Status {
  const side = (s: number) => g.match.sides[s]!;
  const palaceHp = ([HUMAN, CPU] as const).map((s) => {
    const p = side(s).cells.find((c) => c.alive && c.type === PALACE_TYPE);
    return p ? p.durability : 0;
  }) as [number, number];
  const cellsAlive = ([HUMAN, CPU] as const).map((s) => side(s).cells.filter((c) => c.alive).length) as [number, number];
  const losers = g.match.result.losers;
  let result = '';
  if (g.match.result.over) {
    if (losers.includes(HUMAN) && losers.includes(CPU)) result = 'Both palaces fell: a draw.';
    else if (losers.includes(CPU)) result = 'Your palace is standing: you win.';
    else result = 'Your palace fell: the CPU wins.';
  }
  return {
    turn: g.match.turn.turn,
    current: g.match.turn.current,
    over: g.match.result.over,
    result,
    cash: side(HUMAN).income.cash,
    palaceHp,
    cellsAlive,
    fired: [...g.fired] as [number, number],
  };
}

/** Text of one match event for the log; null for events the log leaves out. */
export function describeEvent(e: MatchEvent): string | null {
  const who = (s: number) => (s === HUMAN ? 'You' : 'CPU');
  switch (e.type) {
    case 'turn':
      return `Turn ${e.turn}: ${who(e.current)} to move.`;
    case 'shot-miss':
      return `${who(e.side)} shot missed.`;
    case 'hit':
      return `${who(e.side)} hit ${who(e.target)}'s castle for ${e.damage}${e.removed ? ', cell destroyed' : ''}.`;
    case 'end':
      return 'Round over.';
    default:
      return null;
  }
}

/** Log lines for the events added since the last call. */
export function freshEvents(g: Game): string[] {
  const out: string[] = [];
  for (const e of g.match.events.slice(g.seen)) {
    const line = describeEvent(e);
    if (line !== null) out.push(line);
  }
  g.seen = g.match.events.length;
  return out;
}
