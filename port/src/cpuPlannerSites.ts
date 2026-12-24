// Where the computer opponent builds (P8.3q; notes/P8.3q-cpu-planner.md). Both searches lay a value map over the
// castle's 32 x 24 tiles from its own buildings and then rate every place:
//   wallSite     0x41c6a0  walls and towers in front of valuable buildings that nothing covers yet
//   economySite  0x41aff0  economy buildings behind walls and away from the palace and other valuable buildings
// "In front of" follows the compass direction to each living opponent, seen from the turned castle.
import { FULL_DURABILITY } from './damage.js';
import { FOOTPRINT, GRID_COLS, GRID_ROWS, type Castle, type CastleCell } from './removal.js';
import { ITEM_COST } from './cpuPlannerTables.js';
import { T, countType, isFreeTile, self, typeAt, type CpuCastle, type CpuWorld } from './cpuPlannerState.js';

/** Corner tile. */
export interface Site { b: number; c: number }

const inGrid = (b: number, c: number): boolean => b >= 0 && b < GRID_ROWS && c >= 0 && c < GRID_COLS;

/**
 * Direction 0..7 away from every living opponent in the castle's own frame, so the side a wall shelters: 0 is toward
 * smaller c, 2 toward larger b.
 */
function fronts(w: CpuWorld, p: number): number[] {
  const me = self(w, p);
  const out: number[] = [];
  for (let q = 0; q < w.castles.length; q++) {
    if (q === p || ((me.enemies >> q) & 1) === 0) continue;
    out.push((((me.directions >> (4 * q)) & 0xf) - 2 * me.rotation) & 7);
  }
  return out;
}

/**
 * Does the tile (db, dc) away from a wall lie in direction `front`? Straight directions take a cone whose long side is
 * more than `narrow` times its short side, diagonal ones the exact diagonal.
 */
function liesInFront(front: number, db: number, dc: number, narrow: number): boolean {
  const x = Math.abs(db), y = Math.abs(dc);
  switch (front) {
    case 0: return dc < 0 && x * narrow < y;
    case 1: return dc < 0 && db > 0 && x === y;
    case 2: return db > 0 && y * narrow < x;
    case 3: return dc > 0 && db > 0 && x === y;
    case 4: return dc > 0 && x * narrow < y;
    case 5: return dc > 0 && db < 0 && x === y;
    case 6: return db < 0 && y * narrow < x;
    default: return dc < 0 && db < 0 && x === y;
  }
}

/** Cover that a fortification gives a tile (db, dc) away: `strength` next to it, one less per ring, at least 1. */
function cover(strength: number, reach: number, db: number, dc: number): number {
  const x = Math.abs(db), y = Math.abs(dc);
  const ring = Math.max(x, y) - 1;
  if (!((x < 4 && y < 4) || x + y < 6) || ring >= reach) return 0;
  return Math.max(1, strength - ring);
}

/** How a building changes the value map: `weight` over its footprint `size` and `reach` tiles around it. */
interface Influence { weight: number; reach: number; size: number; fortification: boolean }

function addInfluence(
  map: Int8Array, cell: CastleCell, front: number, first: boolean, inf: Influence, plain: (db: number, dc: number) => number,
): void {
  const { b, c } = cell;
  const { weight, reach, size, fortification } = inf;
  if (!fortification && !first) return; // counted once, not per opponent
  for (let x = b - reach; x < b + size + reach; x++) {
    for (let y = c - reach; y < c + size + reach; y++) {
      if (!inGrid(x, y)) continue;
      const db = x - b, dc = y - c;
      if (!fortification) map[x * GRID_COLS + y]! += plain(db, dc);
      else if (liesInFront(front, db, dc, 2)) map[x * GRID_COLS + y]! += cover(weight, reach, db, dc);
    }
  }
}

// ---- walls and towers ----

/** Influence on the wall map: fortifications cover, buildings ask for cover by their price. */
function wallInfluence(me: CpuCastle, type: number, wallsWanted: boolean): Influence {
  const fort = (weight: number, reach: number, size = 1): Influence => ({ weight, reach, size, fortification: true });
  if (type < 6) return fort(3, 3);
  if (type <= T.TOWER_SMALL) return fort(4, 3);
  if (type <= T.LAST_FORTIFICATION) return fort(6, 4);
  if (type === 15) return fort(2, 2, 2);
  const need = (weight: number, size = 2, reach = 0): Influence => ({ weight, reach, size, fortification: false });
  const byPrice = (-((ITEM_COST[type] ?? 0) >> 7) << 24) >> 24;
  if (type === T.PALACE) return need(wallsWanted ? -3 : -9, 4);
  if (type === T.WINDMILL || type === T.MAGE_TOWER) return need(byPrice, 4);
  if (type === T.STATUE) return need(5, 2, 2);
  if (type === T.TREASURY) {
    const hoard = Math.trunc((me.cash - 2000) / countType(me.castle, T.TREASURY, true)) >> 10;
    return need((((byPrice - hoard) * (wallsWanted ? 1 : 2)) << 24) >> 24);
  }
  return need(byPrice);
}

/** Value of a building tile on the wall map; the game rates the corner and the diagonal one ring nearer. */
function wallNeed(weight: number, db: number, dc: number): number {
  const x = Math.abs(db), y = Math.abs(dc);
  const ring = Math.max(x, y) - 1;
  const beyond = (db > 0 && dc > 0) || (db > 0 && y < x) || (dc > 0 && x < y);
  if (weight < 1) return Math.min(-1, weight + ring - (beyond ? 1 : 0));
  return Math.max(1, weight - ring - (beyond ? 1 : 0));
}

const NEW_FORTIFICATION: Readonly<Record<number, { strength: number; reach: number }>> = {
  [T.WALL_SMALL]: { strength: 3, reach: 2 },
  [T.WALL_BIG]: { strength: 4, reach: 3 },
  [T.TOWER_SMALL]: { strength: 4, reach: 3 },
  [T.TOWER_BIG]: { strength: 5, reach: 4 },
};

/** Neighbour test (0x41eef0): 1 for an own cell below type 16; towers count 6 when a tower is planned. */
function neighbour(castle: Castle, b: number, c: number, forTower: boolean): number {
  const type = inGrid(b, c) ? typeAt(castle, b * GRID_COLS + c) : undefined;
  if (type === undefined || type >= 16) return 0;
  return forTower && type >= T.TOWER_SMALL && type <= T.LAST_FORTIFICATION ? 6 : 1;
}

/** May a wall piece or tower stand here? It must continue a line without closing a clump; a tower may stand alone. */
function fitsLine(castle: Castle, b: number, c: number, forTower: boolean): boolean {
  const n = (db: number, dc: number): number => neighbour(castle, b + db, c + dc, forTower);
  const north = n(0, -1), south = n(0, 1), west = n(-1, 0), east = n(1, 0);
  const nw = n(-1, -1), ne = n(1, -1), sw = n(-1, 1), se = n(1, 1);
  const straight = (2 * (north + west + east + south)) & 0xff;
  let corners = 3 * (nw * north * west + ne * north * east + sw * south * west + se * south * east);
  if (forTower) corners += 3 * (nw + ne + sw + se);
  corners &= 0xff;
  if (forTower && straight + corners === 0) return true;
  const gaps = n(0, -2) * (6 - 2 * south) * (1 - north) + n(-2, 0) * (6 - 2 * east) * (1 - west)
    + n(2, 0) * (6 - 2 * west) * (1 - east) + n(0, 2) * (6 - 2 * north) * (1 - south);
  const crowd = (straight + corners + gaps) & 0xff;
  return straight !== 0 && crowd > 1 && crowd < 7;
}

/**
 * Best tile for a wall or tower. The search looks for the least covered tile (`lowest`) that the new piece would
 * cover, and takes the place that covers most tiles of that value; a value above -2 is not worth a wall.
 * Places where the same kind of piece stood before count 16 lower, so lost walls are rebuilt first.
 */
export function wallSite(
  w: CpuWorld, p: number, type: number, wallsWanted: boolean,
): (Site & { joinsWall: boolean }) | undefined {
  const me = self(w, p);
  const { castle } = me;
  const toOpponents = fronts(w, p);
  const map = new Int8Array(GRID_ROWS * GRID_COLS);
  toOpponents.forEach((front, i) => {
    for (const index of castle.cellOrder) {
      const cell = castle.cells[index]!;
      const inf = wallInfluence(me, cell.type, wallsWanted);
      addInfluence(map, cell, front, i === 0, inf, (db, dc) => wallNeed(inf.weight, db, dc));
    }
  });

  const forTower = type >= T.TOWER_SMALL;
  const { strength, reach } = NEW_FORTIFICATION[type]!;
  const covered: { db: number; dc: number; value: number }[] = [];
  for (let db = -reach; db <= reach; db++) {
    for (let dc = -reach; dc <= reach; dc++) {
      const value = toOpponents.reduce((sum, f) => sum + (liesInFront(f, db, dc, 3) ? cover(strength, reach, db, dc) : 0), 0);
      if (value !== 0) covered.push({ db, dc, value });
    }
  }

  const rebuilt = forTower ? 2 : 1;
  let lowest = 127, best = 0;
  let site: Site | undefined;
  for (let c = 0; c < GRID_COLS; c++) {
    for (let b = 0; b < GRID_ROWS; b++) {
      const tile = b * GRID_COLS + c;
      if (typeAt(castle, tile) !== undefined || !fitsLine(castle, b, c, forTower)) continue;
      const bonus = me.marks[tile] === rebuilt ? 16 : 0;
      let sum = 0;
      for (const { db, dc, value } of covered) {
        if (!inGrid(b + db, c + dc)) continue;
        const need = ((map[(b + db) * GRID_COLS + c + dc]! - bonus) << 24) >> 24;
        if (need < lowest) {
          lowest = need;
          sum = 0;
          best = 0;
        }
        if (need === lowest) sum = (sum + value) & 0xff;
        if (sum > best) {
          best = sum;
          site = { b, c };
        }
      }
    }
  }
  if (site === undefined || lowest >= -1) return undefined;
  const joint = forTower ? nearestJoint(castle, site) : undefined;
  return joint === undefined ? { ...site, joinsWall: false } : { ...joint, joinsWall: true };
}

/** Tiles a tower keeps from the walls: its price over the price of a wall. */
const TOWER_SPACING = Math.trunc(ITEM_COST[T.TOWER_SMALL]! / ITEM_COST[0]!);

/** The nearest free tile next to a wall, straight along the grid from the tower's place and less than five tiles away. */
function nearestJoint(castle: Castle, from: Site): Site | undefined {
  let nearest = TOWER_SPACING;
  let joint: Site | undefined;
  for (const [db, dc] of [[-1, 0], [0, -1], [1, 0], [0, 1]] as const) {
    for (let step = 0; step < TOWER_SPACING; step++) {
      const b = from.b + db * step, c = from.c + dc * step;
      if (!inGrid(b, c) || typeAt(castle, b * GRID_COLS + c) !== undefined) break;
      const touches = neighbour(castle, b - 1, c, false) + neighbour(castle, b, c - 1, false)
        + neighbour(castle, b + 1, c, false) + neighbour(castle, b, c + 1, false);
      if (touches === 0) continue;
      if (step < nearest) {
        nearest = step;
        joint = { b, c };
      }
      break;
    }
  }
  return joint;
}

// ---- economy buildings ----

/** Influence on the economy map: fortifications and the Statue attract, valuable buildings keep others away. */
function economyInfluence(cell: CastleCell): Influence {
  const { type } = cell;
  if (type <= T.LAST_FORTIFICATION) {
    const [weight, reach] = type < 6 ? [3, 3] : type <= T.TOWER_SMALL ? [4, 3] : [6, 4];
    const percent = Math.trunc((cell.durability * 100) / FULL_DURABILITY[type]!);
    // A fortification at half durability or less counts half, rounded up.
    return { weight: percent < 51 ? weight - (weight >> 1) : weight, reach, size: 1, fortification: true };
  }
  const plain = (weight: number, reach: number, size = 2): Influence => ({ weight, reach, size, fortification: false });
  switch (type) {
    case T.PALACE: return plain(-2, 2, 4);
    case T.WINDMILL: case T.MAGE_TOWER: return plain(-1, 1, 4);
    case T.STATUE: return plain(6, 4);
    case T.TREASURY: return plain(-12, 4);
    case T.POWDER_MILL: return plain(-14, 4);
    default: return plain(-1, 1);
  }
}

function economyValue(weight: number, db: number, dc: number): number {
  const ring = Math.max(Math.abs(db), Math.abs(dc)) - 1;
  return weight < 1 ? Math.min(-1, weight + ring) : Math.max(1, weight - ring);
}

/** Random place with a free border of one tile; 50 tries, the last one does not count. */
function randomSite(w: CpuWorld, me: CpuCastle, size: number): Site | undefined {
  for (let left = 49; left >= 0; left--) {
    const b = w.rand() % (30 - size);
    const c = w.rand() % (22 - size);
    if (isFreeBlock(w, me, b, c, size + 2)) return left > 0 ? { b: b + 1, c: c + 1 } : undefined;
  }
  return undefined;
}

function isFreeBlock(w: CpuWorld, me: CpuCastle, b: number, c: number, size: number): boolean {
  for (let y = c; y < c + size; y++) for (let x = b; x < b + size; x++) if (!isFreeTile(w, me, x, y)) return false;
  return true;
}

/**
 * Place for an economy building: the best covered one if any is covered at all, else a random one. The Statue goes
 * where the most valuable buildings are. Weak CPU levels build at random more often: (10 - level)^2 / 2 percent.
 */
export function economySite(w: CpuWorld, p: number, type: number): Site | undefined {
  const me = self(w, p);
  const { castle } = me;
  const map = new Int8Array(GRID_ROWS * GRID_COLS);
  fronts(w, p).forEach((front, i) => {
    for (const index of castle.cellOrder) {
      const cell = castle.cells[index]!;
      const inf = economyInfluence(cell);
      addInfluence(map, cell, front, i === 0, inf, (db, dc) => economyValue(inf.weight, db, dc));
    }
  });

  const size = FOOTPRINT[type]!;
  const forStatue = type === T.STATUE;
  let highest = -128, lowest = 127;
  let site: Site | undefined;
  for (let c = 0; c <= GRID_COLS - size; c++) {
    for (let b = 0; b <= GRID_ROWS - size; b++) {
      if (!isFreeBlock(w, me, b, c, size)) continue;
      let sum = 0;
      for (let y = c; y < c + size; y++) for (let x = b; x < b + size; x++) sum += map[x * GRID_COLS + y]!;
      if (forStatue ? sum <= lowest : sum >= highest) {
        if (forStatue) lowest = sum;
        else highest = sum;
        site = { b, c };
      }
    }
  }
  const slip = (10 - me.level) & 0xff;
  if (w.rand() % 100 < Math.trunc((slip * slip) / 2)) highest = lowest = 0;
  if (highest > 0 || lowest < 0) return site;
  return site && randomSite(w, me, size);
}
