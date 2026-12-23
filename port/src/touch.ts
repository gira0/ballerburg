// Touch controls of the browser page (P8.7b). Pure helpers, so they run in node without a browser:
// the aim steps shared by the keyboard and the on-screen buttons, and the timing of a held button.
import { clampAim, type Aim } from './aim.js';

export type AimStep = 'left' | 'right' | 'up' | 'down' | 'weaker' | 'stronger';

/** One press of a key or button: heading and elevation in 1/4096 turns, power on the page's scale. */
export const AIM_STEPS: Readonly<Record<AimStep, Readonly<Partial<Aim>>>> = {
  left: { heading: -64 },
  right: { heading: 64 },
  up: { elevation: 16 },
  down: { elevation: -16 },
  weaker: { power: -1 },
  stronger: { power: 1 },
};

/** Keyboard keys of the same steps. */
export const AIM_KEYS: Readonly<Record<string, AimStep>> = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', '[': 'weaker', ']': 'stronger',
};

export function stepAim(aim: Aim, step: AimStep): Aim {
  const d = AIM_STEPS[step];
  return clampAim({
    heading: aim.heading + (d.heading ?? 0),
    elevation: aim.elevation + (d.elevation ?? 0),
    power: aim.power + (d.power ?? 0),
  });
}

/** A held button steps at once, again after HOLD_DELAY ms, then every HOLD_INTERVAL ms, and after HOLD_SLOW_STEPS
 * repeats every HOLD_FAST ms, so that a long range (power up to 255 in P8.3mc) takes seconds. */
export const HOLD_DELAY = 350;
export const HOLD_INTERVAL = 60;
export const HOLD_SLOW_STEPS = 12;
export const HOLD_FAST = 16;

/** Timer functions of the caller (the page passes setTimeout and clearTimeout, the tests a fake clock). */
export interface Timers {
  set(run: () => void, ms: number): number;
  clear(id: number): void;
}

/** Repeats `run` while a button is held. A second start replaces the first, so one button at most repeats. */
export class HoldRepeat {
  private timer: number | undefined;

  constructor(private readonly timers: Timers) {}

  start(run: () => void): void {
    this.stop();
    let repeats = 0;
    const again = (): void => {
      repeats += 1;
      this.timer = this.timers.set(again, repeats < HOLD_SLOW_STEPS ? HOLD_INTERVAL : HOLD_FAST);
      run();
    };
    this.timer = this.timers.set(again, HOLD_DELAY);
    run();
  }

  stop(): void {
    if (this.timer !== undefined) this.timers.clear(this.timer);
    this.timer = undefined;
  }
}

/** Only a mouse click on the level fires. A finger or pen on the level aims; the Fire button fires. */
export function clickFires(pointerType: string): boolean {
  return pointerType !== 'touch' && pointerType !== 'pen';
}
