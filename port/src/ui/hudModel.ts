// The numbers behind the battle screen, free of the DOM (P8.4fh): counters, gauges, the aim steps of the weapon view
// and the two castle maps.
import type { Aim } from '../aim.js';
import { castleGridToWorld } from '../castles.js';
import { HEADING_STEPS, headingStep, stepHeading } from '../cpuAim.js';
import { GRID_COLS, GRID_ROWS } from '../removal.js';
import type { SimCastle } from '../sim/state.js';
import { worldToGrid } from './matchControls.js';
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

/** The two counters of the weapon view: direction in degrees, and powder or angle. */
export function counters(aim: Aim, type: number, mode: number): { heading: number; value: number } {
  return {
    heading: Math.floor(headingStep(aim.heading, mode) / 2) % 360,
    value: usesElevation(type) ? Math.round(aim.elevation / 11) : aim.power,
  };
}

export const digits = (value: number): number[] => String(Math.min(999, Math.max(0, value))).padStart(3, '0').split('').map(Number);

/** The weapon condition gauge: a weapon is lost at half its strength, so half is empty (never below 1 %). */
export const conditionPercent = (durability: number, full: number): number =>
  full > 0 ? Math.min(100, Math.max(1, Math.round((200 * durability) / full - 100))) : 1;

/** Cell of a castle's grid under a point of the own map, or undefined outside the grid. */
export function ownMapCell(px: number, py: number): [number, number] | undefined {
  const b = Math.floor((px - 1) / MAPS.cell), c = Math.floor((py - 1) / MAPS.cell) - MAPS.down;
  return b >= 0 && b < GRID_ROWS && c >= 0 && c < GRID_COLS ? [b, c] : undefined;
}

const middle = (castle: SimCastle): [number, number] => castleGridToWorld(castle.start, GRID_ROWS / 2, GRID_COLS / 2);

/**
 * A world point on the other castle's map. The map is centred on that castle and turned like the own one, so that it
 * shows the castle as it stands seen from `viewer`'s grid.
 */
export function enemyMapPoint(viewer: SimCastle, other: SimCastle, x: number, z: number): [number, number] {
  const [b, c] = worldToGrid(viewer, x, z), [mb, mc] = worldToGrid(viewer, ...middle(other));
  return [MAPS.size / 2 + (b - mb) * MAPS.cell, MAPS.size / 2 + (c - mc) * MAPS.cell];
}

/** The world point under a point of the other castle's map. */
export function enemyMapWorld(viewer: SimCastle, other: SimCastle, px: number, py: number): [number, number] {
  const [mb, mc] = worldToGrid(viewer, ...middle(other));
  const b = mb + (px - MAPS.size / 2) / MAPS.cell, c = mc + (py - MAPS.size / 2) / MAPS.cell;
  const [ox, oz] = castleGridToWorld(viewer.start, 0, 0);
  const [bx, bz] = castleGridToWorld(viewer.start, 1, 0), [cx, cz] = castleGridToWorld(viewer.start, 0, 1);
  return [ox + (b * (bx - ox) + c * (cx - ox)), oz + (b * (bz - oz) + c * (cz - oz))];
}

