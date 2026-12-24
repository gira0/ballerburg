// Camera shake of a running match (P8.4ea; notes/P8.4fm-night-flags-shake.md): collects the shocks of a tick from the match
// for cameraShake.ts and gives the camera's offset per picture. Reads the match, never changes it. No DOM.
import {
  LAUNCH_SHOCK, ShakeMap, earthquakeShock, removalShock, shakeCamera, type CameraPosition, type ShakeView, type ShotShocks,
} from '../cameraShake.js';
import { Lcg } from '../computerOpponent.js';
import { footprint } from '../removal.js';
import { SPELL } from '../spells.js';
import { shieldCentre, type SpellRecord } from '../sim/magic.js';
import { STATE } from '../sim/queue.js';
import { cellCentre, isBall, squareAt, weaponCentre, type BallRecord, type Sim, type SimAction, type SimEvent } from '../sim/state.js';
import { FIRST_WEAPON } from '../sim/tables.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

/** The match and the shake map reach this far from the middle, half as far as the drawn land. Render units. */
const FIELD = 0x8000 / WORLD_PER_UNIT;

type Shaking = BallRecord | SpellRecord;
const isQuake = (a: SimAction): a is SpellRecord => a.state === STATE.spell && a.type === SPELL.EARTHQUAKE;

export class MatchShake {
  readonly map = new ShakeMap();
  /** Not the match's generator: the frame rate must not change the match. */
  private readonly rng = new Lcg(1);
  private readonly rand = (): number => this.rng.next();
  /** Shocks since the last tick, added after the waves have moved on. */
  private shocks: [x: number, z: number, strength: number][] = [];
  /** Balls and earthquakes in the queue after the last tick. */
  private known: readonly Shaking[];

  constructor(private readonly sim: Sim, private readonly strengths: ShotShocks) { this.known = this.shaking(); }

  private shaking(): Shaking[] { return (this.sim.actions as SimAction[]).filter((a): a is Shaking => isBall(a) || isQuake(a)); }

  event(e: SimEvent): void {
    const { castles } = this.sim;
    if (e.kind === 'launch') {
      const castle = castles[e.side]!, w = castle.weapons[e.slot];
      if (w) this.shocks.push([...weaponCentre(castle, w), LAUNCH_SHOCK]);
    } else if (e.kind === 'landed') {
      this.shocks.push([e.at[0], e.at[2], this.strengths.impact(e.type - FIRST_WEAPON, e.end === 'left')]);
    } else if (e.kind === 'removal' && e.what.kind === 'effect') {
      const { owner, type, b, c } = e.what;
      this.shocks.push([...cellCentre(squareAt(castles[owner]!.start, footprint(type), b, c)), removalShock(type)]);
    }
  }

  /** Call after every tick of the match. */
  tick(): void {
    this.map.step();
    const now = this.shaking(), ran = this.sim.clock - 1;
    // A record that is gone ended in this tick, and a ball keeps the place of its last step.
    for (const a of new Set([...this.known, ...now])) {
      if (a.start >= ran) continue;
      if (isBall(a)) this.shocks.push([a.ball.pos[0], a.ball.pos[2], this.strengths.flight(a.ball.type - FIRST_WEAPON)]);
      else this.sim.castles.forEach((castle, i) => {
        const [x, , z] = shieldCentre(castle);
        this.shocks.push([x, z, earthquakeShock(i, (a as SpellRecord).spell.target)]);
      });
    }
    this.known = now;
    for (const shock of this.shocks.splice(0)) this.map.add(...shock);
  }

  /**
   * Offset of the next picture's camera from its resting place `eye`, render units. The port's camera can stand outside the
   * field, as behind a castle at its rim; there the nearest cell of the field counts.
   */
  shift(eye: CameraPosition, view: ShakeView = 'normal'): CameraPosition {
    const inField = (v: number): number => Math.min(FIELD - 1, Math.max(-FIELD, v));
    const from: CameraPosition = [inField(eye[0]), eye[1], inField(eye[2])];
    const at = shakeCamera(this.map, from, view, this.rand);
    return [at[0] - from[0], at[1] - from[1], at[2] - from[2]];
  }
}
