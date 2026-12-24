// The compass of the battle screen (P8.4fi; 0x458dd0): the other castles, the four letters and the wind on a disc that turns
// with the camera. Checked against the painter in an emulator (tools_src/battle_hud_vectors.py).
import type { Wind } from '../shotPhysics.js';

export type Spot = readonly [number, number];

const CENTRE: Spot = [909, 111];
const CASTLES = 90, LETTERS = 96;
/** The arrow: its point, its notch and the two ends of its wings, which are 0.15 rad to the sides. */
const TIP = 48, NOTCH = 63, WINGS = 70, SPREAD = 0.15;

/** Point on the disc in the direction (dx, dz) of the world. Up is where the camera looks. */
function onDisc(dx: number, dz: number, yaw: number, radius: number, aside = 0): [number, number] {
  const turn = Math.atan2(dx, dz) - yaw + aside;
  return [CENTRE[0] + radius * Math.sin(turn), CENTRE[1] - radius * Math.cos(turn)];
}

/** Corner of a castle's 26 x 30 marker, for a castle (dx, dz) away. */
export function castleMarker(dx: number, dz: number, yaw: number): [number, number] {
  const [x, y] = onDisc(dx, dz, yaw, CASTLES);
  return [Math.trunc(x) - 13, Math.trunc(y) - 15];
}

/** North, east, south and west: their place in ml_phrasen.dat and in the world. */
export const LETTERS_AT = [
  { phrase: 269, letter: 'N', way: [0, -1] }, { phrase: 270, letter: 'O', way: [-1, 0] },
  { phrase: 271, letter: 'S', way: [0, 1] }, { phrase: 272, letter: 'W', way: [1, 0] },
] as const;

/** Middle of the top of a letter. */
export function letterSpot([dx, dz]: Spot, yaw: number): [number, number] {
  const [x, y] = onDisc(dx, dz, yaw, LETTERS);
  return [Math.trunc(x), Math.trunc(y) - 11];
}

/**
 * The corners of the arrow for a wind: it lies on the side the wind comes from and points to the middle. The original
 * mirrors the x part of a storm here, but not for the balls; the port shows the wind that the balls meet.
 */
export function windArrow([wx, wz]: Wind, yaw: number): [number, number][] {
  const at = (radius: number, aside = 0): [number, number] => onDisc(-wx, -wz, yaw, radius, aside);
  return [at(TIP), at(WINGS, SPREAD), at(NOTCH), at(WINGS, -SPREAD)];
}
export const WIND_COLOUR = 'rgb(231 61 61 / 78%)';
/** The wind of the chosen weapon's last shot, in the weapon view. */
export const LAST_WIND_COLOUR = 'rgb(61 181 242 / 78%)';
