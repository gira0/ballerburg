// The numbers behind the battle screen, free of the DOM (P8.4fh): counters, the aim steps of the weapon view
// and the squares of the own map.
import type { Aim } from '../aim.js';
import { HEADING_STEPS, headingStep, stepHeading } from '../cpuAim.js';
import { GRID_COLS, GRID_ROWS } from '../removal.js';
import { MAPS } from './hudLayout.js';

/** The right counter and the up and down buttons set the elevation of these two weapons, else the power (0x45cb60). */
export const usesElevation = (type: number): boolean => type === 0x2b || type === 0x2c;

/** The aim after `turn` steps of half a degree (positive: the left button) and `raise` steps of the right counter. */
export function stepWeapon(aim: Aim, type: number, mode: number, turn: number, raise: number): Aim {
  const step = (((headingStep(aim.heading, mode) + turn) % HEADING_STEPS) + HEADING_STEPS) % HEADING_STEPS;
  const next = { ...aim, heading: turn === 0 ? aim.heading : stepHeading(step, mode) };
  if (usesElevation(type)) next.elevation = aim.elevation + 11 * raise;
  else next.power = aim.power + raise;
  return next;
}

/**
 * The two counters of the weapon view: direction in degrees, and powder or angle. The direction is rounded up to whole
 * degrees, as 0x452480 does (360 - floor(aim / 2)). Its last digit is a drum that turns with the half degrees: `roll` is
 * how far it has turned, in digit heights from 0 (the drum's own position of the angle mod 10 degrees, 0x452480).
 */
export function counters(aim: Aim, type: number, mode: number): { heading: number; roll: number; value: number } {
  const half = headingStep(aim.heading, mode);
  return {
    heading: Math.ceil(half / 2) % 360,
    roll: (half % 20) / 2,
    value: usesElevation(type) ? Math.round(aim.elevation / 11) : aim.power,
  };
}

/** The colour the game draws a counter in while it shows the last shot's aim: 0xc0c0c0, against white. */
export const SHOT_GREY = 0xc0 / 0xff;

/**
 * Which counters are grey (0x452813..0x4529fc): the direction when it is that of the weapon's last shot and the angle is
 * too, the second counter when its powder or angle is. A last angle of 0, as before the first shot, counts as equal.
 */
export function greyCounters(
  aim: Aim, lastShot: { readonly heading: number; readonly elevation: number; readonly power: number }, type: number, mode: number,
): { direction: boolean; value: boolean } {
  const sameElevation = lastShot.elevation === 0 || Math.round(aim.elevation / 11) === lastShot.elevation;
  return {
    direction: headingStep(aim.heading, mode) === lastShot.heading && sameElevation,
    value: usesElevation(type) ? sameElevation : aim.power === lastShot.power,
  };
}

export const digits = (value: number): number[] => String(Math.min(999, Math.max(0, value))).padStart(3, '0').split('').map(Number);

/** Cell of a castle's grid under a point of the own map, or undefined outside the grid. */
export function ownMapCell(px: number, py: number): [number, number] | undefined {
  const b = Math.floor((px - 1) / MAPS.cell), c = Math.floor((py - 1) / MAPS.cell) - MAPS.down;
  return b >= 0 && b < GRID_ROWS && c >= 0 && c < GRID_COLS ? [b, c] : undefined;
}
