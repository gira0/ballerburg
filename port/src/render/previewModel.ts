// The turning model in the game's build window (P8.4fq; notes/P8.4fq-build-window.md): which models it is made of, where the
// original puts them before the viewer (0x44c700 to 0x44ce5f) and how they turn (0x4580b0). Only numbers and file names.
import { castleScene, multiply, place, turnX, turnY, type PlacedModel, type Placement } from './castleModels.js';
import type { RenderTables } from './exeTables.js';
import { STILL } from './motion.js';

/** What the window shows. */
export type PreviewPiece =
  /** A building or weapon by its type. */
  | { readonly kind: 'piece'; readonly type: number }
  /** A spell on the open book; 0 is the book alone. */
  | { readonly kind: 'spell'; readonly id: number }
  | { readonly kind: 'research'; readonly id: number }
  /** The chest of a gold transfer. */
  | { readonly kind: 'chest' };

/** Screen of the original at the size that the port follows. */
const SCREEN = { width: 1024, height: 768 } as const;
/** Zoom factor 640 at 640 x 480 (0x51a824): so many pixels per unit at distance 1. */
const ZOOM = SCREEN.width;
const NEAR = 1, FAR = 1000;

/** Place before the viewer: x right, y down, z away. */
type Spot = readonly [number, number, number];
/** Every model leans towards the viewer, the book more. */
const LEAN = 0.3, BOOK_LEAN = 0.6;
/** Radians per second. */
const TURN = 1, SAILS = -1.86;

const O = 'objects\\objects\\';
const WINDMILL = 25, LAST_WALL = 15, SUPERWEAPON = 0x11, CHEST = 0x35;

/** Entry 2 (1024 wide) of the tables 0x51d8c0 (buildings), 0x51e580 (weapons) and 0x51f690 (chest), by type. */
const SPOTS: readonly { readonly types: readonly number[]; readonly at: Spot }[] = [
  { types: [18, 19, 20, 21, 26], at: [-7.8, -1, 60] },
  { types: [22, 24], at: [-8.8, -1, 70] },
  { types: [WINDMILL, 27], at: [-16.8, 3, 130] },
  { types: [28], at: [-9.9, 1.5, 80] },
  { types: [0x22, 0x23, 0x31], at: [-4.3, -0.5, 33] },
  { types: [0x24], at: [-6, -1, 45] },
  { types: [0x25], at: [-8, -1, 60] },
  { types: [0x26], at: [-8, 0, 60] },
  { types: [0x2b, 0x2c], at: [-2.9, -0.3, 23] },
  { types: [0x2d], at: [-8, -2, 60] },
  { types: [0x2e, 0x2f], at: [-2.7, -0.3, 21] },
  { types: [0x30], at: [-2.6, 0, 20] },
  { types: [0x32], at: [-5, 0, 39] },
  { types: [0x33], at: [-2.3, 0.4, 18] },
  { types: [0x34, SUPERWEAPON], at: [-10.3, -1.5, 80] },
  { types: [CHEST], at: [-11.3, 4, 90] },
];
const WALL_SPOT: Spot = [-17, 5.6, 135];

export function pieceSpot(type: number): Spot | undefined {
  if (type !== SUPERWEAPON && type <= LAST_WALL) return WALL_SPOT;
  return SPOTS.find((s) => s.types.includes(type))?.at;
}

/** Researches that show the piece they lead to; the others have a model of their own. */
export const LEADS_TO: ReadonlyMap<number, number> = new Map([
  [0x5a, 0x34], [0x5d, 0x2f], [0x5e, SUPERWEAPON], [0x62, 0x2c], [0x63, 0x30], [0x64, 0x24], [0x65, 0x2d], [0x66, 0x25],
  [0x67, 0x26], [0x68, 0x31], [0x69, 0x32],
]);
const SMALL: Spot = [-4.8, 0.9, 37], WORKSHOP: Spot = [-8, -0.4, 60];
const OWN_MODELS: ReadonlyMap<number, { readonly name: string; readonly at: Spot }> = new Map([
  [0x5b, { name: 'mauerausbau', at: SMALL }], [0x5c, { name: 'zielgenauigkeit', at: SMALL }],
  [0x5f, { name: 'splitterschutz', at: SMALL }], [0x60, { name: 'feuerschutz', at: SMALL }],
  ...[0x6a, 0x6b, 0x6c, 0x6d].map((id): [number, { name: string; at: Spot }] => [id, { name: 'waffenausbau', at: WORKSHOP }]),
]);

const BOOK_ALONE: Spot = [-5.7, -1.2, 45], BOOK: Spot = [-5.7, 0.8, 45];
const SYMBOLS = ['genereller_zauber', 'gezielter_zauber', 'koeniglicher_zauber'] as const;
/** The symbol over the book for spells 0x6e to 0x7d (table 0x51ec68). */
const SYMBOL_OF = [0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2];
/** The rings of light over the book and how fast each turns. */
const RINGS = [{ name: 'effekt0', turn: -1.2 }, { name: 'effekt1', turn: -1.1 }, { name: 'effekt2', turn: -1 }] as const;

const solid = (name: string, at: Placement): PlacedModel => ({ model: `${O}${name}.7do`, at, layer: 'solid' });
/** A turntable that leans towards the viewer: the lean goes on top of the turn (rotation order 3 of the renderer, 0x502fd18). */
const stand = ([x, y, z]: Spot, lean: number, turn: number): Placement => multiply(multiply(place(x, y, z), turnX(lean)), turnY(turn));

/** The way back of a placement that only turns and moves. */
function undo(m: Placement): Placement {
  const [a, b, c, x, d, e, f, y, g, h, i, z] = m as readonly [number, number, number, number, number, number, number, number, number, number, number, number];
  return [a, d, g, -(a * x + d * y + g * z), b, e, h, -(b * x + e * y + h * z), c, f, i, -(c * x + f * y + i * z)];
}

/** A whole building or weapon with its parts, as it stands in a castle, but around its own middle. */
function pieceModels(type: number, seconds: number, tables: RenderTables): PlacedModel[] {
  const item = { type, x: 0, y: 0, turn: 0 };
  const castle = { player: 0, start: { col: 0, row: 0, type: 0 }, items: [item] };
  const models = castleScene(castle, 0, tables, { motion: { ...STILL, sails: SAILS * seconds } }).models.filter((m) => m.layer === 'solid');
  const back = models[0] && undo(models[0].at);
  return back ? models.map((m) => ({ ...m, at: multiply(back, m.at) })) : [];
}

/** The models of a preview, `seconds` after it came up, before a viewer at the origin who looks along z. */
export function previewModels(piece: PreviewPiece, seconds: number, tables: RenderTables): PlacedModel[] {
  switch (piece.kind) {
    case 'chest': return previewModels({ kind: 'piece', type: CHEST }, seconds, tables);
    case 'piece': {
      const spot = pieceSpot(piece.type);
      if (!spot) return [];
      const at = stand(spot, LEAN, TURN * seconds);
      return pieceModels(piece.type, seconds, tables).map((m) => ({ ...m, at: multiply(at, m.at) }));
    }
    case 'research': {
      const type = LEADS_TO.get(piece.id), own = OWN_MODELS.get(piece.id);
      if (type !== undefined) return previewModels({ kind: 'piece', type }, seconds, tables);
      return own ? [solid(own.name, stand(own.at, LEAN, TURN * seconds))] : [];
    }
    case 'spell': {
      const symbol = SYMBOL_OF[piece.id - 0x6e];
      if (symbol === undefined) return [solid('buch', stand(BOOK_ALONE, BOOK_LEAN, 0))];
      const at = stand(BOOK, BOOK_LEAN, 0);
      return [solid('buch', at), solid(SYMBOLS[symbol]!, at), ...RINGS.map(({ name, turn }) => solid(name, multiply(at, turnY(turn * seconds))))];
    }
  }
}

/** Model files that only the previews use. */
export const PREVIEW_MODELS: readonly string[] = ['buch', ...SYMBOLS, ...RINGS.map((r) => r.name), ...new Set([...OWN_MODELS.values()].map((m) => m.name))]
  .map((name) => `${O}${name}.7do`);

/** Column-major clip matrix for the part x, y, w, h of the original's 1024 x 768 screen. */
export function previewMatrix([x, y, w, h]: readonly [number, number, number, number]): Float32Array {
  const a = (FAR + NEAR) / (FAR - NEAR), b = (-2 * FAR * NEAR) / (FAR - NEAR);
  return new Float32Array([
    (2 * ZOOM) / w, 0, 0, 0,
    0, (-2 * ZOOM) / h, 0, 0,
    (2 * (SCREEN.width / 2 - x)) / w - 1, 1 - (2 * (SCREEN.height / 2 - y)) / h, a, 1,
    0, 0, b, 0,
  ]);
}
