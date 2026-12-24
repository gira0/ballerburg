// What a shot does where it comes down (P8.3pa, P8.5eg; notes/P8.3pa-shot-impacts.md):
//   strikeBuildings  0x402b40  the nearest building face on a step of a ball
//   applyImpact      0x403820  the damage of the hit itself and of the blast around it
//   behindWall       0x4048f0  walls, towers and gates between the impact and a building take the blast
// The game finds buildings through a map of 64 x 64 squares that lists the buildings touching each square. Here the
// lists come from the castles; only the height kept per square is state. Checked against the original functions in an
// emulator (tools_src/impact_vectors.py).

import { gridWindow, pickPlayer, type PlayerBox } from '../areaWalk.js';
import { CASTLE_CELL, type CastleStart } from '../castles.js';
import { CELL, FLAG_HIT, s16, type ShotRecord, type WalkSegment } from '../collision.js';
import { blastDamage } from '../cpuPlanner.js';
import { directDamage } from '../damage.js';
import { GRID_COLS, GRID_EMPTY, GRID_ROWS, damageCell, type RemovalEvent } from '../removal.js';
import { buildingCost } from '../economy.js';
import { cdiv, type Vec3 } from '../shotPhysics.js';
import { sandGold } from '../spells.js';
import { SHAPE_TRANSPORTER, TYPE_TRANSPORTER, airTargets, strikeAir, type AirHit } from './airTargets.js';
import { BUILDING_TYPES, type Face, type Plane } from './faces.js';
import { countDamage, countHit } from './tally.js';
import { LAST_BLOCK, TILE_RESERVED, cellCentre, type LandedHit, type Sim, type SimCastle, type SimCell } from './state.js';

/** A cell of a castle. */
export interface CellRef { readonly owner: number; readonly cell: number }

/** What a shot of its own passes: the building below the weapon, or the flying weapon itself (0x4fe164). */
export type Under = { readonly owner: number; readonly cell?: number; readonly slot?: number };

/** Bit 29 of a hit flag: a building was struck, and the rest is its id. */
export const FLAG_BUILDING = 0x20000000;
/** Id of a cell in the game's map: class 0x100000, owner in bits 16 and 17, cell index below. Class 0 is a flying weapon. */
const ID_CLASS = 0x100000, CLASS_MASK = 0xf00000;
const cellId = ({ owner, cell }: CellRef): number => ID_CLASS | (owner << 16) | cell;

/** The building that a hit flag names. */
export const struckCell = (flag: number): CellRef | undefined =>
  ((flag & FLAG_BUILDING) !== 0 && (flag & CLASS_MASK) === ID_CLASS ? { owner: (flag >> 16) & 3, cell: flag & 0xffff } : undefined);

/** The flying target that a hit flag names (airTargets.ts). */
export const struckAir = (flag: number): { owner: number; slot: number } | undefined =>
  ((flag & FLAG_BUILDING) !== 0 && (flag & CLASS_MASK) === 0 ? { owner: (flag >> 16) & 3, slot: flag & 0xffff } : undefined);

/** Height of a building per type 0..0x21, for the height of a square and the aim point of a blast: word 0 of the
 * 18-byte records at 0x518238. The faces of a few types are higher. */
export const BUILDING_TOP = [
  865, 865, 865, 865, 865, 865, 1120, 1120, 1120, 1120, 1120, 1120, 1280, 1690, 1290, 1690, 100, 250, 310, 310, 360, 400,
  390, 0, 270, 920, 400, 1110, 490, 1030, 5114, 360, 360, 5114,
] as const;
/** Half width of a building per type, for the squares that it touches: words 1..8 of the same records are equal. */
export const BUILDING_REACH = [
  150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 150, 290, 290, 150, 400, 260, 260, 260, 260,
  260, 0, 260, 520, 260, 520, 260, 520, 520, 400, 400, 520,
] as const;

/** Reach of the blast per hit type (0..0x18): word at 0x5356f0 + 10 * t. */
export const BLAST_RADIUS = [
  1024, 153, 1024, 384, 1024, 0, 0, 0, 0, 0, 384, 320, 640, 640, 0, 1536, 640, 0, 1536, 0, 1536, 1224, 1536, 1536, 1152,
] as const;
/** Damage at the centre of the blast per hit type: byte at 0x5356f8 + 10 * t. */
export const BLAST_DAMAGE = [
  10, 4, 10, 4, 10, 0, 0, 0, 0, 0, 4, 12, 20, 20, 1, 48, 20, 1, 48, 0, 48, 10, 32, 60, 28,
] as const;
/** Research bit of 0x237f42c that halves the damage of a blast. */
export const RESEARCH_BLAST = 0x20;
/** Distance from a castle's box at which a blast still counts for it. */
const BLAST_MARGIN = 2000;

// ---- the map ----

const WORLD_EDGE = 0x8000;
const MAP_SIDE = 64;
const square = (x: number, z: number): number => ((z + WORLD_EDGE) >> 10) * MAP_SIDE + ((x + WORLD_EDGE) >> 10);

/** Squares that a building of a type touches (0x402f30): its own, and a neighbour that it reaches into. */
function squaresOf(type: number, x: number, z: number): number[] {
  const reach = BUILDING_REACH[type]!;
  const side = (v: number): number => {
    const local = v & (CELL - 1);
    if (local < reach) return v - reach >= -WORLD_EDGE ? -1 : 0;
    return local + reach >= CELL && v + reach < 0x7c00 ? 1 : 0;
  };
  const own = square(x, z), dx = side(x), dz = side(z) * MAP_SIDE;
  return [own, ...(dx ? [own + dx] : []), ...(dz ? [own + dz] : []), ...(dx && dz ? [own + dx + dz] : [])];
}

/**
 * Enters a building in the map by its shape (0x402f30): it becomes the newest one, and the height of its squares goes up
 * to its own. The game never lowers that height again.
 */
export function enterMap(castle: SimCastle, index: number): void {
  const { tops } = castle;
  const cell = castle.cells[index]!;
  castle.mapOrder = [index, ...castle.mapOrder.filter((i) => i !== index && castle.cells[i] !== undefined)];
  raiseSquaresAt(tops, cell.shape.type, ...cellCentre(cell));
}

/** Raises the height of the squares under a shape with its centre at (x, z). */
export function raiseSquaresAt(tops: Record<number, number>, shape: number, x: number, z: number): void {
  for (const s of squaresOf(shape, x, z)) tops[s] = Math.max(tops[s] ?? 0, BUILDING_TOP[shape]!);
}

export interface Placed extends CellRef { castle: SimCastle; building: SimCell; x: number; z: number }

/** Buildings that touch a square, newest first. One that falls while the caller goes through them is left out. */
export function* buildingsOn(sim: Sim, at: number): Generator<Placed> {
  const column = at % MAP_SIDE, row = Math.floor(at / MAP_SIDE);
  for (const [owner, castle] of sim.castles.entries()) {
    if (castle.tops[at] === undefined) continue;
    for (const cell of castle.mapOrder) {
      const building = castle.cells[cell];
      if (building === undefined) continue;
      const x = building.x + building.size / 2, z = building.z + building.size / 2;
      // It reaches no farther than the next square. This only saves time: most buildings are far away.
      if (Math.abs(((x + WORLD_EDGE) >> 10) - column) > 1 || Math.abs(((z + WORLD_EDGE) >> 10) - row) > 1) continue;
      if (squaresOf(building.shape.type, x, z).includes(at)) yield { owner, cell, castle, building, x, z };
    }
  }
}

/** Box of a castle in world units, limits included (0x237f47c, written by 0x480a40). */
export function castleBox({ col, row, type }: CastleStart): PlayerBox {
  const x = col * CELL, z = -row * CELL;
  const long = GRID_ROWS * CASTLE_CELL, short = GRID_COLS * CASTLE_CELL;
  switch (type) {
    // One unit wider than the others, as in the game.
    case 0: return { xmin: x, xmax: x + long, ymin: z - short, ymax: z - 1 };
    case 1: return { xmin: x - short, xmax: x - 1, ymin: z - long, ymax: z - 1 };
    case 2: return { xmin: x - long, xmax: x - 1, ymin: z, ymax: z + short - 1 };
    default: return { xmin: x, xmax: x + short - 1, ymin: z, ymax: z + long - 1 };
  }
}

/**
 * Buildings near a point in the order of the game's walks (0x403820, 0x405670): the first castle whose box is within
 * `margin` of the point, the squares of its box within `reach`, column by column. A building comes once per square that
 * it touches, so up to four times.
 */
export function* buildingsNear(sim: Sim, x: number, z: number, reach: number, margin: number): Generator<Placed> {
  const boxes = sim.castles.map((c) => castleBox(c.start));
  const near = boxes[pickPlayer(x, z, boxes, margin)];
  if (near === undefined) return;
  const { gx0, gx1, gy0, gy1 } = gridWindow(near, x, z, reach);
  for (let gx = gx0; gx < gx1; gx++) {
    for (let gy = gy0; gy < gy1; gy++) {
      yield* buildingsOn(sim, gy * MAP_SIDE + gx);
    }
  }
}

// ---- faces ----

const side = ([nx, ny, nz, d]: Plane, [x, y, z]: Vec3): number => (nx * x + ny * y + nz * z + d) | 0;
const distance2 = ([x, y, z]: Vec3, [u, v, w]: Vec3): number =>
  (Math.imul(x - u, x - u) + Math.imul(y - v, y - v) + Math.imul(z - w, z - w)) | 0;

/** Moves the hit in `rec` to the nearest of the `faces` around `centre` that the step crosses. */
function strikeFaces(rec: ShotRecord, { from, to }: WalkSegment, faces: readonly Face[], centre: Vec3, flag: number): void {
  const local = (p: Vec3): Vec3 => [p[0] - centre[0], p[1] - centre[1], p[2] - centre[2]];
  const a = local(from), b = local(to);
  for (const { plane, edges } of faces) {
    const before = side(plane, a) >> 14, after = side(plane, b) >> 14;
    if ((before ^ after) >= 0) continue;
    const cut = (i: 0 | 1 | 2): number => cdiv(Math.imul(before, to[i] - from[i]), before - after) + a[i];
    const point: Vec3 = [cut(0), cut(1), cut(2)];
    if (edges.some((edge) => side(edge, point) > 0)) continue;
    const hit: Vec3 = [point[0] + centre[0], point[1] + centre[1], point[2] + centre[2]];
    if (rec.flag !== 0 && distance2(rec.hit, from) <= distance2(hit, from)) continue;
    rec.flag = flag;
    rec.hit = [s16(hit[0]), s16(hit[1]), s16(hit[2])];
  }
}

/**
 * Tests one step of a ball against the faces of the buildings on the square where the step starts, and moves the hit
 * in `rec` to the nearest one. `under` is the building below the weapon that fired: its own shots pass it.
 */
export function strikeBuildings(sim: Sim, rec: ShotRecord, step: WalkSegment, under: Under): void {
  const { from, to } = step;
  const faces = sim.inputs.shots.faces;
  const at = square(from[0], from[2]);
  const top = Math.max(0, ...sim.castles.map((c) => c.tops[at] ?? 0));
  if (faces === undefined || top === 0 || (from[1] <= step.fromSurface - top && to[1] <= step.toSurface - top)) return;
  for (const { owner, slot, shape, turn, at: centre } of airTargets(sim)) {
    if ((owner === under.owner && slot === under.slot) || !squaresOf(shape, centre[0], centre[2]).includes(at)) continue;
    strikeFaces(rec, step, faces(shape, turn, 0xff), centre, FLAG_BUILDING | (owner << 16) | slot);
  }
  for (const { owner, cell, castle, building, x, z } of buildingsOn(sim, at)) {
    if (building.shape.type >= BUILDING_TYPES || (owner === under.owner && cell === under.cell)) continue;
    strikeFaces(rec, step, faces(building.shape.type, building.shape.turn, building.durability), [x, castle.ground, z],
      FLAG_BUILDING | cellId({ owner, cell }));
  }
}

// ---- damage ----

export interface ImpactResult {
  /** The building that the shot struck. */
  hit?: LandedHit;
  /** The flying target that the shot struck. */
  air?: AirHit;
  /** Buildings that the blast damaged. */
  blast: LandedHit[];
}

/** Damages a building by the rules of its registered or present type and says what happened to it. */
function damageBuilding(
  sim: Sim, { owner, cell }: CellRef, damage: number, type: number, removals: RemovalEvent[],
): LandedHit {
  const { cells } = sim.castles[owner]!;
  const before = cells[cell]!;
  const { x, z, size, durability } = before;
  countDamage(sim, type, Math.min(damage, durability));
  removals.push(...damageCell(sim, owner, cell, damage, type));
  const removed = cells[cell] !== before;
  return { target: owner, type: before.type, x, z, size, damage: removed ? durability : durability - before.durability, removed, before: durability };
}

/** Damage at a place in a castle that goes down over time or with a blast: by the type the building was ordered as. */
export const damagePlaced = (sim: Sim, placed: Placed, damage: number, removals: RemovalEvent[]): LandedHit =>
  damageBuilding(sim, placed, damage, placed.building.shape.type, removals);

/** Gold for damage to a castle under Magischer Sand, paid before the damage is applied (0x4038f6, 0x4043ba). */
function sandShare(sim: Sim, shooter: number | undefined, victim: number, type: number, damage: number): void {
  if (shooter === undefined) return;
  const { players } = sim.magic;
  sim.castles[shooter]!.wealth.gold += sandGold(players[shooter]!, players[victim]!, buildingCost(type) ?? 0, type, damage);
}

/**
 * Damage of a hit with flag `flag` (see collision.ts and FLAG_BUILDING) at `at`. `removals` gets what falls, `shooter` the
 * gold of the Magischer Sand.
 */
export function applyImpact(
  sim: Sim, flag: number, at: Vec3, hitType: number, removals: RemovalEvent[], shooter?: number,
): ImpactResult {
  const result: ImpactResult = { blast: [] };
  const flying = struckAir(flag);
  // It takes all of the hit: no blast, and the statistics do not count it (0x403fcf..0x404010).
  if (flying) {
    const { owner, slot } = flying;
    const air = strikeAir(sim, owner, slot, hitType);
    // Sound and speech treat a transporter as a weapon that is lost (0x403ffa).
    if (air.removed && air.shape === SHAPE_TRANSPORTER) removals.push({ kind: 'weapon', owner, slot, type: TYPE_TRANSPORTER, left: sim.castles[owner]!.liveWeapons });
    return { blast: [], air };
  }
  const struck = struckCell(flag);
  if (struck) {
    countHit(sim);
    const { type } = sim.castles[struck.owner]!.cells[struck.cell]!;
    sandShare(sim, shooter, struck.owner, type, directDamage(hitType));
    result.hit = damageBuilding(sim, struck, directDamage(hitType), type, removals);
  }
  const radius = BLAST_RADIUS[hitType]!;
  // Nothing happens around a hit on water or outside of the world.
  if (radius === 0 || (flag & (FLAG_HIT | FLAG_BUILDING)) === 0) return result;
  const [x, y, z] = at;
  // One damage per building. One that was out of sight is tried again in its next square: the wall may be gone by then.
  const done = new Set(struck ? [cellId(struck)] : []);
  for (const placed of buildingsNear(sim, x, z, radius, BLAST_MARGIN)) {
    const { castle, building } = placed;
    if (done.has(cellId(placed))) continue;
    const middle = castle.ground - (BUILDING_TOP[building.shape.type]! >> 1);
    const distance = Math.floor(Math.sqrt((placed.x - x) ** 2 + (middle - y) ** 2 + (placed.z - z) ** 2));
    if (distance >= radius || behindWall(castle, at, [placed.x, placed.z])) continue;
    done.add(cellId(placed));
    const full = BLAST_DAMAGE[hitType]!;
    const { level, cpu: { alarm } } = castle;
    let damage = blastDamage({ level, alarm }, building.shape.type, full - cdiv(full * distance, radius));
    if ((castle.research & RESEARCH_BLAST) !== 0) damage >>= 1;
    sandShare(sim, shooter, placed.owner, building.shape.type, damage);
    result.blast.push(damagePlaced(sim, placed, damage, removals));
  }
  return result;
}

// ---- line of sight ----

/** A point outside of the castle's box moves along the line to `to` onto the box. */
function clampToBox(box: PlayerBox, [x, , z]: Vec3, [tx, tz]: readonly [number, number]): [number, number] {
  let px = x, pz = z;
  const ex = px < box.xmin ? box.xmin : px > box.xmax ? box.xmax : px;
  if (ex !== px) {
    if (px !== tx) pz += cdiv((ex - px) * (tz - pz), tx - px);
    px = ex;
  }
  const ez = pz < box.ymin ? box.ymin : pz > box.ymax ? box.ymax : pz;
  if (ez !== pz) {
    if (pz !== tz) px += cdiv((ez - pz) * (tx - px), tz - pz);
    pz = ez;
  }
  return [px, pz];
}

/** World point on the castle's grid, 256 units per tile: row direction first (the inverse of castleGridToWorld). */
function toGrid({ col, row, type }: CastleStart, [x, z]: readonly [number, number]): [number, number] {
  const u = x - col * CELL, v = z + row * CELL;
  switch (type) {
    case 0: return [u, -v];
    case 1: return [-v, -u];
    case 2: return [-u, v];
    default: return [v, u];
  }
}

/** True when a wall, tower or gate of the castle stands on the line from an impact to a building (not on its end). */
export function behindWall(castle: SimCastle, from: Vec3, to: readonly [number, number]): boolean {
  const p = toGrid(castle.start, clampToBox(castleBox(castle.start), from, to)), q = toGrid(castle.start, to);
  const blocked = (tile: readonly [number, number]): boolean => {
    // A box is one unit too wide on two sides. The game then reads on into the grid of weapons and ruins behind the one of
    // cells, and takes the entry there for a cell. The record of a cell that is gone counts as type 0, a wall.
    const i = tile[0] * GRID_COLS + tile[1];
    const cell = i < castle.cellGrid.length ? castle.cellGrid[i]! : castle.weaponGrid[i - castle.cellGrid.length] ?? GRID_EMPTY;
    return cell < TILE_RESERVED && (castle.cells[cell]?.type ?? 0) <= LAST_BLOCK;
  };
  // The walk takes one tile per step along the longer axis m; the error term counts the way along the other axis n.
  const m = Math.abs(q[0] - p[0]) >= Math.abs(q[1] - p[1]) ? 0 : 1, n = m === 0 ? 1 : 0;
  const length = Math.abs(q[m] - p[m]);
  const along = q[m] < p[m] ? -1 : 1, across = q[n] < p[n] ? -1 : 1;
  const tile: [number, number] = [p[0] >> 8, p[1] >> 8], last = [q[0] >> 8, q[1] >> 8] as const;
  const arrived = (): boolean => tile[0] === last[0] && tile[1] === last[1];
  const passed = along > 0 ? p[m] & 0xff : 0x100 - (p[m] & 0xff);
  if (passed < 0x80 && blocked(tile)) return true;
  if (length === 0) return false;
  const slope = cdiv((q[n] - p[n]) * 0x100, length);
  let error = (p[n] & 0xff) - cdiv(passed * (q[n] - p[n]), length);
  while ((last[m] - tile[m]) * along >= 0 && (last[n] - tile[n]) * across >= 0) {
    error += slope;
    if (across > 0 ? error > 0xff : error < 0) {
      tile[n] += across;
      if (arrived()) return false;
      if (blocked(tile)) return true;
      error &= 0xff;
    }
    tile[m] += along;
    if (arrived()) return false;
    if (blocked(tile)) return true;
  }
  return false;
}
