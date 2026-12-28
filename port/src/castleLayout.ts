// The game's own castle layouts in the match (P8.5ef; notes/P8.5ef-real-castle-layouts.md).
//
// Input is castle_layouts.json, which tools_src/castle_layout.py --match writes next to castles.json (never
// committed). Per level it has the castles of one campaign record: start cell, type, plateau list and the
// human's slot. A list places buildings and weapons on the castle's 32 x 24 grid (0x100 units per cell), and
// castleGridToWorld puts that grid on the map (P8.5ee).
//
// The match has two sides, so the first computer castle of the record is the opponent.
import { anchorCell, castleGridToWorld, type CastleAnchors, type CastleStart } from './castles.js';
import { PALACE_TYPE } from './match.js';
import { GRID_COLS, GRID_ROWS, footprint } from './removal.js';
import { fits } from './sim/orders.js';
import { cellCentre, squareAt, type SimCastle } from './sim/state.js';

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

/** One castle of a match: where it stands and what is in it. */
export interface CastlePlan {
  readonly start: CastleStart;
  /** Buildings and weapons as [type, x, y, quarter turns] on the castle's grid. */
  readonly pieces: readonly (readonly [type: number, x: number, y: number, turn?: number])[];
}

export interface MatchCastles {
  readonly record: string | null;
  /** View cells of the two palaces. */
  readonly anchors: CastleAnchors;
  readonly human: CastlePlan;
  readonly cpu: CastlePlan;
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
    const ok = Array.isArray(words) && words.every((w) => ints(w) && (w.length === 3 || w.length === 4) && doc.sizes[w[0]] !== undefined)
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

/** View cell of a plan's palace. */
export function palaceCell({ start, pieces }: CastlePlan): [number, number] {
  const [type, b, c] = pieces.find(([t]) => t === PALACE_TYPE)!;
  const half = footprint(type) / 2;
  return anchorCell(castleGridToWorld(start, b + half, c + half));
}

/** The two castles of a match on `level`, or undefined when the level is absent. */
export function castlesForLevel(doc: LayoutDoc, level: number): MatchCastles | undefined {
  const lv = doc.levels.find((l) => l.level === level);
  if (!lv) return undefined;
  const plan = (start: LayoutCastle): CastlePlan => ({ start, pieces: doc.plateaus[start.plateau]! });
  const human = plan(lv.castles.find((c) => c.player === lv.human)!);
  const cpu = plan(lv.castles.find((c) => c.player !== lv.human)!);
  return { record: lv.record, anchors: { human: palaceCell(human), cpu: palaceCell(cpu) }, human, cpu };
}

/**
 * The place nearest to the palace where a new building or weapon fits (grid corner), or undefined when none is left.
 * In the game the player chooses the place.
 */
export function freePlace(castle: SimCastle, type: number): [number, number] | undefined {
  const palace = castle.cells.find((c) => c?.type === PALACE_TYPE);
  if (palace === undefined) return undefined;
  const [px, pz] = cellCentre(palace);
  let best: [number, number] | undefined;
  let bestDistance = Infinity;
  for (let b = 0; b < GRID_ROWS; b++) {
    for (let c = 0; c < GRID_COLS; c++) {
      if (!fits(castle, type, b, c)) continue;
      const { x, z, size } = squareAt(castle.start, footprint(type), b, c);
      const distance = Math.hypot(x + size / 2 - px, z + size / 2 - pz);
      if (distance >= bestDistance) continue;
      best = [b, c];
      bestDistance = distance;
    }
  }
  return best;
}
