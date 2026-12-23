// Castles of the golden vectors in tools_src/golden/removal*.json, as the port's structures.
import { Lcg } from '../src/computerOpponent.js';
import {
  COUNTER_GROUP, RUIN_BASE, emptyCastle, footprintTiles, isUnderConstruction, type Castle, type CastleWorld,
} from '../src/removal.js';

export interface GoldenCastle {
  cells: [index: number, type: number, b: number, c: number, flags: number, durability: number][];
  weapons: [slot: number, type: number, b: number, c: number][];
  ruins: [index: number, type: number, b: number, c: number, flags: number][];
  liveBuildings: number;
  liveWeapons: number;
  transporter: number;
}
/** A world without actions or special rules, with the given fields replaced. */
export function world(fields: Partial<CastleWorld>): CastleWorld {
  return { castles: [], actions: [], statuePlayer: 0, clock: 0, attacker: 0, figures: 0, rng: new Lcg(0), ...fields };
}

export function buildCastle(g: GoldenCastle): Castle {
  const castle = emptyCastle();
  for (const [i, type, b, c, flags, durability] of g.cells) {
    const cell = { type, b, c, flags, durability };
    castle.cells[i] = cell;
    castle.cellOrder.push(i);
    (isUnderConstruction(cell) ? castle.building : castle.finished)[COUNTER_GROUP[type]!]! += 1;
    for (const t of footprintTiles(type, b, c)) castle.cellGrid[t] = i;
  }
  for (const [i, type, b, c] of g.weapons) {
    castle.weapons[i] = { type, b, c };
    if (type < 0x34) for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = i;
  }
  for (const [i, type, b, c, flags] of g.ruins) {
    castle.ruins[i] = { type, b, c, flags };
    castle.ruinOrder.push(i);
    for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = RUIN_BASE + i;
  }
  castle.ruinFree = castle.ruinFree.filter((i) => !castle.ruinOrder.includes(i));
  castle.liveBuildings = g.liveBuildings;
  castle.liveWeapons = g.liveWeapons;
  castle.transporter = g.transporter !== 0;
  return castle;
}
