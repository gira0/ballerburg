// What the match does to the land around the castles (P8.4fm; notes/P8.4fm-night-flags-shake.md): time of day, wind in flags,
// sails and clouds, and trees that shots burn. Reads the match, never changes it. No DOM.
import { hourOf } from '../sim/daytime.js';
import type { Sim } from '../sim/state.js';
import { windAt } from '../sim/wind.js';
import { STILL, advance, type MotionState } from './motion.js';
import { burnTrees, type Tree } from './scenery.js';

/** Hit types (weapon id - 0x22, and the explosions 0x14..0x18) that burn trees down at once: byte 0x535258[type] is not 0. */
const BURNS_DOWN: ReadonlySet<number> = new Set([1, 3, 0x0a, 0x0b, 0x0f, 0x16]);

/** Longest step of the moving parts: a hidden page draws nothing for a while. */
const LONGEST_STEP = 0.25;

export class MatchNature {
  motion: MotionState = STILL;
  trees: readonly Tree[];

  constructor(private readonly sim: Sim, trees: readonly Tree[]) {
    this.trees = trees;
  }

  /** Hour for BattleView.setHour. */
  get hour(): number { return hourOf(this.sim); }

  /** Moves flags, sails and clouds on by the time since the last picture. */
  step(seconds: number): void {
    const [x, z] = windAt(this.sim, this.sim.clock);
    this.motion = advance(this.motion, Math.min(LONGEST_STEP, Math.max(0, seconds)), { x, z, strength: this.sim.magic.weather.sky });
  }

  /** A hit of `type` at x, z (world units) burns the trees within `radius` (0x40ae11). */
  scorch(type: number, x: number, z: number, radius: number): void {
    this.trees = burnTrees(this.trees, x, z, radius, BURNS_DOWN.has(type) ? 2 : 1);
  }
}
