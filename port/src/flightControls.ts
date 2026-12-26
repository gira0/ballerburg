// The player's zeppelin on the page (P8.3qd; notes/P8.3pg-zeppelin-and-flying-hits.md): pure helpers for the solo page
// (play.ts, web/index.html) and the LAN page (net/lanPlayer.ts, web/lan.html). They turn a key, a button or a point on the
// map into an order, and say what the zeppelin does. The game's own keys steer it in the same steps (0x4075a0).
import type { Aim } from './aim.js';
import type { CollisionTables } from './collision.js';
import { aimBallista, stepHeading } from './cpuAim.js';
import { direction } from './direction.js';
import { arrived, bombCost, flightTarget, type Flight } from './sim/zeppelin.js';
import type { Order } from './sim/orders.js';
import { muzzle, weaponCentre, type SimCastle, type SimWeapon } from './sim/state.js';
import { ELEVATION_RANGE, of } from './sim/tables.js';
import { AIM_STEPS, type AimStep } from './touch.js';

export type SteerOrder = Extract<Order, { k: 'steer' }>;
/** What the player last asked of a zeppelin. */
export type Course = Pick<Flight, 'wantHeading' | 'moving'>;
/** What a player asks of a zeppelin with the keys or buttons: a step of the aim keys, or a world point to fly to. */
export type Turn = AimStep | readonly [number, number];

/** The page counts headings from +z towards +x, a zeppelin from +x towards +z. The same step goes both ways. */
export const pageHeading = (heading: number): number => (0x400 - heading) & 0xfff;

/**
 * Left and right turn it by one step from the way it points now, so that a press repeated while the button is held
 * keeps it turning, and presses that come before the next tick do not add up. Up lets it fly and down stops it.
 * Power means nothing here.
 */
export function stepCourse(slot: number, flight: Pick<Flight, 'heading' | 'wantHeading' | 'moving'>, step: Turn): SteerOrder | undefined {
  if (typeof step !== 'string') return undefined;
  const turn = AIM_STEPS[step].heading;
  if (turn !== undefined) return { k: 'steer', slot, heading: (flight.heading - turn) & 0xfff, go: flight.moving ? 1 : 0 };
  if (step === 'up') return { k: 'steer', slot, heading: flight.wantHeading, go: 1 };
  return step === 'down' ? { k: 'steer', slot, heading: flight.wantHeading, go: 0 } : undefined;
}

/** Flies towards a world point. It goes on past it until the player stops it. */
export function courseTo(slot: number, { pos }: Flight, [x, z]: readonly [number, number]): SteerOrder {
  return { k: 'steer', slot, heading: direction(Math.round(x) - pos[0], pos[2] - Math.round(z)) & 0xfff, go: 1 };
}

/**
 * The courses given on the page that are still on their way to the match. The next step of a held key goes on from there,
 * so that no step is lost.
 */
export class Helm {
  private readonly courses = new Map<number, Course>();

  /** The order for one step, or for a flight to a world point. */
  order(castle: SimCastle, slot: number, to: Turn): SteerOrder | undefined {
    const flight = castle.weapons[slot]?.flight;
    if (!flight) return undefined;
    const queued = this.courses.get(slot);
    let order: SteerOrder | undefined;
    if (typeof to !== 'string') order = courseTo(slot, flight, to);
    // The asked-for course (go or stop, heading) stays while a turn starts from the way the zeppelin points now.
    else order = stepCourse(slot, { ...flight, ...queued }, to);
    if (order && flight.loaded) this.courses.set(slot, { wantHeading: order.heading, moving: order.go === 1 });
    return order;
  }

  /** Call after every tick: forgets the courses that have arrived. */
  settle(castle: SimCastle): void {
    for (const [slot, want] of this.courses) {
      const flight = castle.weapons[slot]?.flight;
      if (!flight?.loaded || (flight.wantHeading === want.wantHeading && flight.moving === want.moving)) this.courses.delete(slot);
    }
  }
}

/** What the Fire button does now. */
export const flightAction = ({ loaded }: Flight): string => (loaded ? 'Drop bomb' : 'Load bomb');

export function flightText(castle: SimCastle, f: Flight): string {
  if (f.loaded) return f.busy ? 'dropping the bomb' : f.moving ? 'bomb on board, flying' : 'bomb on board, hovering';
  if (!arrived(f)) return 'on its way home';
  return f.busy ? 'loading' : `needs a bomb (${bombCost(castle)} gold)`;
}

/** Aim of a ballista at a zeppelin as the computer castles aim it (0x422b45), without their error and without the wind. */
export function aimAtZeppelin(terrain: CollisionTables, castle: SimCastle, w: SimWeapon, f: Flight): Aim {
  const [x, z] = weaponCentre(castle, w);
  const { step, elevation, power } = aimBallista({
    from: [x, muzzle(castle, w)[1], z], target: flightTarget(terrain, f), drift: 0, limits: of(ELEVATION_RANGE, w.type),
    error: { along: 100, across: 100, turn: 0 }, mode: castle.start.type,
  });
  return { heading: stepHeading(step, castle.start.type), elevation: elevation * 11, power };
}
