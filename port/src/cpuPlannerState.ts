// What the computer opponent's planner knows (P8.3q; notes/P8.3q-cpu-planner.md), and the tests on tiles that all its
// steps share: 0x4210e0 (count), 0x421ca0, 0x421d00 and 0x421ec0 (free tiles).
import { COUNTER_GROUP, GRID_COLS, GRID_EMPTY, type Castle, type CastleCell } from './removal.js';

export const T = {
  WALL_SMALL: 5, WALL_BIG: 11, TOWER_SMALL: 12, TOWER_BIG: 13, LAST_FORTIFICATION: 14, CRATER: 16, FARM: 18, MASON: 20,
  POWDER_MILL: 21, SMITHY: 22, TREASURY: 24, WINDMILL: 25, INVENTOR: 26, MAGE_TOWER: 27, STATUE: 28, PALACE: 29,
} as const;

/** One castle as the planner sees it. Addresses are those of player 0; the game's stride is 0x160c. */
export interface CpuCastle {
  readonly castle: Castle;
  /** CPU level 1..10, 0 for a human (0x237f498). */
  level: number;
  /** Kind of castle keeper, 0..2 (0x237f487), and of research order, 0..3 (0x237f488). */
  personality: number;
  researchKind: number;
  /** Spendable gold (0x237f420) and its four shares: weapons, economy, walls, research (0x237f4e0, e8, dc, e4). */
  cash: number;
  readonly pots: { weapons: number; economy: number; walls: number; research: number };
  /** Ordered but not started (0x237f48f, 0x237f496); `castle` counts the started ones. */
  orderedBuildings: number;
  orderedWeapons: number;
  /** Most weapons allowed (0x237f497). */
  weaponCap: number;
  /** People (0x237f4a8). */
  population: number;
  /** Percent (0x237f4b0). */
  taxRate: number;
  /** 0..2 (0x237f49a), see upkeep. */
  alarm: number;
  /** Cell index of the palace (0x237f442). */
  palaceCell: number;
  /** Finished research, bit id - 0x5a (0x237f42c), and the id under way or 0 (0x237f4b1). */
  researched: number;
  researching: number;
  /** Known spells, bit id - 0x6e (0x237f430). */
  spells: number;
  /** Spell being learnt or charged (0x237f4b2), seconds left to learn it (0x237f4a0), seconds charged (0x237f4a2). */
  spell: number;
  learnTime: number;
  charge: number;
  /** Spells of this castle that are under way (0x237f443). No second mage tower is wanted meanwhile. */
  spellsRunning: number;
  /** How far the economy list was read (0x237f441). */
  economyStage: number;
  /** Bit per living opponent (0x237f4b4) and the opponent it attacks (0x237f4b3). */
  enemies: number;
  opponent: number;
  /** Compass direction 0..7 to each player, four bits per player (0x237f484). */
  directions: number;
  /** Quarter turns of the castle (0x237f486), origin in 1024-unit steps (0x237f478, 79) and world box (0x237f47c..82). */
  rotation: number;
  origin: readonly [x: number, z: number];
  box: readonly [x0: number, x1: number, z0: number, z1: number];
  /** Where fortifications were built before: 1 wall, 2 tower, per tile (2-bit grid at 0x2380704). */
  readonly marks: Uint8Array;
}

/** Limits and allowances of the level for one CPU castle (level record 0x2399880 + 0x144 * side). Times in seconds. */
export interface CpuRules {
  /** Bit per building type (+0x134), per weapon type - 0x22 (+0xcc), per research (+0xb4) and per spell (+0xdc). */
  buildings: number;
  weapons: number;
  research: number;
  spells: number;
  /** Which big weapon stands for id 38 in the wish list: 38, 45, 49 or 50 (+0x0a). */
  bigWeapon: number;
  /** Building at night allowed (+0xf7). */
  nightWork: boolean;
  /** Most buildings (+0xf8) and farms (+0xfb). */
  maxBuildings: number;
  maxFarms: number;
  /** Minutes until which walls (+0xfc), weapons and economy buildings (+0xfd), and repairs (+0xfe) are allowed. */
  wallMinutes: number;
  buildMinutes: number;
  repairMinutes: number;
  /** Spells are used after this many times ten seconds (+0x100) and from this minute on (+0x104). */
  spellStart: number;
  spellMinutes: number;
}

export interface CpuWorld {
  readonly castles: readonly CpuCastle[];
  /** Game clock, 16 ticks per second (0x2378c54). */
  tick: number;
  night: boolean;
  /** World position (x, z) of every fire (list at 0x2399b20). */
  fires: readonly (readonly [number, number])[];
  /**
   * Weapons decide the match: campaign chapter 5 from mission 9 on, 7 and 8, without a Freies Spiel mode (0x419e4b).
   * Cells without a weapon are not repaired then.
   */
  weaponsDecide: boolean;
  /** The game's rand(), 0..32767. */
  rand(): number;
}

export const s16 = (v: number): number => (v << 16) >> 16;

export function self(w: CpuWorld, p: number): CpuCastle {
  const me = w.castles[p];
  if (me === undefined) throw new RangeError(`no castle ${p}`);
  return me;
}

/** Buildings of the counter group of `type` (0x4210e0): all walls together, all towers together, others by type. */
export function countType(castle: Castle, type: number, withUnfinished: boolean): number {
  const group = COUNTER_GROUP[type]!;
  const slots = group < 2 ? [0, 1] : group === 2 ? [2, 3, 4] : [group];
  let n = 0;
  for (const s of slots) n += castle.finished[s]! + (withUnfinished ? castle.building[s]! : 0);
  return n & 0xff;
}

export function cellsOf(castle: Castle): CastleCell[] {
  return castle.cellOrder.map((i) => castle.cells[i]!);
}

/** Type of the cell on a tile. A tile reserved for an order (0xfe) reads as a wall in the game. */
export function typeAt(castle: Castle, tile: number): number | undefined {
  const index = castle.cellGrid[tile]!;
  if (index === GRID_EMPTY) return undefined;
  return index === 0xfe ? 0 : castle.cells[index]!.type;
}

// ---- free tiles (0x421ca0, 0x421d00, 0x421ec0) ----

/**
 * Castle tile of a world point as 0x421d00 computes it. For castles turned by 1 or 3 the game overwrites one
 * coordinate before it reads it, so only tiles with b = -c or b = c are ever found there.
 */
export function tileOf(me: CpuCastle, x: number, z: number): [b: number, c: number] | undefined {
  const [x0, x1, z0, z1] = me.box;
  if (x < x0 || x > x1 || z < z0 || z > z1) return undefined;
  const u = s16((x - me.origin[0] * 1024) >> 8);
  const v = s16((z + me.origin[1] * 1024) >> 8);
  switch (me.rotation) {
    case 0: return [u, -v];
    case 1: return [-v, v];
    case 2: return [-u, v];
    case 3: return [v, v];
    default: return [u, v];
  }
}

const isOnTile = (me: CpuCastle, x: number, z: number, b: number, c: number): boolean => {
  const tile = tileOf(me, x, z);
  return tile !== undefined && tile[0] === b && tile[1] === c;
};

/**
 * A tile where the planner may build: empty, never fortified before, not burning. The game also looks for ruins, but
 * compares their tile numbers with world coordinates (0x421ec0), which finds a ruin only next to the world's origin.
 */
export function isFreeTile(w: CpuWorld, me: CpuCastle, b: number, c: number): boolean {
  const { castle } = me;
  const tile = b * GRID_COLS + c;
  return castle.cellGrid[tile] === GRID_EMPTY && me.marks[tile] === 0
    && !w.fires.some(([x, z]) => isOnTile(me, x, z, b, c))
    && !castle.ruinOrder.some((i) => isOnTile(me, castle.ruins[i]!.b, castle.ruins[i]!.c, b, c));
}
