// What flies over the map and can be hit (P8.5fe; notes/P8.5fe-score-and-transporter.md). The game enters a gold
// transporter in the map of buildings at every step (0x4149cd..0x414a4b), as shape 0x1e, 3584 units above the ground.
// A ball that meets it ends there (0x402b40); only the two ballistas damage it (0x403f74).
// A zeppelin (type 0x34, shape 0x21) goes through the same code: it is one more entry of `airTargets`, and enterAir when it
// moves.

import { surfaceAt } from '../collision.js';
import type { Vec3 } from '../shotPhysics.js';
import { raiseSquaresAt } from './impacts.js';
import type { Sim, SimCastle } from './state.js';

/** Height above the ground (0x4149c1). */
const FLIGHT_HEIGHT = 0xe00;
/** Shape of a gold transporter in the tables of the buildings (0x4149f8). */
export const SHAPE_TRANSPORTER = 0x1e;
/** Its weapon type. */
export const TYPE_TRANSPORTER = 0x35;
/** Damage by hit type: Ballista and Feuerballista (0x403fa8..0x403fc7). No other shot harms it. */
const AIR_DAMAGE: Readonly<Record<number, number>> = { 9: 4, 10: 12 };
/** Damage at which it is gone (0x403fcf). */
const AIR_LIMIT = 12;
/** Stands for the weapon slot of the transporter, which the port does not keep. */
const GIFT_SLOT = 0xff;

export interface AirTarget {
  readonly owner: number;
  readonly slot: number;
  readonly shape: number;
  /** Quarter turn of the shape. */
  readonly turn: number;
  readonly at: Vec3;
  /** Keeps the damage; part of the match state. */
  readonly body: { damage: number };
  /** Takes it out of the match once it has too much damage. */
  readonly remove: () => void;
}

/** A flying target that was struck. */
export interface AirHit { readonly owner: number; readonly slot: number; readonly shape: number; readonly damage: number; readonly removed: boolean }

/** World point of something that flies over (x, z); y grows downwards. */
export const flyingAt = (sim: Sim, x: number, z: number): Vec3 => [x, surfaceAt(sim.inputs.terrain, x, z) - FLIGHT_HEIGHT, z];

export function* airTargets(sim: Sim): Generator<AirTarget> {
  // The entry made last comes first in the game's lists.
  for (let owner = sim.castles.length - 1; owner >= 0; owner--) {
    const castle = sim.castles[owner]!;
    const { gift } = castle;
    if (gift === undefined) continue;
    // The game takes the turn from the bits of the amount: 1000 gold gives 0 (0x4149ea).
    yield {
      owner, slot: GIFT_SLOT, shape: SHAPE_TRANSPORTER, turn: 0, at: flyingAt(sim, gift.x, gift.z), body: gift,
      remove: () => { delete castle.gift; },
    };
  }
}

/** Raises the height of the map under a target that has moved. As with buildings it is never lowered again. */
export function enterAir(castle: SimCastle, shape: number, x: number, z: number): void {
  raiseSquaresAt(castle.tops, shape, x, z);
}

export function enterGift(castle: SimCastle): void {
  if (castle.gift) enterAir(castle, SHAPE_TRANSPORTER, castle.gift.x, castle.gift.z);
}

/** Damage of a hit on a flying target. The gold of a transporter is lost with it: neither side gets any (0x406220). */
export function strikeAir(sim: Sim, owner: number, slot: number, hitType: number): AirHit {
  const target = [...airTargets(sim)].find((t) => t.owner === owner && t.slot === slot)!;
  const damage = AIR_DAMAGE[hitType] ?? 0;
  target.body.damage += damage;
  const removed = target.body.damage >= AIR_LIMIT;
  if (removed) target.remove();
  return { owner, slot, shape: target.shape, damage, removed };
}
