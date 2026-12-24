// The original's keys (P8.5m, notes/P8.5m-original-keys.md), free of the DOM: the number pad, the aim steps of one key
// press and the walk through the weapon list.
import type { Aim } from './aim.js';
import { actionFor, type Action, type Keys } from './settings.js';
import { stepWeapon, usesElevation } from './ui/hudModel.js';

/**
 * The number pad doubles other keys (key table 0x47eef0). It is read by the key's place, so that the digits of the pad
 * are not the weapon numbers. These second keys are fixed.
 */
const PAD: Readonly<Record<string, Action>> = {
  Numpad0: 'fire', Numpad1: 'impact', Numpad2: 'down', Numpad3: 'nextWeapon', Numpad4: 'left', Numpad6: 'right',
  Numpad7: 'reset', Numpad8: 'up', Numpad9: 'prevWeapon',
};

/** Number pad + and - set the tax (0x486cf0, 0x486d30), in steps of 5 percent. */
export const PAD_TAX: Readonly<Record<string, number>> = { NumpadAdd: 5, NumpadSubtract: -5 };

export function actionOf(keys: Keys, event: { key: string; code: string }): Action | undefined {
  if (event.code in PAD_TAX) return undefined;
  return PAD[event.code] ?? actionFor(keys, event.key);
}

const AIM: Partial<Record<Action, readonly [turn: number, raise: number]>> = {
  left: [1, 0], right: [-1, 0], up: [0, 1], down: [0, -1],
};

export const isAimKey = (action: Action): boolean => action in AIM || action === 'weaker' || action === 'stronger';

/**
 * The aim after one press: half a degree, one unit of powder or one degree of a mortar's angle. With `fast` (Ctrl) eight
 * times as far, the angle four times (0x40fc66, 0x4101c7). Undefined for a key that does not aim.
 */
export function aimKey(aim: Aim, action: Action, type: number, mode: number, fast: boolean): Aim | undefined {
  if (action === 'weaker' || action === 'stronger') {
    return { ...aim, power: aim.power + (action === 'weaker' ? -1 : 1) * (fast ? 8 : 1) };
  }
  const step = AIM[action];
  if (step === undefined) return undefined;
  return stepWeapon(aim, type, mode, step[0] * (fast ? 8 : 1), step[1] * (fast ? (usesElevation(type) ? 4 : 8) : 1));
}

/**
 * The weapon `by` places further in the weapon list, round the ends (0x4863a0). Undefined for an empty list. A current
 * slot that is not in the list counts as before the first.
 */
export function cycleSlot(list: readonly number[], current: number, by: 1 | -1): number | undefined {
  const at = list.indexOf(current);
  return list[at < 0 ? (by > 0 ? 0 : list.length - 1) : (at + by + list.length) % list.length];
}

/** The place in the list that a weapon key chooses, from 0, or undefined. */
export function weaponNumber(action: Action): number | undefined {
  const match = /^weapon([1-8])$/.exec(action);
  return match ? Number(match[1]) - 1 : undefined;
}
