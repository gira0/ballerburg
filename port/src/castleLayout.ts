// The game's own castle layouts in the match (P8.5ef; notes/P8.5ef-real-castle-layouts.md).
//
// Input is castle_layouts.json, which tools_src/castle_layout.py --match writes next to castles.json (never
// committed). Per level it has the castles of one campaign record: start cell, type, plateau list and the
// human's slot. A list places buildings on the castle's 32 x 24 grid (0x100 units per cell), and
// castleGridToWorld puts that grid on the map (P8.5ee).
//
// The match has two sides, so the first computer castle of the record is the opponent. The weapons of a list
// (types from 0x22 on, standing on a building) are left out: the page fires from the palace.
import { BLOCK_HEIGHT, type Flight } from './aim.js';
import { CASTLE_CELL, anchorCell, castleGridToWorld, type CastleAnchors, type CastleStart } from './castles.js';
import { surfaceAt, type CollisionTables } from './collision.js';
import { fullDurability } from './damage.js';
import { PALACE_TYPE, assertCanFire, findEnemyCell, strike, type Cell, type HitReport, type Match } from './match.js';

export const GRID_W = 32;
export const GRID_H = 24;
/** Types from here on are weapons, not buildings. */
const FIRST_WEAPON = 0x22;
/** Distance between two tested points of a shot, below the smallest footprint (0x100). */
const SAMPLE = 0x40;

export interface LayoutCastle extends CastleStart {
  readonly player: number;
  readonly plateau: number;
}

export interface LayoutDoc {
  /** Footprint edge per building type, in grid cells (VA 0x536480). */
  readonly sizes: readonly number[];
  readonly levels: readonly {
    readonly level: number;
    /** Campaign record the castles come from, or null: no record uses the level, all castles get plateau 0. */
    readonly record: string | null;
    readonly human: number;
    readonly castles: readonly LayoutCastle[];
  }[];
  /** Plateau id to its words [type, x, y]. */
  readonly plateaus: Readonly<Record<string, readonly (readonly [number, number, number])[]>>;
}

/** One castle placed on the map. */
export interface Castle {
  readonly start: LayoutCastle;
  readonly sizes: readonly number[];
  /** The buildings, palace first. */
  readonly cells: readonly Cell[];
}

export interface MatchCastles {
  readonly record: string | null;
  /** View cells of the two palaces. */
  readonly anchors: CastleAnchors;
  readonly human: Castle;
  readonly cpu: Castle;
}

/** Checks the shape of castle_layouts.json and returns it typed. Throws on anything else. */
export function parseLayoutDoc(json: unknown): LayoutDoc {
  const doc = json as LayoutDoc;
  const ints = (a: unknown, n?: number): boolean =>
    Array.isArray(a) && (n === undefined || a.length === n) && a.every(Number.isInteger);
  if (!doc || !ints(doc.sizes) || !Array.isArray(doc.levels) || typeof doc.plateaus !== 'object' || !doc.plateaus) {
    throw new TypeError('castle_layouts.json: sizes, levels or plateaus missing');
  }
  for (const [id, words] of Object.entries(doc.plateaus)) {
    const ok = Array.isArray(words) && words.every((w) => ints(w, 3) && doc.sizes[w[0]] !== undefined)
      && words.filter((w) => w[0] === PALACE_TYPE).length === 1;
    if (!ok) throw new TypeError(`castle_layouts.json: bad plateau ${id}`);
  }
  for (const lv of doc.levels) {
    const ok = ints([lv.level, lv.human]) && Array.isArray(lv.castles) && lv.castles.length >= 2
      && lv.castles.some((c: LayoutCastle) => c.player === lv.human)
      && lv.castles.every((c: LayoutCastle) => ints([c.player, c.col, c.row, c.type]) && c.type >= 0 && c.type <= 3
        && doc.plateaus[c.plateau] !== undefined);
    if (!ok) throw new TypeError(`castle_layouts.json: bad level ${lv.level}`);
  }
  return doc;
}

/** A new building of `type` whose grid corner is (gx, gy). */
export function buildingAt(start: CastleStart, sizes: readonly number[], type: number, gx: number, gy: number): Cell {
  const n = sizes[type];
  if (n === undefined) throw new RangeError(`no footprint for type ${type}`);
  // The castle type turns the grid, so the lower world corner is not always the grid corner.
  const [x0, z0] = castleGridToWorld(start, gx, gy);
  const [x1, z1] = castleGridToWorld(start, gx + n, gy + n);
  return {
    type, x: Math.min(x0, x1), z: Math.min(z0, z1), size: n * CASTLE_CELL, durability: fullDurability(type), alive: true,
  };
}

function castleOf(doc: LayoutDoc, start: LayoutCastle): Castle {
  const cells = doc.plateaus[start.plateau]!
    .filter(([type]) => type < FIRST_WEAPON)
    .map(([type, gx, gy]) => buildingAt(start, doc.sizes, type, gx, gy))
    .sort((a, b) => Number(b.type === PALACE_TYPE) - Number(a.type === PALACE_TYPE));
  return { start, sizes: doc.sizes, cells };
}

function centre(cell: Cell): [number, number] {
  return [cell.x + cell.size! / 2, cell.z + cell.size! / 2];
}

/** The two castles of a match on `level`, or undefined when the level is absent. */
export function castlesForLevel(doc: LayoutDoc, level: number): MatchCastles | undefined {
  const lv = doc.levels.find((l) => l.level === level);
  if (!lv) return undefined;
  const human = castleOf(doc, lv.castles.find((c) => c.player === lv.human)!);
  const cpu = castleOf(doc, lv.castles.find((c) => c.player !== lv.human)!);
  const anchor = (c: Castle): [number, number] => anchorCell(centre(c.cells[0]!));
  return { record: lv.record, anchors: { human: anchor(human), cpu: anchor(cpu) }, human, cpu };
}

/**
 * The free place nearest to the palace for a new building, or undefined when none is left. Only the overlap with
 * standing buildings is tested; the game's own placement rules and the choice by the player are not ported.
 */
export function freePlace(castle: Castle, standing: readonly Cell[], type: number): Cell | undefined {
  const n = castle.sizes[type];
  if (n === undefined) return undefined;
  const [px, pz] = centre(castle.cells[0]!);
  const live = standing.filter((c) => c.alive);
  let best: Cell | undefined;
  let bestDistance = Infinity;
  for (let gy = 0; gy + n <= GRID_H; gy++) {
    for (let gx = 0; gx + n <= GRID_W; gx++) {
      const cell = buildingAt(castle.start, castle.sizes, type, gx, gy);
      const [x, z] = centre(cell);
      const distance = Math.hypot(x - px, z - pz);
      if (distance >= bestDistance) continue;
      const size = cell.size!;
      if (live.some((c) => cell.x < c.x + c.size! && c.x < cell.x + size && cell.z < c.z + c.size! && c.z < cell.z + size)) continue;
      best = cell;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Resolves a flight against the footprints of the enemy castles: the shot strikes the first building it passes
 * over at no more than BLOCK_HEIGHT above the ground. Placeholder: the game tests the building's own collision
 * faces (FUN_00402b40); BLOCK_HEIGHT is the measured height of a wall under a weapon, used here for every type.
 */
export function resolveFlight(m: Match, side: number, f: Flight, terrain: CollisionTables, hitType: number): HitReport | null {
  assertCanFire(m, side);
  for (let i = 1; i < f.track.length; i++) {
    const [x0, y0, z0] = f.track[i - 1]!;
    const [x1, y1, z1] = f.track[i]!;
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / SAMPLE));
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, z = z0 + (z1 - z0) * t;
      const hit = findEnemyCell(m, side, x, z);
      // y grows downwards
      if (hit !== null && surfaceAt(terrain, Math.floor(x), Math.floor(z)) - y <= BLOCK_HEIGHT) return strike(m, side, hit, hitType);
    }
  }
  m.events.push({ type: 'shot-miss', side });
  return null;
}
