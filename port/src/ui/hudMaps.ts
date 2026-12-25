// The two castle maps of the battle screen as the original paints them (P8.4fi; 0x4517a0, 0x453f90, 0x4275e0 and
// 0x427e80, notes/P8.4fi-battle-screen-look.md): which square goes where in which colour, which castle the second map
// shows, and which buildings it leaves out. Checked against the painters in an emulator (tools_src/battle_hud_vectors.py).
import { castleGridToWorld, type CastleStart } from '../castles.js';
import { fullDurability } from '../damage.js';
import { direction } from '../direction.js';
import { GRID_COLS, GRID_EMPTY, GRID_ROWS, footprint } from '../removal.js';
import { castleBox } from '../sim/cpuState.js';
import { BLAST_DAMAGE } from '../sim/impacts.js';
import type { SimCastle } from '../sim/state.js';
import { MAPS } from './hudLayout.js';

/** Colours 0xRRGGBB for a condition of 0 to 255. */
export interface ColourTables { readonly building: readonly number[]; readonly weapon: readonly number[] }

/** Images\Special\Gradients.raw: 256 colours for buildings, then 256 for weapons, three bytes each (0x431d40). */
export function colourTables(raw: Uint8Array): ColourTables {
  if (raw.length < 1536) throw new RangeError(`colour tables: ${raw.length} bytes, expected 1536`);
  const table = (from: number): number[] =>
    Array.from({ length: 256 }, (_, i) => (raw[from + 3 * i]! << 16) | (raw[from + 3 * i + 1]! << 8) | raw[from + 3 * i + 2]!);
  return { building: table(0), weapon: table(768) };
}

export const cssColour = (rgb: number): string => `#${rgb.toString(16).padStart(6, '0')}`;

/** Condition of a building as the index of its colour. */
export const condition = (durability: number, full: number): number =>
  full > 0 ? Math.min(255, Math.trunc((durability * 255) / full)) : 255;
/** The same for the weapon on it: at half its strength the weapon is lost, so its scale starts there. Never below 1. */
export const weaponCondition = (building: number): number => Math.max(1, 2 * building - 255);

/** A square of a map, in pixels from the map's corner. */
export interface Square { readonly x: number; readonly y: number; readonly side: number; readonly colour: number }

type MapCastle = Pick<SimCastle, 'cells' | 'weapons' | 'cellGrid' | 'start'>;

const TYPE_CRATER = 0x10, CRATER_COLOUR = 0xf00000;
/** These stand on no square of the map: the ghost and the ram. */
const OFF_MAP: readonly number[] = [0x34, 0x35];

/** Point of the map for a point of a castle's grid. `turn` is 0 for the own castle, else mapTurn. */
export function gridToMap(turn: number, b: number, c: number): [number, number] {
  const s = MAPS.cell;
  switch (turn) {
    case 0: return [1 + b * s, 1 + (MAPS.down + c) * s];
    case 1: return [1 + (MAPS.down + GRID_COLS - c) * s, 1 + b * s];
    case 2: return [1 + (GRID_ROWS - b) * s, 1 + (MAPS.down + GRID_COLS - c) * s];
    default: return [1 + (MAPS.down + c) * s, 1 + (GRID_ROWS - b) * s];
  }
}

/** Point of a castle's grid under a point of the map, which may lie outside the castle. */
export function mapToGrid(turn: number, x: number, y: number): [number, number] {
  const u = (x - 1) / MAPS.cell, v = (y - 1) / MAPS.cell;
  switch (turn) {
    case 0: return [u, v - MAPS.down];
    case 1: return [v, MAPS.down + GRID_COLS - u];
    case 2: return [GRID_ROWS - u, MAPS.down + GRID_COLS - v];
    default: return [GRID_ROWS - v, u - MAPS.down];
  }
}

/** The lines of the grid: x or y of each, and where they start and end. */
export function gridLines(turn: number): { across: number[]; down: number[]; box: [number, number, number, number] } {
  const [w, h] = turn % 2 === 0 ? [GRID_ROWS, GRID_COLS] : [GRID_COLS, GRID_ROWS];
  const s = MAPS.cell, x = turn % 2 === 0 ? 0 : MAPS.down * s, y = turn % 2 === 0 ? MAPS.down * s : 0;
  return {
    down: Array.from({ length: w + 1 }, (_, i) => x + i * s), across: Array.from({ length: h + 1 }, (_, i) => y + i * s),
    box: [x, y, w * s + 1, h * s + 1],
  };
}

function square(turn: number, b: number, c: number, size: number, colour: number): Square {
  const [x0, y0] = gridToMap(turn, b, c), [x1, y1] = gridToMap(turn, b + size, c + size);
  return { x: Math.min(x0, x1), y: Math.min(y0, y1), side: size * MAPS.cell - 1, colour };
}

interface MapLook {
  readonly turn: number;
  readonly tables: ColourTables;
  readonly shows: (cell: number) => boolean;
  readonly weaponColour: (condition: number) => number;
  /** Lowest entry of the table for a building. */
  readonly least: number;
  /** Which of the two types gives the size of a weapon's square. */
  readonly sizeOf: 'weapon' | 'cell';
}

function squares(castle: MapCastle, { turn, tables, shows, weaponColour, sizeOf, least }: MapLook): Square[] {
  const out: Square[] = [];
  for (const [i, cell] of castle.cells.entries()) {
    if (!cell || !shows(i)) continue;
    const colour = cell.type === TYPE_CRATER ? CRATER_COLOUR
      : tables.building[Math.max(least, condition(cell.durability, fullDurability(cell.type)))]!;
    out.push(square(turn, cell.b, cell.c, footprint(cell.type), colour));
  }
  for (const w of castle.weapons) {
    if (!w || w.flight || OFF_MAP.includes(w.type)) continue;
    const index = castle.cellGrid[w.b * GRID_COLS + w.c]!;
    const cell = castle.cells[index];
    if (!cell || !shows(index)) continue;
    const { type } = sizeOf === 'weapon' ? w : cell;
    out.push(square(turn, w.b, w.c, footprint(type), weaponColour(condition(cell.durability, fullDurability(cell.type)))));
  }
  return out;
}

/** The own castle: buildings, then weapons over them. */
export const ownSquares = (castle: MapCastle, tables: ColourTables): Square[] =>
  squares(castle, { turn: 0, tables, shows: () => true, sizeOf: 'weapon', least: 1, weaponColour: (u) => tables.weapon[weaponCondition(u)]! });

/**
 * The castle on the second map. Its weapons have the colours of buildings, except in a free game of the mode Action and in
 * the last levels of chapter 5 (`weaponTable`).
 */
export function otherSquares(
  castle: MapCastle, tables: ColourTables, view: { turn: number; hidden: ReadonlySet<number>; weaponTable: boolean },
): Square[] {
  return squares(castle, {
    turn: view.turn, tables, shows: (i) => !view.hidden.has(i), sizeOf: 'cell', least: 0,
    weaponColour: (u) => (view.weaponTable ? tables.weapon : tables.building)[2 * Math.max(0x80, u) - 255]!,
  });
}

function centre(start: CastleStart): [number, number] {
  const [x0, x1, z0, z1] = castleBox(start);
  return [(x0 + x1) >> 1, (z0 + z1) >> 1];
}

/** Quarter turns of the second map: up is away from the viewer's castle. */
export function mapTurn(me: CastleStart, other: CastleStart): number {
  const [x0, z0] = centre(me), [x1, z1] = centre(other);
  return (other.type - (((direction(x1 - x0, z1 - z0) + 0x600) >> 10) & 3)) & 3;
}

/** What the weapon view puts on the second map: the reach of the blast, a point, or an arrow at the edge with its look. */
export type TargetMark =
  | { readonly kind: 'disc'; readonly x: number; readonly y: number; readonly radius: number }
  | { readonly kind: 'point'; readonly x: number; readonly y: number }
  | { readonly kind: 'arrow'; readonly x: number; readonly y: number; readonly way: number };

/** Radius of the disc per hit type, world units: word at 0x5356f4 + 10 * t. The blast's own reach is another field. */
const MARK_RADIUS = [
  1024, 800, 1024, 800, 1024, 0, 0, 0, 0, 0, 400, 320, 640, 640, 1152, 1536, 640, 1152, 1536, 0, 1536, 1224, 1536, 1536, 1152,
] as const;

const quarter = (turn: number, x: number, y: number): [number, number] =>
  [[x, y], [-y, x], [-x, -y], [y, -x]][turn & 3] as [number, number];

/** The mark of the place where a weapon's last shot came down (0x453a5d), from the upper left corner of the map. */
export function targetMark(turn: number, start: CastleStart, weapon: number, [x, z]: readonly [number, number]): TargetMark {
  const [x0, x1, z0, z1] = castleBox(start), [mx, mz] = centre(start);
  const { cell, down } = MAPS;
  const middle = { x: 1 + (GRID_ROWS >> 1) * cell, y: 1 + (down + (GRID_COLS >> 1)) * cell };
  const dx = ((x - mx) * cell) >> 8, dz = ((z - mz) * cell) >> 8;
  // Along the castle's own rows and columns.
  const [row, col] = [[dx, -dz], [-dz, -dx], [-dx, dz], [dz, dx]][start.type] as [number, number];
  if (x >= x0 && x <= x1 && z >= z0 && z <= z1) {
    const [right, below] = quarter(turn, row, col);
    const at = { x: middle.x + right, y: middle.y + below };
    const hitType = weapon - 0x22;
    return BLAST_DAMAGE[hitType] ? { kind: 'disc', ...at, radius: (MARK_RADIUS[hitType]! * cell) >> 8 } : { kind: 'point', ...at };
  }
  const sector = ((0x500 - direction(row, col)) >> 9) & 7;
  const edge = ((GRID_ROWS >> 1) - 1) * cell;
  const [ex, ey] = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]][sector] as [number, number];
  const [right, below] = quarter(turn, ex * edge, ey * edge);
  return { kind: 'arrow', x: middle.x + right, y: middle.y + below, way: (sector + 2 * turn) & 7 };
}

// ---- which castle ----

/** Half the width of a castle as the view meets it, in quarter world units. */
const HALF_WIDTH = 0x500;

const apart = (a: number, b: number): number => {
  const d = Math.abs(a - b);
  return d > 0x7ff ? 0x1000 - d : d;
};

/**
 * The castle the player looks at (0x4275e0): the one nearest to `heading` (1/4096 turns, 0 to +z, 1024 to +x) among those
 * that a line from `from` meets, or undefined. With the `target` of a weapon's last shot, the castle nearest to it comes first.
 */
export function facedCastle(
  starts: readonly (CastleStart | undefined)[], me: number,
  { heading, from, target, always = false }:
    { heading: number; from?: readonly [number, number]; target?: readonly [number, number]; always?: boolean },
): number | undefined {
  const [x, z] = from ?? centre(starts[me]!);
  const seen = new Map<number, number>();
  const spots = starts.map((start) => start && centre(start));
  for (const [i, spot] of spots.entries()) {
    if (i === me || !spot) continue;
    const dx = spot[0] - x, dz = spot[1] - z;
    const far = (dx >> 2) ** 2 + (dz >> 2) ** 2 - HALF_WIDTH;
    if (far < 0 && !always) continue;
    const width = always ? Infinity : apart(direction(Math.trunc(Math.sqrt(far)), HALF_WIDTH), 0);
    const off = apart((direction(dx, dz) + 0x400) & 0xfff, heading & 0xfff);
    if (off <= width) seen.set(i, off);
  }
  if (target) {
    const way = (i: number): number => ((spots[i]![0] - target[0]) >> 2) ** 2 + ((spots[i]![1] - target[1]) >> 2) ** 2;
    const nearest = [...spots.keys()].filter((i) => i !== me && spots[i]).sort((a, b) => way(a) - way(b))[0];
    if (nearest !== undefined && seen.has(nearest)) return nearest;
  }
  return [...seen].sort((a, b) => a[1] - b[1])[0]?.[0];
}

/** Where a weapon's view starts: the middle of the building below it. */
export function weaponSpot(castle: Pick<MapCastle, 'cells' | 'cellGrid' | 'start'>, w: { b: number; c: number }): [number, number] {
  const cell = castle.cells[castle.cellGrid[w.b * GRID_COLS + w.c]!];
  const half = cell ? footprint(cell.type) / 2 : 0;
  return castleGridToWorld(castle.start, w.b + half, w.c + half);
}

// ---- hidden buildings ----

/** How far a wall, a tower or a large tower hides what is behind it. */
const reach = (type: number): number => (type < 6 ? 2 : type < 0xd ? 3 : type < 0xf ? 4 : 0);
const WINDOW = 4, LAST_ALWAYS_SEEN = 0xf, LARGE = 4;

/**
 * Buildings of a castle that others hide from the viewer, by index (0x427e80). `front` is the side that faces the viewer,
 * 0..7. Walls and towers are always seen, and so is what takes 4 x 4 squares.
 */
export function hiddenCells(castle: Pick<MapCastle, 'cells' | 'cellGrid'>, front: number): Set<number> {
  const { cells, cellGrid } = castle;
  const out = new Set<number>();
  /** Does a building at the distance (db, dc) stand in front? */
  const before = (db: number, dc: number): boolean => {
    const diagonal = Math.abs(db) === Math.abs(dc);
    switch (front) {
      case 0: return dc < 0 && db === 0;
      case 1: return dc < 0 && db > 0 && diagonal;
      case 2: return db > 0 && dc === 0;
      case 3: return dc > 0 && db > 0 && diagonal;
      case 4: return dc > 0 && db === 0;
      case 5: return dc > 0 && db < 0 && diagonal;
      case 6: return db < 0 && dc === 0;
      default: return dc < 0 && db < 0 && diagonal;
    }
  };
  for (const [index, cell] of cells.entries()) {
    if (!cell || cell.type <= LAST_ALWAYS_SEEN) continue;
    const size = footprint(cell.type);
    if (size >= LARGE) continue;
    /** The distance is measured from the building's corner, for each of its squares. */
    const covered = (i: number, j: number): boolean => {
      for (let db = i - WINDOW; db <= i + WINDOW; db++) {
        for (let dc = j - WINDOW; dc <= j + WINDOW; dc++) {
          const b: number = cell.b + db, c: number = cell.c + dc;
          if (b < 0 || b >= GRID_ROWS || c < 0 || c >= GRID_COLS || !before(db, dc)) continue;
          const other = cellGrid[b * GRID_COLS + c]!;
          if (other === index || other >= GRID_EMPTY - 1) continue;
          const type = cells[other]?.type;
          if (type !== undefined && Math.max(Math.abs(db), Math.abs(dc)) <= reach(type)) return true;
        }
      }
      return false;
    };
    // Of every row only the last square counts, as in the original.
    if (Array.from({ length: size }, (_, i) => covered(i, size - 1)).every(Boolean)) out.add(index);
  }
  return out;
}
