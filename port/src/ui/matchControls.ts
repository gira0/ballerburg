// What the player does in the 3D match, free of the DOM (P8.4fa, P8.3pd; notes/P8.4fa-3d-match.md): choose a weapon or a
// building, choose a target, and put a purchase on a place. The page (web/index.html) hands over what the pointer hit.
import type { Aim } from '../aim.js';
import { CASTLE_CELL, castleGridToWorld } from '../castles.js';
import { fullDurability } from '../damage.js';
import {
  HUMAN, aimAtPoint, buildChoices, castleOf, dismissWeapon, isOver, pieceName, place, repairCell, tearDownCell,
  type Game, type OrderResult,
} from '../play.js';
import { GRID_COLS, GRID_ROWS, footprint } from '../removal.js';
import { aimAtZeppelin } from '../flightControls.js';
import { BALLISTAS } from '../cpuTargets.js';
import type { Colour, Mark, PickedPlace } from '../render/matchScene.js';
import { countsAsBuilding, countsAsWeapon, fits, pending, price, repairOffer, spendable } from '../sim/orders.js';
import { TYPE_WINDMILL } from '../sim/economy.js';
import { unlocked } from '../sim/researchMenu.js';
import type { SimCastle, SimCell } from '../sim/state.js';

const FREE: Colour = [0.3, 0.9, 0.4, 0.22], GOOD: Colour = [0.35, 1, 0.45, 0.65], BAD: Colour = [1, 0.25, 0.2, 0.6];
const CHOSEN: Colour = [1, 0.82, 0.12, 0.45];

const FIRST_LARGE_WALL = 6, LAST_WALL = 11;

/** The buy menu, without what still needs a research. A wall's shape follows its neighbours, so each wall size is one entry. */
export function buyMenu(game?: Game): { type: number; cost: number; name: string }[] {
  return buildChoices(game).filter(({ type }) => type > LAST_WALL || type === 0 || type === FIRST_LARGE_WALL)
    .filter(({ type }) => game === undefined || unlocked(castleOf(game, HUMAN), type))
    .map((choice) => ({ ...choice, name: pieceName(choice.type) }));
}

/** Point of a castle's grid under a world point, in grid cells. The inverse of castleGridToWorld. */
export function worldToGrid(castle: SimCastle, x: number, z: number): [number, number] {
  const [ox, oz] = castleGridToWorld(castle.start, 0, 0);
  const along = (b: number, c: number): number => {
    const [ux, uz] = castleGridToWorld(castle.start, b, c);
    return ((x - ox) * (ux - ox) + (z - oz) * (uz - oz)) / (CASTLE_CELL * CASTLE_CELL);
  };
  return [along(1, 0), along(0, 1)];
}

export interface Placing {
  readonly type: number;
  /** Quarter turns. */
  turn: number;
  /** Grid corner under the pointer, or undefined while it is not over the castle. */
  at: readonly [number, number] | undefined;
}

export type Tap =
  | { kind: 'weapon'; slot: number }
  | { kind: 'building' }
  | { kind: 'target'; aim: Aim }
  /** The chosen zeppelin should fly to the point. */
  | { kind: 'course' }
  | { kind: 'place' }
  | { kind: 'none' };

/** The chosen building or weapon as the page shows it. */
export interface Selection {
  name: string;
  durability: number;
  full: number;
  /** Gold that a repair takes now, or undefined when nothing can be repaired. */
  repair: number | undefined;
  weapon: boolean;
}

export class MatchControls {
  /** The purchase that waits for its place. */
  placing: Placing | undefined;
  /** The chosen building. Held as the record itself, because a new building can take the number of a lost one. */
  private chosen: SimCell | undefined;

  /**
   * `side` is the castle of the person at this page. The purchase and repair calls below order for castle 0 only:
   * a network page with another seat uses tap() and marks(), and sends its own orders.
   */
  constructor(readonly game: Game, readonly side = HUMAN) {}

  private get castle(): SimCastle { return castleOf(this.game, this.side); }

  // ---- pointer ----

  /** A click or tap. `slot` is the weapon that a target is for. */
  tap(hit: PickedPlace, slot: number): Tap {
    if (isOver(this.game)) return { kind: 'none' };
    if (this.placing) {
      this.point(hit.at);
      return { kind: 'place' };
    }
    if (hit.side === this.side && hit.zeppelin !== undefined && hit.zeppelin !== slot) {
      this.chosen = undefined;
      return { kind: 'weapon', slot: hit.zeppelin };
    }
    if (hit.side === this.side && hit.cell !== undefined) {
      this.chosen = this.castle.cells[hit.cell];
      const weapon = this.weaponSlot();
      return weapon === undefined ? { kind: 'building' } : { kind: 'weapon', slot: weapon };
    }
    this.chosen = undefined;
    const weapon = this.castle.weapons[slot];
    if (weapon === undefined) return { kind: 'none' };
    if (weapon.flight) return { kind: 'course' };
    const { sim } = this.game.match;
    const flight = hit.side === undefined || hit.zeppelin === undefined ? undefined : sim.castles[hit.side]!.weapons[hit.zeppelin]?.flight;
    if (flight && BALLISTAS.includes(weapon.type)) {
      return { kind: 'target', aim: aimAtZeppelin(sim.inputs.terrain, this.castle, weapon, flight) };
    }
    return { kind: 'target', aim: aimAtPoint(this.game, slot, hit.at, this.side) };
  }

  /** Moves the purchase to a world point, with its middle there. */
  point(at: readonly [number, number] | undefined): void {
    if (!this.placing) return;
    this.placing.at = undefined;
    if (!at) return;
    const n = footprint(this.placing.type);
    const [b, c] = worldToGrid(this.castle, ...at);
    if (b < 0 || c < 0 || b >= GRID_ROWS || c >= GRID_COLS) return;
    const corner = (v: number, limit: number): number => Math.min(limit - n, Math.max(0, Math.round(v - n / 2)));
    this.placing.at = [corner(b, GRID_ROWS), corner(c, GRID_COLS)];
  }

  // ---- purchase ----

  startPlacing(type: number): void {
    this.chosen = undefined;
    this.placing = { type, turn: 0, at: undefined };
  }

  turnPlacing(): void {
    if (this.placing) this.placing.turn = (this.placing.turn + 1) & 3;
  }

  stopPlacing(): void { this.placing = undefined; }

  /**
   * Buys the piece on the chosen place. Placing ends with it, unless `keep` (Shift in the game, 0x45ebdd) and another
   * piece of the type can still be ordered.
   */
  confirm(keep = false): OrderResult {
    const p = this.placing;
    if (!p) return { ok: false, reason: 'Nothing to place.' };
    if (!p.at) return { ok: false, reason: 'Choose a place in your castle first.' };
    const done = place(this.game, p.type, p.at[0], p.at[1], p.turn);
    if (done.ok) {
      p.at = undefined;
      if (!keep || !this.roomForMore(p.type)) this.placing = undefined;
    }
    return done;
  }

  /** The game leaves placing after a Windmühle and when the type's limit is reached (0x45eaf6..0x45ebd8). */
  private roomForMore(type: number): boolean {
    if (type === TYPE_WINDMILL) return false;
    const { sim } = this.game.match, { castle, side } = this;
    if (countsAsWeapon(type)) return castle.liveWeapons + pending(sim, side, countsAsWeapon) < castle.weaponCap;
    if (!countsAsBuilding(type)) return true;
    return castle.liveBuildings + pending(sim, side, countsAsBuilding) < sim.inputs.rules.buildingLimit - 2;
  }

  // ---- chosen building ----

  private cellIndex(): number | undefined {
    const index = this.chosen ? this.castle.cells.indexOf(this.chosen) : -1;
    return index < 0 ? undefined : index;
  }

  private weaponSlot(): number | undefined {
    const cell = this.chosen;
    if (!cell || this.cellIndex() === undefined) return undefined;
    const slot = this.castle.weaponGrid[cell.b * GRID_COLS + cell.c]!;
    return this.castle.weapons[slot] ? slot : undefined;
  }

  deselect(): void { this.chosen = undefined; }

  selection(): Selection | undefined {
    const index = this.cellIndex(), slot = this.weaponSlot(), cell = this.chosen;
    if (index === undefined || !cell) return undefined;
    const weapon = slot === undefined ? undefined : this.castle.weapons[slot];
    const offer = this.game.match.sim.inputs.rules.action ? undefined : repairOffer(this.castle, index);
    return {
      name: pieceName((weapon ?? cell).type),
      durability: cell.durability,
      full: fullDurability(cell.type),
      repair: offer && offer.units > 0 ? offer.spend : undefined,
      weapon: weapon !== undefined,
    };
  }

  repair(): OrderResult {
    const index = this.cellIndex();
    return index === undefined ? { ok: false, reason: 'It is gone.' } : repairCell(this.game, index);
  }

  /** Tears down the chosen weapon if one stands there, else the building. */
  tearDown(): OrderResult {
    const index = this.cellIndex(), slot = this.weaponSlot();
    if (index === undefined) return { ok: false, reason: 'It is gone.' };
    return slot === undefined ? tearDownCell(this.game, index) : dismissWeapon(this.game, slot);
  }

  // ---- picture ----

  /** Squares for the 3D picture: the chosen building, or the free places and the purchase over them. */
  marks(): Mark[] {
    const { castle, placing } = this;
    const square = (b: number, c: number, size: number, colour: Colour): Mark => ({ side: this.side, b, c, size, colour });
    if (!placing) {
      const cell = this.cellIndex() === undefined ? undefined : this.chosen;
      return cell ? [square(cell.b, cell.c, footprint(cell.type), CHOSEN)] : [];
    }
    const n = footprint(placing.type);
    const open = new Set<number>();
    for (let b = 0; b <= GRID_ROWS - n; b++) {
      for (let c = 0; c <= GRID_COLS - n; c++) {
        if (!fits(castle, placing.type, b, c)) continue;
        for (let i = 0; i < n * n; i++) open.add((b + Math.floor(i / n)) * GRID_COLS + c + (i % n));
      }
    }
    const marks = [...open].map((t) => square(Math.floor(t / GRID_COLS), t % GRID_COLS, 1, FREE));
    if (placing.at) {
      const [b, c] = placing.at;
      const good = fits(castle, placing.type, b, c) && spendable(castle) >= price(placing.type)!;
      marks.push(square(b, c, n, good ? GOOD : BAD));
    }
    return marks;
  }
}
