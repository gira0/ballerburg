// A scripted player that plays a level to win it (P8.5j; notes/P8.5j-scripted-player.md). It only gives orders that a
// person can give on the page, through the same functions, and thinks once a second:
//   shoot    every loaded weapon where the predicted shot does the most harm. A building counts by its price, and more
//            when the level's goals name it, when it is a mason (without one a computer castle neither repairs nor builds)
//            or a farm (with fewer than three it does not fire)
//   fly      sends each zeppelin with a bomb over the building where the bomb does the most harm, and drops it there
//   magic    learns what the magician can learn; shields when it is shot at, attacks when there is gold to spare
//   keep     tax and repairs
//   grow     what the goals ask for, then farms, weapons, and the research that raises the weapon limit
// The prediction flies the ball without its random turn over the terrain and through the buildings, and changes nothing.

import type { Aim } from '../src/aim.js';
import { WALD2_RESEARCH_BIT } from '../src/campaign/goals.js';
import type { LevelRecord } from '../src/campaign/levelRecord.js';
import { CELL, FLAG_OUT_OF_WORLD, collide, type ShotRecord, type WalkSegment } from '../src/collision.js';
import { headingStep } from '../src/cpuAim.js';
import { courseTo } from '../src/flightControls.js';
import { FIRST_RESEARCH, RESEARCH_COST } from '../src/cpuPlannerTables.js';
import { directDamage, fullDurability } from '../src/damage.js';
import {
  HUMAN, buy, castleOf, dismissWeapon, fireWeapon, giveGold, isOver, orderFor, place, repairCell, setAutoRepair, setTax, steerZeppelin, weaponsOf,
  type Game,
} from '../src/play.js';
import { GRID_COLS, GRID_ROWS, type CastleWeapon } from '../src/removal.js';
import type { Vec3 } from '../src/shotPhysics.js';
import { movePredicted, straightBall, type Ball } from '../src/sim/balls.js';
import { TYPE_WINDMILL, allowed, levelNow } from '../src/sim/economy.js';
import {
  BLAST_DAMAGE, BLAST_RADIUS, BUILDING_TOP, RESEARCH_BLAST, behindWall, buildingsNear, castleBox, strikeBuildings, struckCell,
  type Under,
} from '../src/sim/impacts.js';
import { learnRefusal } from '../src/sim/magic.js';
import { fits, price, shotCost, spendable } from '../src/sim/orders.js';
import { readyFor, unlocked } from '../src/sim/researchMenu.js';
import {
  TYPE_FARM, TYPE_PALACE, TYPE_POWDER_MILL, TYPE_TREASURY, barrel, count, muzzle, weaponCentre,
  type SimCastle, type SimCell, type SimEvent, type SimWeapon,
} from '../src/sim/state.js';
import { BALLS, BLOCK_TOP, ELEVATION_RANGE, FIRST_WEAPON, RELOAD, SPREAD, isWeapon, of } from '../src/sim/tables.js';
import { windAt } from '../src/sim/wind.js';
import { TYPE_BOMB, TYPE_ZEPPELIN, bombCost, bombOf, flightHeight, type Flight } from '../src/sim/zeppelin.js';
import { MAGIC_TOWER, READY, SPELL } from '../src/spells.js';

const SECOND = 16;
const MASON = 0x14, SMITHY = 0x16, INVENTOR = 0x1a;
const FARMS_TO_FIRE = 3;
/** Weapons that shoot at castles. The two Ballistas are for flying targets, and the zeppelin has its own way (fly). */
const WEAPONS = [0x22, 0x23, 0x24, 0x25, 0x26, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33] as const;
/** Weapon limit, Langer Fritz (it turns Katapulte that stand into better ones), Doppelkanone, the queens' weapons, the rest. */
const LEARN_ZEPPELIN = 0x5a;
/** The Doppelkanone and the two big guns that follow it, with the weapons they lead to. */
const SIEGE_RESEARCH = [0x5d, 0x69, 0x68] as const, SIEGE_GUNS = [0x31, 0x32] as const;
const RESEARCH = [0x6a, 0x64, 0x5d, 0x69, 0x68, 0x67, 0x6b, 0x6c, 0x5c, 0x6d] as const;
/** Headings of a weapon in a full turn, how many beside an aim its random turn can reach, and how far a fan of aims passes a castle. */
const HEADINGS = 720, SPREAD_STEPS = 2, MARGIN = 1024;
/** Height over the ground above which no shot meets a building (y grows downwards). */
const TOP = Math.max(...BUILDING_TOP.slice(0, 0x1e));
/** Places looked at for a new weapon, among the towers and among all. */
const PLACES = 4;
/** Shots over which the price of a weapon is spread, and how long a choice holds while the castle saves for it. */
const LIFE = 15, CHOICE_TICKS = 640;
/** A zeppelin drops its bomb this close to its point; closer than NEAR it keeps its course, because it cannot turn that sharply. */
const OVER = 60, NEAR = 1700;
/** Durability at which the palace of an enemy that must live is left alone. */
const SPARE = 90;

/** A weapon, or a place for one. */
type Mount = CastleWeapon;
interface Hit { owner: number; cell: number; damage: number }
/** Flights by weapon, place and aim. Several players on the same level can share them. */
export type Flights = Map<string, Path>;
interface Path { steps: WalkSegment[]; flag: number; hit: Vec3; hits?: readonly Hit[]; seen?: string }

/** How the player goes about it. The missions differ so much that no single way wins them all. */
export interface Style {
  /** Weapons bought before anything else. */
  opening: number;
  /** Farms wanted before the castle spends on magic and research. */
  farms: number;
  /** With fewer farms than this the castle holds its fire and saves for the next one. */
  hold: number;
  /** Least worth of the damage of a shot as a share of its price, before the farms stand and after. */
  thrift: readonly [early: number, late: number];
  /** How much more an enemy's farms, weapons, masons, and what the goals name count than their price. */
  farm: number;
  weapon: number;
  mason: number;
  goal: number;
  /** Gold that a second of reloading is worth when a weapon is chosen. High where the level allows few weapons. */
  hurry: number;
  /** At the weapon limit a weak weapon makes room for one this many times as good; 0 keeps them all. */
  swap: number;
  /** The palace is repaired once this share of it is missing. */
  palace: number;
  /** Hundreds of gold that the Steinmetz leaves when he repairs by himself. With little he takes what a weapon would cost. */
  keep: number;
  /** Gold kept for the palace while it is damaged. */
  reserve: number;
  /** What the magician is for. Blitz takes a weapon from an enemy that has few. */
  magic: 'none' | 'shields' | 'attack' | 'blitz';
  research: boolean;
  /** Zeppelins wanted where the level allows them, with their research. Where nothing else can hit a castle, all weapons are zeppelins. */
  zeppelins: number;
  /** Researches the big weapon of its queen once at most one enemy gun is left, and then puts guns in the place of the zeppelins. */
  siege: boolean;
}
export const STYLE: Style = {
  opening: 3, farms: 5, hold: 3, thrift: [1.5, 0.5], farm: 4, weapon: 3, mason: 3, goal: 3, hurry: 0, swap: 0, palace: 0.5, keep: 5, reserve: 0, magic: 'shields', research: true,
  zeppelins: 0, siege: false,
};

export class ScriptedPlayer {
  private readonly style: Style;
  /** Aims at a castle and their flights by weapon and place, kept while no wind blows. */
  private readonly fans = new Map<string, (Aim | undefined)[][]>();
  private pathsAt = -1;
  private shapes = '';
  private chosen: Mount | undefined;
  private chosenUntil = 0;
  /** Where each zeppelin with a bomb on board is going, and how far that was a tick ago. */
  private readonly trips = new Map<number, { goal: readonly [number, number]; far: number }>();
  private readonly boxes: ReturnType<typeof castleBox>[];
  /** Damage done to enemies, and shots, for the report. */
  damage = 0;
  shots = 0;

  constructor(private readonly g: Game, style: Partial<Style> = {}, private readonly paths: Flights = new Map()) {
    this.style = { ...STYLE, ...style };
    this.boxes = g.match.sim.castles.map((c) => castleBox(c.start));
  }

  private get me(): SimCastle { return castleOf(this.g, HUMAN); }
  private get rec(): LevelRecord { return levelNow(this.g.match.sim)!; }

  /** To be called for every event of the match. */
  event(e: SimEvent): void {
    if (e.kind === 'launch' && e.side === HUMAN) this.shots += 1;
    if (e.kind !== 'landed' || e.side !== HUMAN) return;
    const { castles } = this.g.match.sim;
    for (const h of [...(e.hit ? [e.hit] : []), ...e.blast]) if (castles[h.target]!.team !== this.me.team) this.damage += h.damage;
  }

  /** To be called on every tick, before it runs. */
  tick(): void {
    if (isOver(this.g) || this.me.lost) return;
    this.fly();
    if (this.g.match.sim.clock % SECOND !== 0) return;
    this.tax();
    this.repair();
    this.magic();
    this.shoot();
    this.grow();
  }

  // ---- shooting ----

  /** Gold that the loss of a whole building is worth to the player; negative for what must not be hit. */
  private worth(side: number, cell: SimCell): number {
    const { me, rec } = this;
    const castle = castleOf(this.g, side);
    const { type } = cell;
    const action = this.g.match.sim.inputs.rules.action;
    const kept = (rec.keepPalaces & (1 << castle.side)) !== 0;
    if (castle.team === me.team) return type === TYPE_PALACE ? -20000 : -3 * priceOf(castle, cell);
    // In Action whoever destroys a palace loses. Some missions forbid it as well.
    if (type === TYPE_PALACE && (action || kept)) return cell.durability < SPARE ? -20000 : 0;
    if (castle.lost) return 0;
    // The fewer weapons an enemy has, the more one of them counts.
    const own = priceOf(castle, cell, 1 + this.style.weapon / Math.max(1, castle.liveWeapons));
    if (action) return own;
    const armed = castle.liveWeapons > 0 && count(castle, TYPE_FARM) >= FARMS_TO_FIRE;
    const named = type >= TYPE_FARM && type <= TYPE_PALACE && ((rec.keep[castle.side]! >> (type - TYPE_FARM)) & 1) === 1;
    return own * (named ? this.style.goal : 1) * (type === MASON ? this.style.mason : 1) * (type === TYPE_FARM && armed ? 1 + this.style.farm / Math.max(1, count(castle, TYPE_FARM) - 2) : 1);
  }

  /** What damage to a building is worth; a building that is nearly down counts more. */
  private harm({ owner, cell, damage }: Hit): number {
    const building = castleOf(this.g, owner).cells[cell];
    if (building === undefined) return 0;
    const full = fullDurability(building.type), done = Math.min(damage, building.durability);
    return (this.worth(owner, building) * done * (2 - (building.durability - done) / full)) / full;
  }

  /** Straight flight of a shot over the terrain, as the steps near a castle and the point where it ends. */
  private path(w: Mount, aim: Aim): Path {
    const { g, me } = this;
    const { sim } = g.match;
    const { calm } = this;
    const key = `${w.type} ${w.b} ${w.c} ${aim.heading} ${aim.elevation} ${aim.power}`;
    const known = calm || this.pathsAt === sim.clock ? this.paths.get(key) : undefined;
    if (known) return known;
    const { heading, elevation, power } = aim;
    // Only place, heading and elevation of a weapon count for its flight.
    const turned = { ...w, heading: headingStep(heading, me.start.type), elevation: elevation / 11 } as SimWeapon;
    const { heading: way, elevation: rise } = barrel(me, turned);
    // The random turn never raises a ball: on average it lowers it by this much (sim/balls.ts launchBalls).
    const drop = Math.round((SPREAD[w.type - FIRST_WEAPON]! * (elevation === 0xf2 ? 5 : elevation === 0x1a2 ? 15 : 4)) / 8);
    const ball = straightBall(g.shots, { type: w.type, from: muzzle(me, turned), heading: way, elevation: rise - drop, power });
    const path = this.fall(ball);
    // In wind a flight holds for the moment only.
    if (!calm && this.pathsAt !== sim.clock) this.paths.clear();
    this.pathsAt = sim.clock;
    this.paths.set(key, path);
    return path;
  }

  /** Flight of a ball from now on. */
  private fall(ball: Ball): Path {
    const { g } = this;
    const { sim } = g.match;
    const { shots, terrain } = g;
    const steps: WalkSegment[] = [];
    const rec: ShotRecord = { prev: ball.pos, cur: ball.pos, hit: [0, 0, 0], flag: 0 };
    for (let tick = sim.clock + 1, flag = 0; flag === 0; tick++) {
      rec.prev = movePredicted(shots, ball, windAt(sim, tick), g.gravity);
      rec.cur = ball.pos;
      flag = collide(rec, terrain, 2, {
        onStep: (_, step) => {
          if (step && (step.from[1] > step.fromSurface - TOP || step.to[1] > step.toSurface - TOP) && this.boxes.some((b) => step.from[0] > b.xmin - CELL && step.from[0] < b.xmax + CELL
            && step.from[2] > b.ymin - CELL && step.from[2] < b.ymax + CELL)) steps.push({ ...step, from: [...step.from], to: [...step.to] });
        },
      });
    }
    return { steps, flag: rec.flag, hit: rec.hit };
  }

  /** Worth of the damage that a shot would do now. */
  private value(w: Mount, aim: Aim): number {
    const under = { owner: HUMAN, cell: this.me.cellGrid[w.b * GRID_COLS + w.c]! };
    return this.hits(w.type, this.path(w, aim), under).reduce((sum, hit) => sum + this.harm(hit), 0);
  }

  /** What a shot would damage, by the rules of sim/impacts.ts. Kept until a building comes, goes or changes its shape. */
  private hits(type: number, path: Path, under: Under = { owner: HUMAN }): readonly Hit[] {
    const { sim } = this.g.match;
    if (path.hits && path.seen === this.shapes) return path.hits;
    const hitType = type - FIRST_WEAPON;
    const rec: ShotRecord = { prev: [0, 0, 0], cur: [0, 0, 0], hit: [0, 0, 0], flag: 0 };
    for (const step of path.steps) {
      strikeBuildings(sim, rec, step, under);
      if (rec.flag !== 0) break;
    }
    if (rec.flag === 0) Object.assign(rec, { flag: path.flag, hit: path.hit });
    const hits: Hit[] = [];
    Object.assign(path, { hits, seen: this.shapes });
    if ((rec.flag & FLAG_OUT_OF_WORLD) !== 0) return hits;
    const struck = struckCell(rec.flag);
    if (struck) hits.push({ ...struck, damage: directDamage(hitType) });
    const radius = BLAST_RADIUS[hitType]!, [x, y, z] = rec.hit;
    if (radius === 0) return hits;
    const done = new Set(struck ? [sim.castles[struck.owner]!.cells[struck.cell]!] : []);
    for (const placed of buildingsNear(sim, x, z, radius, 2000)) {
      if (done.has(placed.building)) continue;
      const middle = placed.castle.ground - (BUILDING_TOP[placed.building.shape.type]! >> 1);
      const distance = Math.hypot(placed.x - x, middle - y, placed.z - z);
      if (distance >= radius || behindWall(placed.castle, rec.hit, [placed.x, placed.z])) continue;
      done.add(placed.building);
      const damage = BLAST_DAMAGE[hitType]! * (1 - distance / radius);
      hits.push({ owner: placed.owner, cell: placed.cell, damage: (placed.castle.research & RESEARCH_BLAST) !== 0 ? damage / 2 : damage });
    }
    return hits;
  }

  /** Names the buildings that stand, with the looks that shots meet. */
  private look(): string {
    const { faces } = this.g.shots;
    const damaged = ({ shape: { type, turn }, durability }: SimCell): boolean => faces?.(type, turn, durability) !== faces?.(type, turn, 0xff);
    return this.g.match.sim.castles.map((c) => c.mapOrder.map((i) => {
      const cell = c.cells[i];
      return cell ? `${i},${cell.b},${cell.c},${cell.shape.type}${damaged(cell) ? 'd' : ''}` : '';
    }).join(' ')).join('|');
  }

  private shoot(): void {
    const { g, me } = this;
    const { sim } = g.match;
    if (!sim.inputs.rules.action && this.have(TYPE_FARM) < this.style.hold && this.can(TYPE_FARM)) return;
    const thrift = this.style.thrift[this.have(TYPE_FARM) < this.style.farms && !sim.inputs.rules.action ? 0 : 1];
    for (const { slot, type, refusal } of weaponsOf(g)) {
      const cost = shotCost(sim, me, type);
      if (refusal !== undefined || this.gold < cost || type === TYPE_ZEPPELIN) continue;
      this.shapes = this.look();
      const { aim, value } = this.bestShot(me.weapons[slot]!);
      if (aim && value * BALLS[type - FIRST_WEAPON]! >= cost * thrift) fireWeapon(g, slot, aim);
    }
  }

  // ---- the zeppelins ----

  /** Every tick: loads at home, flies straight to the chosen point and drops the bomb over it. */
  private fly(): void {
    const { g, me } = this;
    const { sim } = g.match;
    for (const [slot, w] of me.weapons.entries()) {
      const f = w?.flight;
      if (!f || f.busy) continue;
      if (!f.loaded) {
        this.trips.delete(slot);
        if (sim.clock % SECOND === 0 && spendable(me) >= bombCost(me) + this.rebuild) orderFor(g, { k: 'fire', slot });
        continue;
      }
      if (sim.clock % SECOND === 0 && !this.nearGoal(slot, f)) {
        const goal = this.bombGoal(slot);
        if (goal) this.trips.set(slot, { goal, far: Infinity });
        else this.trips.delete(slot);
      }
      const trip = this.trips.get(slot);
      if (!trip) {
        if (f.moving) steerZeppelin(g, { k: 'steer', slot, heading: f.heading, go: 0 });
        continue;
      }
      const far = Math.hypot(trip.goal[0] - f.pos[0], trip.goal[1] - f.pos[2]);
      if (far <= OVER || (far < NEAR && f.moving && far > trip.far)) {
        orderFor(g, { k: 'fire', slot });
        continue;
      }
      trip.far = far;
      if (f.moving && far < NEAR) continue;
      // It turns on the spot and starts once it points there.
      const order = courseTo(slot, f, trip.goal);
      const go = f.heading === order.heading || f.moving ? 1 : 0;
      if (f.wantHeading !== order.heading || f.moving !== (go === 1)) steerZeppelin(g, { ...order, go });
    }
  }

  private nearGoal(slot: number, { pos }: Flight): boolean {
    const trip = this.trips.get(slot);
    return trip !== undefined && Math.hypot(trip.goal[0] - pos[0], trip.goal[1] - pos[2]) < NEAR;
  }

  /** The middle of the building over which a bomb does the most harm. */
  private bombGoal(slot: number): readonly [number, number] | undefined {
    const { g, me } = this;
    this.shapes = this.look();
    let best: readonly [number, number] | undefined, most = 0;
    for (const castle of g.match.sim.castles) {
      if (castle.team === me.team || castle.lost) continue;
      for (const cell of castle.cells) {
        if (cell === undefined) continue;
        const x = Math.round(cell.x + cell.size / 2), z = Math.round(cell.z + cell.size / 2);
        // One bomb is enough for most buildings.
        const taken = [...this.trips].some(([other, { goal }]) => other !== slot && goal[0] === x && goal[1] === z);
        if (taken && cell.durability <= directDamage(TYPE_BOMB - FIRST_WEAPON)) continue;
        const value = this.hits(TYPE_BOMB, this.bombPath(x, z)).reduce((sum, hit) => sum + this.harm(hit), 0);
        if (value > most) [best, most] = [[x, z], value];
      }
    }
    return best;
  }

  private bombPath(x: number, z: number): Path {
    const key = `bomb ${x} ${z}`;
    const known = this.calm ? this.paths.get(key) : undefined;
    if (known) return known;
    const path = this.fall(bombOf({ pos: [x, flightHeight(this.g.terrain, x, z), z] }, this.g.shots));
    if (this.calm) this.paths.set(key, path);
    return path;
  }

  private get enemyGuns(): number {
    return this.g.match.sim.castles.reduce((sum, c) => sum + (c.team === this.me.team || c.lost ? 0 : c.liveWeapons), 0);
  }

  /** Gold kept back from bombs: while no enemy can shoot, farms, the mason and the siege come first. */
  private get rebuild(): number {
    if (this.enemyGuns > 0) return 0;
    if (this.have(TYPE_FARM) < this.style.farms) return price(TYPE_FARM)!;
    if (this.have(MASON) === 0 && this.can(MASON)) return price(MASON)!;
    if (!this.style.siege) return 0;
    // Then the gold is for the big guns.
    return SIEGE_GUNS.some((type) => this.can(type)) ? price(SIEGE_GUNS[0])! : RESEARCH_COST[SIEGE_RESEARCH[0] - FIRST_RESEARCH]!;
  }

  /** Zeppelins that the castle should have now. */
  private get fleet(): number {
    if (!allowed(this.g.match.sim, this.me, TYPE_ZEPPELIN)) return 0;
    if (this.style.siege && SIEGE_GUNS.some((type) => this.can(type))) return 0;
    return this.unarmed ? this.me.weaponCap : Math.min(this.style.zeppelins, this.me.weaponCap);
  }

  /** The aim that does the most harm from a place, and its worth per ball. A coarse look is for choosing a place. */
  private bestShot(w: Mount, coarse = false): { aim?: Aim; value: number } {
    const { sim } = this.g.match;
    let best: { aim?: Aim; value: number } = { value: 0 };
    for (const [side, castle] of sim.castles.entries()) {
      if (castle.team === this.me.team || castle.lost) continue;
      for (const row of this.fan(w, side, coarse)) {
        const values = row.map((aim) => (aim ? this.value(w, aim) : 0));
        for (const [i, aim] of row.entries()) {
          if (aim === undefined) continue;
          // The balls turn a little at random, so the neighbours of an aim count as well.
          const beside = coarse ? 1 : SPREAD_STEPS;
          let sum = 0;
          for (let k = -beside; k <= beside; k++) sum += values[i + k] ?? 0;
          const value = sum / (2 * beside + 1);
          if (value > best.value) best = { aim, value };
        }
      }
    }
    return best;
  }

  /** Every aim that comes down in a castle: one row per power, in each row neighbouring headings. */
  private fan(w: Mount, side: number, coarse: boolean): (Aim | undefined)[][] {
    const { me, calm } = this;
    const key = `${side} ${w.type} ${w.b} ${w.c} ${coarse}`;
    const known = calm ? this.fans.get(key) : undefined;
    if (known) return known;
    const { xmin, xmax, ymin, ymax } = this.boxes[side]!;
    const [x, z] = weaponCentre(me, w);
    const dx = (xmin + xmax) / 2 - x, dz = (ymin + ymax) / 2 - z;
    const far = Math.hypot(dx, dz), half = Math.hypot(xmax - xmin, ymax - ymin) / 2;
    const heading = Math.round((Math.atan2(dx, dz) / (2 * Math.PI)) * 4096);
    const elevation = of(ELEVATION_RANGE, w.type)[1] * 11;
    const aimAt = (power: number, steps: number): Aim => ({ heading: (heading + Math.round((steps * 4096) / HEADINGS)) & 0xfff, elevation, power });
    // Powers whose shots pass or reach the castle on the straight way to its middle.
    const reach = (power: number): number => {
      const { hit, flag } = this.path(w, aimAt(power, 0));
      return (flag & FLAG_OUT_OF_WORLD) !== 0 ? Infinity : Math.hypot(hit[0] - x, hit[2] - z);
    };
    let low = 1, high = 255;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (reach(middle) < far - half) low = middle + 1;
      else high = middle;
    }
    let last = low;
    while (last < 255 && reach(last + 1) <= far + half + MARGIN) last += 1;
    const wide = Math.ceil((Math.atan2(half, far) / (2 * Math.PI)) * HEADINGS);
    const stride = coarse ? 3 : 1;
    const powerStep = Math.max(1, Math.ceil((last - low + 1) / (coarse ? 5 : 14)));
    const rows: (Aim | undefined)[][] = [];
    for (let power = low; power <= last; power += powerStep) {
      const row: (Aim | undefined)[] = [];
      for (let steps = -wide; steps <= wide; steps += stride) {
        const aim = aimAt(power, steps);
        const near = this.path(w, aim).steps.some(({ to }) => to[0] > xmin - MARGIN && to[0] < xmax + MARGIN && to[2] > ymin - MARGIN && to[2] < ymax + MARGIN);
        row.push(near ? aim : undefined);
      }
      rows.push(row);
    }
    if (calm) this.fans.set(key, rows);
    return rows;
  }

  /** Harm of a weapon in a place for the gold of the weapon, its shots, and the time they take. */
  private merit(w: Mount): number {
    const cost = shotCost(this.g.match.sim, this.me, w.type) + price(w.type)! / LIFE + this.style.hurry * of(RELOAD, w.type);
    return (this.bestShot(w, true).value * of(BALLS, w.type)) / cost;
  }

  /** The weapon and place of the most merit, or undefined. */
  private chooseWeapon(): Mount | undefined {
    const { me } = this;
    this.shapes = this.look();
    let best: Mount | undefined, most = 0;
    const big = this.style.siege ? SIEGE_GUNS.filter((t) => this.can(t)) : [];
    for (const type of big.length > 0 ? big : WEAPONS.filter((t) => this.can(t))) {
      const places: Mount[] = [];
      for (let b = 0; b < GRID_ROWS; b++) for (let c = 0; c < GRID_COLS; c++) if (fits(me, type, b, c)) places.push({ type, b, c });
      // High places first; a few of them, spread over the castle.
      const height = ({ b, c }: Mount): number => BLOCK_TOP[me.cells[me.cellGrid[b * GRID_COLS + c]!]?.type ?? -1] ?? 0;
      const high = places.filter((p) => height(p) > BLOCK_TOP[0]!);
      for (const list of [high, places]) {
        const n = Math.min(PLACES, list.length);
        for (let i = 0; i < n; i++) {
          const at = list[Math.floor((i * list.length) / n)]!;
          const score = this.merit(at);
          if (score > most) [best, most] = [at, score];
        }
      }
    }
    return best;
  }

  /** Buys the chosen weapon, or saves for it. Returns true when the rest has to wait. */
  private arm(reserve: number): boolean {
    const { me } = this;
    const now = this.g.match.sim.clock;
    if (now >= this.chosenUntil || (this.chosen && !fits(me, this.chosen.type, this.chosen.b, this.chosen.c))) {
      this.chosen = this.chooseWeapon();
      this.chosenUntil = now + CHOICE_TICKS;
    }
    if (this.chosen === undefined) return false;
    const { type, b, c } = this.chosen;
    if (this.gold < price(type)! + reserve) return true;
    this.chosenUntil = 0;
    return place(this.g, type, b, c).ok;
  }

  /** Whether the level allows no weapon that hits a castle, as in the first stage of 4_1, where only zeppelins do. */
  private get unarmed(): boolean { return !WEAPONS.some((type) => allowed(this.g.match.sim, this.me, type)); }

  /** At the weapon limit: takes down the worst weapon when another one would do much better. */
  private replaceWeapon(): boolean {
    const { me, g } = this;
    const { swap } = this.style;
    if (swap === 0 || g.match.sim.clock < this.chosenUntil) return false;
    this.chosenUntil = g.match.sim.clock + CHOICE_TICKS;
    this.chosen = this.chooseWeapon();
    if (this.chosen === undefined || this.gold < price(this.chosen.type)!) return false;
    const [worst] = weaponsOf(g).map(({ slot }) => ({ slot, merit: this.merit(me.weapons[slot]!) })).sort((a, b) => a.merit - b.merit);
    return worst !== undefined && this.merit(this.chosen) > worst.merit * swap && dismissWeapon(g, worst.slot).ok;
  }

  /** Makes room for a zeppelin once the gold for it is there. */
  private dismissWorst(): boolean {
    if (this.gold < price(TYPE_ZEPPELIN)! + bombCost(this.me)) return true;
    this.shapes = this.look();
    const [worst] = weaponsOf(this.g).filter(({ type }) => type !== TYPE_ZEPPELIN)
      .map(({ slot }) => ({ slot, merit: this.merit(this.me.weapons[slot]!) })).sort((a, b) => a.merit - b.merit);
    return worst !== undefined && dismissWeapon(this.g, worst.slot).ok;
  }

  /** Takes down a zeppelin once there is gold for the gun that follows it. Returns true when the rest has to wait. */
  private landZeppelin(): boolean {
    const { g, me } = this;
    if (me.weapons.filter(Boolean).length < me.weaponCap) return this.arm(0);
    const gun = SIEGE_GUNS.find((type) => this.can(type))!;
    if (this.gold < price(gun)! + shotCost(g.match.sim, me, gun)) return true;
    const slot = me.weapons.findIndex((w) => w?.flight && !w.flight.loaded);
    return slot >= 0 && dismissWeapon(g, slot).ok;
  }

  private get calm(): boolean {
    const { sim } = this.g.match;
    return sim.magic.weather.storms === 0 && this.rec.wind.strength === 0;
  }

  // ---- magic ----

  private magic(): void {
    const { g, me } = this;
    const { sim } = g.match;
    if (sim.inputs.rules.action || this.style.magic === 'none' || count(me, MAGIC_TOWER) === 0) return;
    const { magician, shield } = sim.magic.players[HUMAN]!;
    if (learnRefusal(sim, HUMAN) === undefined) {
      orderFor(g, { k: 'learn' });
      return;
    }
    if (magician.rest !== READY || magician.research > 0) return;
    const enemies = sim.castles.flatMap((c, side) => (c.team !== me.team && !c.lost ? [{ c, side }] : []));
    const guns = enemies.flatMap(({ c }) => (c.rules.attack & 1 ? c.weapons.flatMap((w) => (w ? [w.type] : [])) : []));
    const cast = (spell: number, target = HUMAN): boolean => orderFor(g, { k: 'cast', spell, target }).ok;
    const attack = this.style.magic === 'attack' || this.style.magic === 'blitz' || this.unarmed;
    if (shield === 0 && guns.length > 1 && !attack) {
      const metal = guns.filter((t) => t >= 0x2e).length;
      const shields = [SPELL.ROYAL_SHIELD, ...(metal * 2 > guns.length ? [SPELL.METAL_SHIELD, SPELL.SHIELD] : [SPELL.SHIELD, SPELL.METAL_SHIELD])];
      if (shields.some((s) => cast(s))) return;
    }
    if (this.unarmed) {
      // Only a Gewitter brings down buildings then, and it goes to the castle that the goals name.
      const named = enemies.find(({ c }) => this.rec.keep[c.side] !== 0) ?? enemies[0];
      if (named && cast(SPELL.THUNDERSTORM, named.side)) return;
      const storms = (magician.known & (1 << (SPELL.THUNDERSTORM - SPELL.SHIELD))) !== 0;
      if (storms) return;
    }
    const armed = enemies.filter(({ c }) => c.liveWeapons > 0 && count(c, TYPE_FARM) >= FARMS_TO_FIRE).sort((a, b) => a.c.liveWeapons - b.c.liveWeapons);
    if (this.style.magic === 'blitz' && armed.length > 0) {
      // With a Blitz to come the gold waits for it.
      if ((magician.known & (1 << (SPELL.LIGHTNING - SPELL.SHIELD))) !== 0) return void cast(SPELL.LIGHTNING, armed[0]!.side);
      if (shield === 0 && [SPELL.ROYAL_SHIELD, SPELL.SHIELD, SPELL.METAL_SHIELD].some((s) => cast(s))) return;
    }
    const target = armed.at(-1) ?? enemies[0];
    if (target === undefined || this.gold < 700) return;
    for (const s of [SPELL.HELL_SPRINGS, SPELL.LIGHTNING, SPELL.THUNDERSTORM, SPELL.ICE_BREATH, SPELL.PLAGUE]) if (cast(s, target.side)) return;
  }

  // ---- the castle ----

  private tax(): void {
    const { wealth } = this.me;
    // Below 40 percent people come, four times as fast with a Windmühle.
    const wanted = wealth.people >= wealth.peopleRoom ? 40 : count(this.me, TYPE_WINDMILL) > 0 ? 30 : 20;
    if (this.me.tax !== wanted) setTax(this.g, wanted);
  }

  private repair(): void {
    const { me } = this;
    if (me.autoRepair.keep !== this.style.keep && !this.g.match.sim.inputs.rules.action) setAutoRepair(this.g, me.autoRepair.threshold, this.style.keep);
    const gold = spendable(me);
    const worth = (cell: SimCell): number => (cell.type === TYPE_PALACE ? 3 : [TYPE_FARM, MASON, TYPE_TREASURY].includes(cell.type) ? 2 : cell.type > 0x11 ? 1 : 0);
    let best: number | undefined, most = 0;
    me.cells.forEach((cell, index) => {
      if (cell === undefined || cell.flags >> 14 !== 0) return;
      const missing = 1 - cell.durability / fullDurability(cell.type);
      const score = worth(cell) * missing;
      if (missing > (cell.type === TYPE_PALACE ? this.style.palace : 0.25) && score > most && gold > (cell.type === TYPE_PALACE ? 50 : 300 + this.held)) [best, most] = [index, score];
    });
    if (best !== undefined) repairCell(this.g, best);
  }

  /** Gold kept for the palace once it is damaged. */
  private get held(): number {
    const palace = this.me.cells.find((c) => c?.type === TYPE_PALACE);
    return palace && palace.durability < fullDurability(TYPE_PALACE) * 0.8 ? this.style.reserve : 0;
  }
  /** Gold for everything but the palace. */
  private get gold(): number { return Math.max(0, spendable(this.me) - this.held - this.blitz); }
  /** Gold kept for the next Blitz once the magician is nearly rested. */
  private get blitz(): number {
    const { known, rest, research } = this.g.match.sim.magic.players[HUMAN]!.magician;
    const soon = this.style.magic === 'blitz' && count(this.me, MAGIC_TOWER) > 0 && research === 0 && rest > 90;
    return soon && (known & (1 << (SPELL.LIGHTNING - SPELL.SHIELD))) !== 0 ? 400 : 0;
  }

  /** Buildings and weapons bought or under way. */
  private have(type: number): number {
    const { me } = this;
    const { sim } = this.g.match;
    const ordered = sim.actions.filter((a) => a.owner === HUMAN && 'b' in a && a.type === type && a.index === 0xff).length;
    return ordered + (isWeapon(type) ? me.weapons.filter((w) => w?.type === type).length : count(me, type, true));
  }

  /** The menus' own conditions (researchMenu.ts), and those of the computer's planner for the mason and the smithy. */
  private can(type: number): boolean {
    const { me } = this;
    if (!allowed(this.g.match.sim, me, type) || !unlocked(me, type)) return false;
    if (isWeapon(type)) return type === 0x22 || count(me, SMITHY) > 0;
    return type === TYPE_FARM || type === MASON || count(me, MASON) > 0;
  }

  /** Buys one thing, or saves for it. Returns true when the rest has to wait. */
  private want(type: number, reserve = 0): boolean {
    if (!this.can(type)) return false;
    if (this.gold < price(type)! + reserve) return true;
    return buy(this.g, type).ok;
  }

  private research(id: number): boolean {
    const { me } = this;
    if (me.researching !== 0 || (me.research & (1 << (id - FIRST_RESEARCH))) !== 0 || !readyFor(me, id)) return false;
    if ((me.rules.research & (1 << (id - FIRST_RESEARCH))) === 0 || count(me, INVENTOR) === 0) return false;
    if (this.gold < RESEARCH_COST[id - FIRST_RESEARCH]!) return true;
    return orderFor(this.g, { k: 'research', id }).ok;
  }

  private grow(): void {
    const { me, rec, g } = this;
    const { sim } = g.match;
    if (sim.inputs.rules.action) return;
    // Debts of the goals: a Schatzkammer, then the gold.
    const debt = (sim.owed[me.side] ?? []).findIndex((v) => v < 0);
    if (debt >= 0) {
      if (this.have(TYPE_TREASURY) === 0) { if (this.want(TYPE_TREASURY)) return; }
      else if (me.gift === undefined && me.wealth.gold >= 1000) giveGold(g, sim.castles.findIndex((c) => c.side === debt));
      if (this.have(TYPE_TREASURY) > 0) return;
    }
    // Bombs eat the gold as it comes in, so a castle of zeppelins first makes sure that some comes in.
    if (this.fleet > 0 && this.have(TYPE_FARM) < FARMS_TO_FIRE && this.want(TYPE_FARM)) return;
    if (this.have(MASON) === 0 && this.want(MASON)) return;
    if (this.have(TYPE_FARM) < 3 && this.want(TYPE_FARM)) return;
    if (g.match.chapter === 1 && g.match.level === 2 && (me.research & WALD2_RESEARCH_BIT) === 0 && this.research(0x64)) return;

    const { opening, farms, magic, research } = this.style;
    const shot = 200;
    const weapons = me.weapons.filter(Boolean).length;
    const airships = this.have(TYPE_ZEPPELIN);
    if (this.style.siege) {
      if (airships > 0 && this.fleet === 0) {
        if (this.landZeppelin()) return;
      } else if (this.have(TYPE_FARM) >= farms && this.have(INVENTOR) > 0 && this.enemyGuns <= 1 && SIEGE_RESEARCH.some((id) => this.research(id))) return;
    }
    if (airships < this.fleet) {
      if (!unlocked(me, TYPE_ZEPPELIN)) {
        if (this.have(INVENTOR) === 0 && this.want(INVENTOR)) return;
        if (this.research(LEARN_ZEPPELIN)) return;
      } else if (this.have(SMITHY) === 0) {
        if (this.want(SMITHY)) return;
      } else if (weapons < me.weaponCap) {
        // The first one is bought with the gold for its bomb.
        if (this.want(TYPE_ZEPPELIN, bombCost(me))) return;
      } else if (this.dismissWorst()) return;
    }
    const needs = (): boolean => {
      const need = rec.need[rec.human]!;
      for (let bit = 0; bit < 11; bit++) if ((need & (1 << bit)) !== 0 && this.have(TYPE_FARM + bit) === 0 && this.want(TYPE_FARM + bit)) return true;
      return rec.winPeople > 10 * this.have(TYPE_FARM) && this.want(TYPE_FARM);
    };
    if (weapons < Math.min(opening, me.weaponCap) && count(me, TYPE_FARM) >= 3 && this.arm(weapons * 100)) return;
    if (this.unarmed && this.have(MAGIC_TOWER) === 0 && this.want(MAGIC_TOWER)) return;
    if (this.have(TYPE_WINDMILL) === 0 && this.want(TYPE_WINDMILL, 100)) return;
    if (this.have(TYPE_FARM) < farms && this.want(TYPE_FARM, 100)) return;
    if (needs()) return;
    if (this.have(SMITHY) === 0 && this.want(SMITHY, shot)) return;
    if (weapons < Math.min(2, me.weaponCap) && this.arm(shot)) return;
    if (magic !== 'none' && this.have(MAGIC_TOWER) === 0 && this.want(MAGIC_TOWER, shot)) return;
    if (this.have(TYPE_FARM) < farms + 2 && this.want(TYPE_FARM, shot)) return;
    if (weapons < me.weaponCap ? this.arm(shot) : this.replaceWeapon()) return;
    if (this.have(TYPE_POWDER_MILL) === 0 && this.want(TYPE_POWDER_MILL, shot)) return;
    if (research && this.have(INVENTOR) === 0 && this.want(INVENTOR, shot)) return;
    if (research && me.researching === 0) for (const id of RESEARCH) if (this.research(id)) return;
    if (this.have(TYPE_FARM) < farms + 5 && this.want(TYPE_FARM, 2 * shot)) return;
    if (this.have(TYPE_TREASURY) === 0) this.want(TYPE_TREASURY, 2 * shot);
  }
}

/** Price of a building with the weapon on it. The palace cannot be bought; the computer's planner counts 2000 for it. */
function priceOf(castle: SimCastle, { type, b, c }: SimCell, weaponFactor = 1): number {
  const weapon = castle.weapons[castle.weaponGrid[b * GRID_COLS + c]!];
  return (type === TYPE_PALACE ? 2000 : price(type) ?? 0) + (weapon === undefined ? 0 : (price(weapon.type) ?? 0) * weaponFactor);
}
