// The zeppelin in a match (P8.3qd, P8.3pg; notes/P8.3pg-zeppelin-and-flying-hits.md), type 0x34:
//   newFlight      0x4088c0  a new one hovers over the grid corner of its palace
//   tickFlight     0x414445  one tick of its way, in the frame pass 0x414010
//   steer          0x40a230  a person turns it, starts and stops it
//   flightRefusal, orderFlight  0x4241f0  loading a bomb, and dropping it
//   launchFlight   0x407a80  the tick after: the bomb is on board, or falls
//   bombAway       0x40a2c0  the zeppelin flies home once its bomb falls
// The target of a computer's zeppelin comes from assignTargets (cpuTargets.ts, 0x4202d0).
// Checked against the original functions in an emulator (tools_src/zeppelin_vectors.py).
// It stands on no tile, and only the bolts of the two ballistas harm it (airTargets.ts).

import { castleGridToWorld } from '../castles.js';
import { surfaceAt, type CollisionTables } from '../collision.js';
import { direction } from '../direction.js';
import { footprint } from '../removal.js';
import { SINE, isqrt, s16, type ShotTables, type Vec3 } from '../shotPhysics.js';
import type { Ball } from './balls.js';
import { SHAPE_ZEPPELIN, enterAir } from './airTargets.js';
import { spendable, type Refusal } from './orders.js';
import { TYPE_PALACE, TYPE_POWDER_MILL, count, isComputer, type Sim, type SimCastle, type SimWeapon } from './state.js';
import { FIRST_WEAPON, SHOT_COST, of } from './tables.js';
import { countShot } from './tally.js';
import { attackDelayed } from './truce.js';

export const TYPE_ZEPPELIN = 0x34;
/** The bomb's hit type 0x17 as a weapon id, like the balls of a rocket (balls.ts). */
export const TYPE_BOMB = FIRST_WEAPON + 0x17;

/** Height above the ground (y grows downwards), and world units per tick. */
const ALTITUDE = 0xe00;
const SPEED = 0x28;
/** Turn per tick, 1/4096 turns. */
const TURN = 0x10;
/** It has arrived this close to its goal, on both axes. */
const ARRIVED = 0x96;
/** A computer castle drops the bomb this close to its goal. */
const DROP_DISTANCE = 0x100;
/** Ticks that a ballista aims ahead. */
const LEAD = 16;
/** Start of the bomb below the zeppelin, and its first speed. */
const BOMB_BELOW = 200;
const BOMB_SPEED = 0x28;

/** x of a goal that is none. The game does not look for it without a bomb, and then flies to this x. */
export const NO_GOAL = 0x7fff;

/** What the game keeps of a zeppelin in place of the aim of other weapons (record 0x237ff00). */
export interface Flight {
  pos: Vec3;
  /** Position one tick before. */
  prev: Vec3;
  /** Heading and wanted heading, 1/4096 turns: 0 is +x, 0x400 is +z. */
  heading: number;
  wantHeading: number;
  /** Quarter turns of its shape on the map. They follow the heading only while it moves. */
  turn: number;
  /** Where it flies on its own, x and z: to its target, or home without a bomb. With NO_GOAL as x a bomber goes straight on. */
  goal: readonly [number, number];
  /** Grid corner of its palace. */
  readonly home: readonly [number, number];
  /** Flags 0x1000, 0x2000, 0x4000 and 0x8000 of word +6. */
  loaded: boolean;
  moving: boolean;
  busy: boolean;
  /** A computer's zeppelin has dropped its bomb and takes no new target before it is home. */
  returning: boolean;
  /** Damage from bolts so far. */
  damage: number;
}

/** A zeppelin as its castle gets it. */
export function newFlight(castle: SimCastle, terrain: CollisionTables): Flight {
  const index = castle.cellOrder.find((i) => castle.cells[i]?.type === TYPE_PALACE);
  const palace = index === undefined ? undefined : castle.cells[index]!;
  // The grid corner of the palace, not its middle.
  const [x, z] = castleGridToWorld(castle.start, palace?.b ?? 0, palace?.c ?? 0);
  const pos: Vec3 = [x, flightHeight(terrain, x, z), z];
  const flight: Flight = {
    pos, prev: pos, heading: 0, wantHeading: 0, turn: castle.start.type, goal: [x, z], home: [palace?.b ?? 0, palace?.c ?? 0],
    loaded: false, moving: false, busy: false, returning: false, damage: 0,
  };
  enterAir(castle, SHAPE_ZEPPELIN, x, z);
  return flight;
}

/** x and z after `ticks` ticks straight on, without the edge of the world. */
export function flightAhead({ pos, heading }: Flight, ticks: number): [number, number] {
  // One rounding, however many ticks.
  const way = (angle: number): number => (SINE[angle & 0xfff]! * SPEED * ticks) >> 12;
  return [pos[0] + way(heading + 0x400), pos[2] + way(heading)];
}

/** Height at which it flies over a point. */
export const flightHeight = (terrain: CollisionTables, x: number, z: number): number => s16(surfaceAt(terrain, x, z) - ALTITUDE);

/** Close enough to its goal to stop there. */
export const arrived = ({ pos, goal }: Flight): boolean =>
  Math.abs(goal[0] - pos[0]) <= ARRIVED && Math.abs(goal[1] - pos[2]) <= ARRIVED;

/** The point a ballista aims at: 16 ticks ahead of a zeppelin that moves (0x422b45). */
export function flightTarget(terrain: CollisionTables, f: Flight): Vec3 {
  if (f.pos[0] === f.prev[0] && f.pos[2] === f.prev[2]) return f.pos;
  const [x, z] = flightAhead(f, LEAD);
  return [x, flightHeight(terrain, x, z), z];
}

/** One tick of a zeppelin (0x414445..0x41484e). */
export function tickFlight(sim: Sim, castle: SimCastle, w: SimWeapon, f: Flight): void {
  f.prev = f.pos;
  // These words of the record name the target of other weapons, and the choice of targets reads them here as well.
  w.target = f.prev[1] & 0xffff;
  w.lastTarget = f.prev[2] & 0xffff;
  if (!f.loaded || f.goal[0] !== NO_GOAL) {
    if (arrived(f)) {
      f.moving = f.busy = f.returning = false;
    } else {
      f.wantHeading = direction(f.goal[0] - f.pos[0], f.pos[2] - f.goal[1]) & 0xfff;
      if (f.heading === f.wantHeading) {
        f.busy = false;
        f.moving = true;
      }
    }
  }
  if (f.moving) {
    const [ax, az] = flightAhead(f, 1);
    const x = Math.min(0x7ffe, Math.max(-0x8000, ax)), z = Math.min(0x7fff, Math.max(-0x8000, az));
    f.pos = [x, flightHeight(sim.inputs.terrain, x, z), z];
    f.turn = f.heading >> 10;
    enterAir(castle, SHAPE_ZEPPELIN, x, z);
  }
  // The shorter way round; half a turn goes straight through the numbers.
  const way = f.wantHeading - f.heading, far = Math.abs(way);
  if (far < TURN || far > 0x1000 - TURN) f.heading = f.wantHeading;
  else f.heading = (f.heading + (far <= 0x800 ? Math.sign(way) : -Math.sign(way)) * TURN) & 0xfff;
}

/** A person's order arrives: it only counts with a bomb on board. */
export function steer(f: Flight, heading: number, go: boolean): void {
  if (!f.loaded) return;
  f.wantHeading = heading;
  f.moving = go;
}

/** Gold for a bomb. In Action it is not free, unlike the shots. */
export function bombCost(castle: SimCastle): number {
  const cost = of(SHOT_COST, TYPE_ZEPPELIN);
  return count(castle, TYPE_POWDER_MILL) === 0 ? Math.trunc((cost * 15) / 10) : cost;
}

/** What keeps a zeppelin from taking a bomb on board now, or from dropping it. */
export function flightRefusal(sim: Sim, owner: number, f: Flight): Refusal | undefined {
  const castle = sim.castles[owner]!;
  const computer = isComputer(castle);
  if (f.busy && computer) return 'flying';
  if (!f.loaded && !f.returning) {
    if (bombCost(castle) > spendable(castle)) return 'gold';
    if (attackDelayed(sim, owner)) return 'too early';
    return f.busy || f.moving ? 'flying' : undefined;
  }
  if (attackDelayed(sim, owner)) return 'too early';
  if (!computer) return undefined;
  const dx = f.pos[0] - f.goal[0], dz = f.pos[2] - f.goal[1];
  return isqrt((dx * dx + dz * dz) >>> 0) > DROP_DISTANCE ? 'flying' : undefined;
}

/** Pays for a bomb or gives the order to drop it. The launch itself comes on the next tick (launchFlight). */
export function orderFlight(sim: Sim, owner: number, f: Flight): void {
  const castle = sim.castles[owner]!;
  if (!f.loaded && !f.returning) {
    // From the castle's gold, not from the pots of a computer.
    const cost = bombCost(castle);
    castle.wealth.gold -= cost;
    sim.tally.castles[owner]!.ammunition += cost;
  } else {
    countShot(sim, owner, TYPE_ZEPPELIN, 0);
    if (isComputer(castle)) {
      // Close to home on the way back the game does this once more. That launch then brings a bomb on board for nothing, and
      // the zeppelin flies straight on with it (notes/P8.3pg-zeppelin-and-flying-hits.md).
      f.returning = true;
      dropGoal(f);
    }
  }
  f.busy = true;
}

function dropGoal(f: Flight): void {
  f.goal = [NO_GOAL, f.goal[1]];
}

/** The launch: a bomb that falls, or undefined when the zeppelin takes one on board. */
export function launchFlight(f: Flight, shots: ShotTables): Ball | undefined {
  if (!f.loaded) return undefined;
  f.busy = true;
  return bombOf(f, shots);
}

/** The bomb of a zeppelin where it leaves it. */
export function bombOf({ pos: [x, y, z] }: Pick<Flight, 'pos'>, shots: ShotTables): Ball {
  return { type: TYPE_BOMB, pos: [x, y + BOMB_BELOW, z], vel: [0, BOMB_SPEED, 0], drag: { ...shots.drag(TYPE_BOMB) } };
}

/** The bomb is on board: a person steers from now on, and a computer castle chooses the target. */
export function bombOnBoard(f: Flight): void {
  dropGoal(f);
  f.busy = false;
  f.loaded = true;
}

/** The bomb falls and the zeppelin turns home. */
export function bombAway(castle: SimCastle, f: Flight): void {
  f.loaded = f.moving = false;
  // The record of a fallen palace counts as a wall, with one tile.
  const half = (count(castle, TYPE_PALACE) > 0 ? footprint(TYPE_PALACE) : 1) / 2;
  f.goal = castleGridToWorld(castle.start, f.home[0] + half, f.home[1] + half);
}
