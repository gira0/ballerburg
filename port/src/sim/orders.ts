// Orders of a player or a computer castle (P8.3p): 0x406730 build and buy, 0x406af0 repair (price 0x486db0),
// 0x4070c0 tear down, 0x4241f0 fire. An order is checked at once and joins the action queue for the next tick. Repairs
// and shots are paid with the order, but buildings, weapons, research and spells when they start (settle).
// Orders can come from another machine (docs/spec/network.md), so nothing here trusts their fields.

import { buildTicks, type Construction } from '../construction.js';
import { fullDurability } from '../damage.js';
import { buildingCost } from '../economy.js';
import { HEADING_STEPS } from '../cpuAim.js';
import { ownerOf } from '../cpuTargets.js';
import { GRID_COLS, GRID_EMPTY, GRID_ROWS, RUIN_BASE, footprint, footprintTiles } from '../removal.js';
import { FIRST_RESEARCH, RESEARCH_COST } from '../cpuPlannerTables.js';
import { repairOrder } from '../repair.js';
import { blockedByRain } from '../spells.js';
import { allowed, isAutoRepair, isTax, sendGold } from './economy.js';
import { isPriority, writePriorities } from './repairWindow.js';
import { cancelLearning, cast, learn, type MagicRefusal } from './magic.js';
import { buildersSleep, peaceAtNight } from './daytime.js';
import { STATE } from './queue.js';
import { KEY_RESEARCH, cancelResearch, researchOf, researchRefusal, researchTicks } from './research.js';
import { readyFor } from './researchMenu.js';
import {
  CELL_BUILDING, CELL_REPAIRING, LAST_BLOCK, TILE_RESERVED, TYPE_FARM, TYPE_PALACE, TYPE_POWDER_MILL, TYPE_SUPERWEAPON,
  WEAPON_STATE, barrel, clearRuins, count, enqueue, isComputer, muzzle, platformFor,
  type LaunchRecord, type OrderRecord, type Sim, type SimCastle, type SimWeapon,
} from './state.js';
import { BALL_DELAY, ELEVATION_RANGE, RELOAD, SHOT_COST, SHOT_GOLD_SHARE, WEAPON_COST, isWeapon, of } from './tables.js';
import { strengthSeen } from './strength.js';
import { countShot } from './tally.js';
import { endTruce, tooEarlyToFire } from './truce.js';
import { TYPE_ZEPPELIN, flightRefusal, orderFlight } from './zeppelin.js';
import { tooLateToBuild, tooLateToRepair } from './workTimes.js';

export type Order =
  /** A building or weapon with its grid corner at (b, c). */
  | { k: 'build'; type: number; b: number; c: number; turn?: number }
  | { k: 'repair'; cell: number }
  | { k: 'demolish'; cell: number }
  | { k: 'dismiss'; slot: number }
  /** Turn a weapon: heading in half degrees, elevation in steps, power 1..255. */
  | { k: 'aim'; slot: number; heading: number; elevation: number; power: number }
  | { k: 'fire'; slot: number }
  /** Turn a zeppelin with a bomb on board to a heading (1/4096 turns), and fly (1) or hover (0). */
  | { k: 'steer'; slot: number; heading: number; go: number }
  /** Research a spell; the game draws it, `spell` can only name one it could draw (magic.ts learn). */
  | { k: 'learn'; spell?: number }
  /** Cast a learnt spell; `target` is the enemy castle of a directed spell. */
  | { k: 'cast'; spell: number; target: number }
  /** Research id 0x5a..0x6d (cpuPlannerTables.ts). */
  | { k: 'research'; id: number }
  /** Stop the running research (half the price comes back) or the magician's. */
  | { k: 'stopResearch' }
  | { k: 'stopLearning' }
  /** Tax in percent, 0..80 in steps of 5. */
  | { k: 'tax'; tax: number }
  /** What the Steinmetz repairs by himself: from which damage on, and the hundreds of gold he leaves (state.ts AutoRepair). */
  | { k: 'autoRepair'; threshold: number; keep: number }
  /** Which buildings he repairs first (3) and which never (0), one value per row of the window (repairWindow.ts). */
  | { k: 'priorities'; palace: number; walls: number; farms: number; others: number; weapons: number }
  /** 1000 gold for castle `to`. */
  | { k: 'give'; to: number };

/** Why an order was refused. */
export type Refusal =
  | 'too late'
  | 'over' | 'lost' | 'malformed' | 'mode' | 'unknown type' | 'limit' | 'no place' | 'gold' | 'missing' | 'busy'
  | 'intact' | 'reloading' | 'turning' | 'power' | 'known' | 'not ready' | 'rain' | 'night' | 'flying' | 'no bomb' | MagicRefusal;

/** Queue records with this bit in the key survive the removal of their cell (0x4077d0). */
export const KEY_PROTECTED = 0x40;
/** Set in the key of everything that is not a shot. */
export const KEY_ORDER = 8;

/** Price of a building or weapon, or undefined when it cannot be bought. */
export function price(type: number): number | undefined {
  if (!isWeapon(type)) return type === TYPE_PALACE ? undefined : buildingCost(type) || undefined;
  return of(WEAPON_COST, type) || undefined;
}

/** Gold a castle can spend: without what its waiting orders cost. A computer castle spends from its pots; `gold` is their sum. */
export const spendable = (castle: SimCastle): number => castle.wealth.gold + castle.wealth.account;

/** Places of a computer castle's pots in `wealth.pots`, in the order of the income split (income.ts). */
export const POT = { weapons: 0, walls: 1, research: 2, economy: 3 } as const;
const potFor = (type: number): number => (countsAsWeapon(type) && type !== TYPE_SUPERWEAPON ? POT.weapons
  : type <= LAST_BLOCK ? POT.walls : POT.economy);

/** Takes gold for a purchase or repair. A computer castle also takes it from the pot for such things (0x408100, 0x4088c0). */
function pay(castle: SimCastle, gold: number, pot: number): void {
  castle.wealth.gold -= gold;
  if (castle.wealth.usesPots) castle.wealth.pots[pot as 0 | 1 | 2 | 3] -= gold;
}

/** Price of an order that starts on the next tick. A person's gold is reserved until then (0x40694b, 0x40734f), a computer's not. */
function charge(castle: SimCastle, gold: number): void {
  if (!isComputer(castle)) castle.wealth.account -= gold;
}

/** Pays for an order that starts now (0x408271, 0x40893d, 0x409b6b). */
function settle(castle: SimCastle, gold: number, pot: number): void {
  pay(castle, gold, pot);
  if (!isComputer(castle)) castle.wealth.account += gold;
}
export const settlePiece = (castle: SimCastle, type: number): void => settle(castle, price(type) ?? 0, potFor(type));
export const settleResearch = (castle: SimCastle, id: number): void => settle(castle, RESEARCH_COST[id - FIRST_RESEARCH] ?? 0, POT.research);

export const countsAsBuilding = (type: number): boolean => type <= TYPE_PALACE && type !== 0x10 && type !== TYPE_SUPERWEAPON;
export const countsAsWeapon = (type: number): boolean => isWeapon(type) || type === TYPE_SUPERWEAPON;

/** Pieces ordered but not on the grid yet that `counts` accepts (0x237f48f, 0x237f496). */
export function pending(sim: Sim, owner: number, counts: (type: number) => boolean): number {
  return sim.actions.filter((a) => a.owner === owner && a.index === GRID_EMPTY
    && (a.state === STATE.build || a.state === STATE.weapon) && counts(a.type)).length;
}

/** Tiles of a piece, or undefined when it does not fit on the grid. */
function tilesAt(type: number, b: number, c: number): number[] | undefined {
  const n = footprint(type);
  if (n < 1 || b < 0 || c < 0 || b + n > GRID_ROWS || c + n > GRID_COLS) return undefined;
  return footprintTiles(type, b, c);
}

/**
 * True when `type` may stand at (b, c): free tiles (a ruin gives way), or for a small weapon a finished wall, tower or
 * gate without a weapon. The rule for the ground is the game's; which blocks carry a weapon is read from the castle lists.
 */
export function fits(castle: SimCastle, type: number, b: number, c: number): boolean {
  const tiles = tilesAt(type, b, c);
  if (tiles === undefined) return false;
  const noWeapon = tiles.every((t) => castle.weaponGrid[t]! >= RUIN_BASE && castle.weaponGrid[t] !== TILE_RESERVED);
  if (!noWeapon) return false;
  if (!isWeapon(type) || platformFor(type) !== undefined) return tiles.every((t) => castle.cellGrid[t] === GRID_EMPTY);
  const below = castle.cells[castle.cellGrid[tiles[0]!]!];
  return below !== undefined && below.type <= LAST_BLOCK && (below.flags & CELL_REPAIRING) !== CELL_BUILDING;
}

function order(sim: Sim, owner: number, state: number, fields: Partial<OrderRecord> & { type: number }, ticks = 0): void {
  const start = sim.clock + 1;
  enqueue(sim, {
    state, owner, key: owner | KEY_ORDER, index: GRID_EMPTY, start, end: start + ticks, b: 0, c: 0, turn: 0, count: 0, ...fields,
  });
}

function build(sim: Sim, owner: number, o: Extract<Order, { k: 'build' }>): Refusal | undefined {
  const castle = sim.castles[owner]!;
  const { type, b, c } = o;
  const cost = price(type);
  if (cost === undefined) return 'unknown type';
  if (sim.inputs.rules.action || !allowed(sim, castle, type)) return 'mode';
  if (buildersSleep(sim, owner)) return 'night';
  const weapon = isWeapon(type);
  if (weapon) {
    if (castle.liveWeapons + pending(sim, owner, countsAsWeapon) >= castle.weaponCap) return 'limit';
  } else if (countsAsBuilding(type)
    && castle.liveBuildings + pending(sim, owner, countsAsBuilding) >= sim.inputs.rules.buildingLimit - 2) {
    return 'limit';
  }
  // The Bauernhaus limit of the level (+0xfb): the list locks it, and the original refuses the order too (0x485aa6, state 3).
  // A computer's orders do not pass there: its planner counts finished farms only and may go past the limit (0x41aff0).
  if (type === TYPE_FARM && !isComputer(castle) && count(castle, TYPE_FARM, true) >= castle.rules.maxFarms) return 'limit';
  if (tooLateToBuild(sim, castle)) return 'too late';
  if (type !== TYPE_ZEPPELIN && !fits(castle, type, b, c)) return 'no place';
  if (spendable(castle) < cost) return 'gold';
  charge(castle, cost);
  const platform = platformFor(type);
  const tiles = type === TYPE_ZEPPELIN ? [] : footprintTiles(type, b, c);
  if (!weapon || platform !== undefined) {
    clearRuins(castle, tiles);
    for (const t of tiles) castle.cellGrid[t] = TILE_RESERVED;
  }
  if (weapon) for (const t of tiles) castle.weaponGrid[t] = TILE_RESERVED;
  const turn = (o.turn ?? 0) & 3;
  if (platform !== undefined) order(sim, owner, STATE.build, { type: platform, b, c, turn });
  order(sim, owner, weapon ? STATE.weapon : STATE.build, { type, b, c, turn }, weapon ? 0 : buildTicks(type));
  return undefined;
}

/** Ticks per durability point of a repair (0x40a0f0). */
export const repairPace = (type: number): number => (type === TYPE_PALACE ? 8 : 16);

/** Price and points of repairing a cell now, or undefined when nothing can be repaired there. */
export function repairOffer(castle: SimCastle, index: number): { units: number; spend: number } | undefined {
  const cell = castle.cells[index];
  if (cell === undefined || (cell.flags & CELL_BUILDING) !== 0) return undefined;
  const slot = castle.weaponGrid[cell.b * GRID_COLS + cell.c]!;
  const above = castle.weapons[slot];
  const cost = above && footprint(above.type) === 3 ? of(WEAPON_COST, above.type) : buildingCost(cell.type) ?? 0;
  return repairOrder(cell.type, fullDurability(cell.type), cell.durability, spendable(castle), cost);
}

function repair(sim: Sim, owner: number, index: number): Refusal | undefined {
  const castle = sim.castles[owner]!;
  const cell = castle.cells[index];
  if (cell === undefined) return 'missing';
  if (sim.inputs.rules.action) return 'mode';
  if (buildersSleep(sim, owner)) return 'night';
  if (cell.durability >= fullDurability(cell.type) && (cell.flags & CELL_BUILDING) === 0) return 'intact';
  if (tooLateToRepair(sim, castle)) return 'too late';
  const offer = repairOffer(castle, index);
  if (offer === undefined || cell.demolished) return 'busy';
  if (offer.units <= 0) return 'gold';
  pay(castle, offer.spend, POT.walls);
  orderRepair(sim, owner, index, offer.units);
  return undefined;
}

/** Repairs `points` of a finished cell; the price is paid already (0x406af0). */
export function orderRepair(sim: Sim, owner: number, index: number, points: number): void {
  const cell = sim.castles[owner]!.cells[index]!;
  cell.flags |= CELL_REPAIRING;
  order(sim, owner, STATE.repair, { type: cell.type, index }, points * repairPace(cell.type));
}

function research(sim: Sim, owner: number, id: number): Refusal | undefined {
  const castle = sim.castles[owner]!;
  if (sim.inputs.rules.action) return 'mode';
  const refusal = researchRefusal(castle, id);
  if (refusal !== undefined) return refusal;
  if (researchOf(sim, owner) !== 0) return 'busy';
  if (!isComputer(castle) && !readyFor(castle, id)) return 'not ready';
  const cost = RESEARCH_COST[id - FIRST_RESEARCH]!;
  if (spendable(castle) < cost) return 'gold';
  charge(castle, cost);
  order(sim, owner, STATE.research, { type: id, key: owner | KEY_RESEARCH }, researchTicks(id));
  return undefined;
}

function tearDown(sim: Sim, owner: number, piece: { type: number; demolished?: boolean; construction?: Construction } | undefined, index: number): Refusal | undefined {
  if (piece === undefined) return 'missing';
  if (piece.demolished) return 'busy';
  // 0x4070c0 refuses an unfinished building while the byte that counts to its next durability point (cell byte +5)
  // is not 0 (0x407121..0x407142). The menu's handler 0x45d5e0 ignores the refusal and shows nothing.
  if (piece.construction !== undefined && piece.construction.countdown !== 0) return 'busy';
  piece.demolished = true;
  // The mark is the byte that counts to the next durability point of an unfinished building (0x407143, cell byte +5).
  if (piece.construction) piece.construction.countdown = 1;
  order(sim, owner, STATE.remove, { type: piece.type, index, key: owner | KEY_ORDER | KEY_PROTECTED });
  return undefined;
}

function aim(sim: Sim, owner: number, o: Extract<Order, { k: 'aim' }>): Refusal | undefined {
  const w = sim.castles[owner]!.weapons[o.slot];
  if (w === undefined) return 'missing';
  if (w.flight) return 'malformed';
  const [low, high] = of(ELEVATION_RANGE, w.type);
  if (o.heading < 0 || o.heading >= HEADING_STEPS || o.elevation < low || o.elevation > high) return 'malformed';
  if (o.power < 1 || o.power > 255) return 'power';
  w.wantHeading = o.heading;
  w.wantElevation = o.elevation;
  w.power = o.power;
  return undefined;
}

/** Gold for one shot. Without a finished Munitionsfabrik it is half as much again; in Action it is free. */
export function shotCost(sim: Sim, castle: SimCastle, type: number): number {
  if (sim.inputs.rules.action) return 0;
  // The part that would depend on the power is multiplied by 0 in the EXE (0x53508c).
  const cost = of(SHOT_COST, type);
  return count(castle, TYPE_POWDER_MILL) === 0 ? Math.trunc((cost * 15) / 10) : cost;
}

export const isAimed = (w: SimWeapon): boolean => w.heading === w.wantHeading && w.elevation === w.wantElevation;

/** What keeps a weapon from firing now, or undefined. */
export function fireRefusal(sim: Sim, owner: number, slot: number): Refusal | undefined {
  const castle = sim.castles[owner]!;
  const w = castle.weapons[slot];
  if (w === undefined) return 'missing';
  if (w.flight) return flightRefusal(sim, owner, w.flight);
  if (w.state !== WEAPON_STATE.ready || w.countdown !== 0) return 'reloading';
  if (w.power === 0) return 'power';
  if (blockedByRain(sim.magic.weather, w.type)) return 'rain';
  if (!isAimed(w)) return 'turning';
  if (peaceAtNight(sim)) return 'night';
  if (tooEarlyToFire(sim, owner)) return 'too early';
  // A computer spares a castle that looks to have no strength left, such as one without its palace (0x424eed).
  if (isComputer(castle) && strengthSeen(sim, ownerOf(w.target)) === 0) return 'bad target';
  const gold = spendable(castle);
  const limit = isComputer(castle) ? Math.trunc((gold * SHOT_GOLD_SHARE[castle.kind]!) / 100) : gold;
  return shotCost(sim, castle, w.type) > limit ? 'gold' : undefined;
}

/** Puts a launch into the queue for the next tick (0x406c10). */
function launchOrder(sim: Sim, owner: number, slot: number, from: Pick<LaunchRecord, 'from' | 'heading' | 'elevation' | 'power'>): void {
  const { type } = sim.castles[owner]!.weapons[slot]!;
  const start = sim.clock + 1;
  const shot = sim.nextShot;
  sim.nextShot += 1;
  enqueue(sim, {
    state: STATE.launch, owner, key: owner, index: slot, type, start,
    end: start + of(RELOAD, type) * 16 + of(BALL_DELAY, type), ...from, shot,
  });
}

/** The order reaches the zeppelin on the next tick (0x4075a0). Tearing the weapon down does not cancel it. */
function steer(sim: Sim, owner: number, o: Extract<Order, { k: 'steer' }>): Refusal | undefined {
  const w = sim.castles[owner]!.weapons[o.slot];
  if (w?.flight === undefined) return 'missing';
  if (o.heading < 0 || o.heading > 0xfff || (o.go !== 0 && o.go !== 1)) return 'malformed';
  if (!w.flight.loaded) return 'no bomb';
  order(sim, owner, STATE.steer, { type: w.type, index: o.slot, b: o.heading, c: o.go, key: owner | KEY_PROTECTED });
  return undefined;
}

function fire(sim: Sim, owner: number, slot: number): Refusal | undefined {
  const refusal = fireRefusal(sim, owner, slot);
  if (refusal !== undefined) return refusal;
  const castle = sim.castles[owner]!;
  const w = castle.weapons[slot]!;
  if (w.flight) {
    orderFlight(sim, owner, w.flight);
    launchOrder(sim, owner, slot, { from: w.flight.pos, heading: w.flight.heading, elevation: 0, power: 0 });
    return undefined;
  }
  const cost = shotCost(sim, castle, w.type);
  const { wealth } = castle;
  if (wealth.usesPots) {
    // Half from pot 1, a quarter each from pots 3 and 4 (0x424f94).
    const quarter = cost >> 2;
    wealth.gold -= 4 * quarter;
    wealth.pots[0] -= 2 * quarter;
    wealth.pots[2] -= quarter;
    wealth.pots[3] -= quarter;
  } else {
    wealth.gold -= cost;
  }
  countShot(sim, owner, w.type, wealth.usesPots ? 4 * (cost >> 2) : cost);
  endTruce(sim);
  w.state = WEAPON_STATE.firing;
  w.countdown = 0;
  launchOrder(sim, owner, slot, { from: muzzle(castle, w), ...barrel(castle, w), power: w.power });
  return undefined;
}

const NUMBERS: Readonly<Record<Order['k'], readonly string[]>> = {
  build: ['type', 'b', 'c'], repair: ['cell'], demolish: ['cell'], dismiss: ['slot'],
  aim: ['slot', 'heading', 'elevation', 'power'], fire: ['slot'], steer: ['slot', 'heading', 'go'], learn: [], cast: ['spell', 'target'], research: ['id'],
  stopResearch: [], stopLearning: [],
  tax: ['tax'], autoRepair: ['threshold', 'keep'], give: ['to'],
  priorities: ['palace', 'walls', 'farms', 'others', 'weapons'],
};

function isOrder(o: unknown): o is Order {
  if (typeof o !== 'object' || o === null) return false;
  const fields = o as Record<string, unknown>;
  if (typeof fields.k !== 'string' || !Object.hasOwn(NUMBERS, fields.k)) return false;
  return NUMBERS[fields.k as Order['k']].every((name) => Number.isInteger(fields[name]))
    && (fields.turn === undefined || Number.isInteger(fields.turn))
    && (fields.spell === undefined || Number.isInteger(fields.spell));
}

/** Gives an order for `owner`. Returns why it was refused, or undefined when it was taken. */
export function giveOrder(sim: Sim, owner: number, o: unknown): Refusal | undefined {
  if (!isOrder(o)) return 'malformed';
  if (sim.over) return 'over';
  const castle = sim.castles[owner];
  if (castle === undefined || castle.lost) return 'lost';
  switch (o.k) {
    case 'build': return build(sim, owner, o);
    case 'repair': return repair(sim, owner, o.cell);
    case 'demolish': return buildersSleep(sim, owner) ? 'night' : tearDown(sim, owner, castle.cells[o.cell], o.cell);
    case 'dismiss': return tearDown(sim, owner, castle.weapons[o.slot], o.slot);
    case 'aim': return aim(sim, owner, o);
    case 'fire': return fire(sim, owner, o.slot);
    case 'steer': return steer(sim, owner, o);
    case 'learn': return learn(sim, owner, o.spell);
    case 'cast': return cast(sim, owner, o.spell, o.target);
    case 'research': return research(sim, owner, o.id);
    case 'stopResearch':
      if (researchOf(sim, owner) === 0) return 'nothing to cancel';
      cancelResearch(sim, owner, true);
      return undefined;
    case 'stopLearning': return cancelLearning(sim, owner);
    case 'give': return sendGold(sim, owner, o.to);
    case 'tax':
      if (!isTax(o.tax)) return 'malformed';
      castle.tax = o.tax;
      return undefined;
    case 'autoRepair':
      if (!isAutoRepair(o.threshold, o.keep)) return 'malformed';
      castle.autoRepair = { ...castle.autoRepair, threshold: o.threshold, keep: o.keep };
      return undefined;
    case 'priorities': {
      const values = [o.palace, o.walls, o.farms, o.others, o.weapons] as const;
      if (!values.every(isPriority)) return 'malformed';
      castle.autoRepair = { ...castle.autoRepair, priority: writePriorities(values) };
      return undefined;
    }
  }
}

