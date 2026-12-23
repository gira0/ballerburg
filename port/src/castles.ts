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
import { VIEW_CENTRE } from './match.js';

export interface CastleEntry {
  readonly player: number;
  readonly type: number;
  readonly centre: readonly [number, number];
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
