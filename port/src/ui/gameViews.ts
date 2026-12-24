// Which of the game's views the 3D picture shows (P8.4i; notes/P8.4i-camera.md): castle, weapon, impact, zeppelin, magic
// tower and placing as in the original, and the port's own free view over the map. Where each one stands is in
// render/gameCamera.ts. The stage calls update() before every picture.
import type { Ground, OrbitCamera } from '../render/camera.js';
import {
  DRAG_HEIGHT, Glide, Orbit, TYPE_MAGIC_TOWER, aboveGround, castleView, firstYaw, impactView, lookAround, placingView, towerView, weaponView,
  yawTo, zeppelinView, type Pose,
} from '../render/gameCamera.js';
import { stepHeading } from '../cpuAim.js';
import { WORLD_PER_UNIT } from '../render/terrainMesh.js';
import { castleBox } from '../sim/impacts.js';
import { GRID_COLS } from '../removal.js';
import { weaponCentre, type SimCastle } from '../sim/state.js';

type Spot = readonly [number, number];

export type ViewName = 'castle' | 'weapon' | 'impact' | 'tower' | 'placing' | 'free';
type View =
  | { readonly name: 'castle'; readonly side: number }
  | { readonly name: 'weapon'; readonly slot: number }
  | { readonly name: 'tower'; readonly rival: number }
  | { readonly name: 'impact'; readonly from: Spot; readonly at: readonly [number, number, number] }
  | { readonly name: 'placing' | 'free' };

/** What the views follow from picture to picture. */
export interface Followed {
  readonly placing: boolean;
  /** Where the player points the weapon: heading in 1/4096 turns, elevation steps. Undefined for what it was told last. */
  readonly aim: { readonly slot: number; readonly heading: number; readonly elevation: number } | undefined;
  /** How much of the next tick has passed. */
  readonly part: number;
}

/** What moves the view: the free camera, or the views of a match. */
export interface Mover {
  turn(yaw: number, pitch: number): void;
  pan(right: number, forward: number): void;
  zoom(factor: number): void;
}

/** Views that come close to a model. */
const CLOSE = 0.5;
/** Free view: radians per pixel of a drag, as in the castle view. */
const FREE_DRAG = 0.004;
/** A wheel or pinch step that switches the view behind a zeppelin. */
const SWITCH_ZOOM = 0.02;

const middle = (castle: SimCastle): [number, number] => {
  const box = castleBox(castle.start);
  return [(box.xmin + box.xmax) >> 1, (box.ymin + box.ymax) >> 1];
};

export class GameViews implements Mover {
  /** No glides: for people who want less motion, and for checks that draw single pictures. */
  still = false;
  private view: View = { name: 'free' };
  private before: View = { name: 'free' };
  private readonly orbits = new Map<number, Orbit>();
  private readonly glide = new Glide();
  private looking: Pose | undefined;
  private followed: Followed = { placing: false, aim: undefined, part: 1 };
  private wasPlacing = false;
  /** The camera is in the present view. */
  private there = false;
  private far = false;

  /** `mine` is the castle of the person at this page, `farthest` the greatest distance per castle. */
  constructor(private readonly camera: OrbitCamera, private readonly ground: Ground, private readonly castles: readonly SimCastle[],
    private readonly mine: number, private readonly farthest: readonly number[]) {}

  get name(): ViewName { return this.view.name; }

  /** The wide view behind a zeppelin, for the bomb. */
  get wide(): boolean { return this.far; }
  set wide(far: boolean) {
    if (far === this.far) return;
    this.far = far;
    if (this.name === 'weapon' && !this.still) this.glide.start();
  }

  // ---- choosing a view ----

  /** The own castle as the player left it; another one always from the side of the own. */
  castle(side: number): void {
    if (side !== this.mine) this.orbits.delete(side);
    this.go({ name: 'castle', side });
  }
  weapon(slot: number): void { this.go({ name: 'weapon', slot }); }

  /** From the magic tower towards a rival. Stays where it is without a tower. */
  tower(rival: number): void { if (this.towerCell()) this.go({ name: 'tower', rival }); }

  /** The place (world units) where a shot of the weapon came down, until back() is called. */
  impact(slot: number, at: readonly [number, number, number]): void {
    const w = this.castles[this.mine]!.weapons[slot];
    if (w) this.go({ name: 'impact', from: weaponCentre(this.castles[this.mine]!, w), at });
  }

  /** Back from the impact or the tower. */
  back(): void { if (this.name === 'impact' || this.name === 'tower') this.go(this.before); }

  /** Lets go of the game's views; the camera circles what is in the middle of the picture. */
  free(): void {
    this.camera.release();
    this.view = { name: 'free' };
  }

  private go(to: View): void {
    const { view } = this;
    this.noticeFree();
    if (!['impact', 'tower', 'placing'].includes(view.name)) this.before = this.view;
    this.looking = undefined;
    this.view = to;
    this.there = false;
    if (to.name === 'free') this.free();
    else if (!this.still) this.glide.start(this.camera.current());
    else this.glide.stop();
    this.update(0);
  }

  /** Somebody moved the camera itself: that is the free view. */
  private noticeFree(): void {
    if (this.there && this.name !== 'free' && !this.camera.pose) this.view = { name: 'free' };
  }

  // ---- every picture ----

  /** Puts the camera where it belongs, `seconds` after the last picture. */
  update(seconds: number, followed = this.followed): void {
    this.followed = followed;
    this.noticeFree();
    if (followed.placing !== this.wasPlacing) {
      this.wasPlacing = followed.placing;
      if (followed.placing) this.go({ name: 'placing' });
      else if (this.name === 'placing') this.go(this.before);
    }
    if (this.name === 'free') return;
    let goal = this.goal();
    if (!goal) { // the weapon or the tower is gone
      this.go({ name: 'castle', side: this.mine });
      goal = this.goal()!;
    }
    this.camera.show(aboveGround(this.glide.follow(goal, seconds), this.ground), this.name === 'weapon' ? CLOSE : undefined);
    this.there = true;
  }

  private goal(): Pose | undefined {
    const { view } = this, own = this.castles[this.mine]!;
    switch (view.name) {
      case 'castle': return castleView(this.castles[view.side]!, this.orbit(view.side));
      case 'placing': return placingView(own);
      case 'impact': return impactView(view.from, view.at);
      case 'tower': {
        const cell = this.towerCell();
        return cell && towerView(own, cell.b, cell.c, middle(this.castles[view.rival]!));
      }
      case 'weapon': return this.looking ?? this.behindWeapon(view.slot);
      default: return undefined;
    }
  }

  private behindWeapon(slot: number): Pose | undefined {
    const castle = this.castles[this.mine]!, w = castle.weapons[slot], { part } = this.followed;
    const aim = this.followed.aim?.slot === slot ? this.followed.aim : undefined;
    if (!w) return undefined;
    if (w.flight) {
      const { pos, prev, heading } = w.flight;
      const [x, y, z] = pos.map((v, k) => (prev[k]! + (v - prev[k]!) * part) / WORLD_PER_UNIT);
      return zeppelinView([x!, y!, z!], heading, this.far);
    }
    const heading = aim?.heading ?? stepHeading(w.wantHeading, castle.start.type);
    const below = castle.cells[castle.cellGrid[w.b * GRID_COLS + w.c]!]?.type;
    return weaponView(castle, { type: w.type, b: w.b, c: w.c, below }, heading, aim?.elevation ?? w.wantElevation, w.elevation);
  }

  private towerCell() { return this.castles[this.mine]!.cells.find((c) => c?.type === TYPE_MAGIC_TOWER); }

  private orbit(side: number): Orbit {
    let orbit = this.orbits.get(side);
    if (!orbit) {
      const spot = middle(this.castles[side]!);
      orbit = new Orbit(side === this.mine ? firstYaw(spot) : yawTo(middle(this.castles[this.mine]!), spot), this.farthest[side]!);
      this.orbits.set(side, orbit);
    }
    return orbit;
  }

  // ---- moving the view ----

  /** A drag over a picture `height` pixels high. `zoom`: with both buttons. The scene follows the pointer. */
  drag(dx: number, dy: number, height: number, zoom = false): void {
    const { view } = this, k = DRAG_HEIGHT / height;
    if (view.name === 'castle') {
      this.orbit(view.side).drag(k * dx, k * dy, zoom);
    } else if (view.name === 'weapon') {
      const w = this.castles[this.mine]!.weapons[view.slot], from = this.goal();
      if (w && !w.flight && from) this.looking = lookAround(w.type, from, k * dx, k * dy);
    } else if (view.name === 'free') {
      if (zoom) this.camera.zoom(1 + (k * dy) / 300);
      else this.camera.turn(-FREE_DRAG * k * dx, -FREE_DRAG * k * dy);
    }
  }

  /** The button or finger is up: the look around from a weapon ends. */
  letGo(): void { this.looking = undefined; }

  turn(yaw: number, pitch: number): void {
    if (this.view.name === 'castle') {
      this.orbit(this.view.side).turn(-yaw, pitch);
      return;
    }
    this.free();
    this.camera.turn(yaw, pitch);
  }

  pan(right: number, forward: number): void {
    this.free();
    this.camera.pan(right, forward);
  }

  zoom(factor: number): void {
    const { view } = this;
    if (view.name === 'castle') {
      const orbit = this.orbit(view.side);
      orbit.move(orbit.distance * (factor - 1));
    } else if (view.name === 'weapon') {
      if (Math.abs(factor - 1) > SWITCH_ZOOM) this.wide = factor > 1;
    } else if (view.name === 'free') this.camera.zoom(factor);
  }
}
