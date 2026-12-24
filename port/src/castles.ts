// Castle anchors of a level from the game's own start table (P8.5ea).
//
// Input is the JSON that tools_src/castle_anchors.py writes (castles.json, in extracted_out/port/cpr, never
// committed). Per level there are four castles; each has the centre of its footprint in world units (0x400 per
// cell, the same frame as the terrain lookup in collision.ts: x, z). The match uses player 0 as the human's
// castle and player 1 as the CPU's; players 2 and 3 are not used by this two-side match.
//
// Verified frame (notes/P8.5ea-castle-anchors.md): on the castle rectangles the terrain height is flat under
// (x, z) = (rect x, rect y) for 102 of 112 castles, against 22 under (x, -y).
import { CELL } from './collision.js';

/** Column or row of a view cell whose origin is the level's centre (view cell 64 = world 0). */
export const VIEW_CENTRE = 64;

export interface CastleEntry {
  readonly player: number;
  readonly type: number;
  readonly centre: readonly [number, number];
  /** Start cell of the castle's grid (castleGridToWorld). */
  readonly col?: number;
  readonly row?: number;
}

export interface CastleDoc {
  readonly levels: readonly { readonly level: number; readonly castles: readonly CastleEntry[] }[];
}

/** The anchors (view cells) of the two sides of a match on one level. */
export interface CastleAnchors {
  readonly human: readonly [number, number];
  readonly cpu: readonly [number, number];
}

/** Checks the shape of castles.json and returns it typed. Throws on anything else. */
export function parseCastleDoc(json: unknown): CastleDoc {
  const doc = json as CastleDoc;
  if (!doc || !Array.isArray(doc.levels)) throw new TypeError('castles.json: no levels array');
  for (const lv of doc.levels) {
    if (typeof lv.level !== 'number' || !Array.isArray(lv.castles)) throw new TypeError('castles.json: bad level entry');
    for (const c of lv.castles) {
      const ok = typeof c.player === 'number' && typeof c.type === 'number'
        && Array.isArray(c.centre) && c.centre.length === 2 && c.centre.every(Number.isInteger);
      if (!ok) throw new TypeError(`castles.json: bad castle in level ${lv.level}`);
    }
  }
  return doc;
}

/** View cell of a castle centre: the cell that contains it (same convention as viewCellOf in play.ts). */
export function anchorCell(centre: readonly [number, number]): [number, number] {
  return [Math.floor(centre[0] / CELL) + VIEW_CENTRE, Math.floor(centre[1] / CELL) + VIEW_CENTRE];
}

/** The number in a level id such as "Level09" (the file number, as in castles.json). */
export function levelNumber(id: string): number | undefined {
  const m = /(\d+)$/.exec(id);
  return m ? Number(m[1]) : undefined;
}

/** Anchors of the human (player 0) and the CPU (player 1) on the given level, or undefined when the level is absent. */
export function anchorsForLevel(doc: CastleDoc, level: number): CastleAnchors | undefined {
  const lv = doc.levels.find((l) => l.level === level);
  if (!lv) return undefined;
  const of = (player: number): readonly [number, number] => {
    const c = lv.castles.find((k) => k.player === player);
    if (!c) throw new RangeError(`level ${level}: no castle for player ${player}`);
    return anchorCell(c.centre);
  };
  return { human: of(0), cpu: of(1) };
}

/** World units per cell of a castle's own 32 x 24 grid (a quarter of a terrain cell). */
export const CASTLE_CELL = 0x100;

/** Start cell and type of a castle, as in the start table (castles.json has them per castle). */
export interface CastleStart {
  readonly col: number;
  readonly row: number;
  readonly type: number;
}

/**
 * World (x, z) of the point (gx, gy) of a castle's grid, in grid cells (P8.5ee). The grid's corner is the start
 * cell and the castle type turns it, as FUN_00449a90 and FUN_0041efb0 do. The centre of a building whose
 * footprint is n cells wide is the point (x + n / 2, y + n / 2).
 */
export function castleGridToWorld(castle: CastleStart, gx: number, gy: number): [number, number] {
  const x = castle.col * CELL, z = 0 - castle.row * CELL;
  const u = gx * CASTLE_CELL, v = gy * CASTLE_CELL;
  switch (castle.type) {
    case 0: return [x + u, z - v];
    case 1: return [x - v, z - u];
    case 2: return [x - u, z + v];
    case 3: return [x + v, z + u];
    default: throw new RangeError(`castle type ${castle.type}`);
  }
}
