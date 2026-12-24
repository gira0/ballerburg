// How a damaged, unfinished or destroyed building looks (P8.4fd), after FUN_00464490 (damage and building),
// FUN_0044a550 (ruins) and the model tables that FUN_00431ae0 fills (models 0x221eb50, shadows 0x221d950).
import { FULL_DURABILITY } from '../damage.js';

const FULL_SHARE = 0x100;

/** Durability as a share of the full value in 256ths, the way the game rounds it. */
export function durabilityShare(type: number, durability: number): number {
  const full = FULL_DURABILITY[type] ?? 0;
  return full > 0 ? Math.floor((durability * FULL_SHARE) / full) : FULL_SHARE;
}

/** Damaged model to show: 0 for the whole building, then 1 (least) to `stages` (most damaged). */
export function damageStage(share: number, stages: number): number {
  if (stages === 0) return 0;
  const step = Math.floor(FULL_SHARE / (stages + 1));
  return Math.max(0, stages - Math.max(0, Math.floor(share / step)));
}

/**
 * The same while a building is under construction. `left` is the share of the building time still to go, 0..1: the
 * durability it has not gained yet does not count as damage.
 */
export function constructionStage(type: number, durability: number, left: number, stages: number): number {
  if (stages === 0) return 0;
  const full = FULL_DURABILITY[type]!;
  const step = Math.floor(FULL_SHARE / (stages + 1));
  const built = Math.floor(((FULL_SHARE - Math.floor(left * FULL_SHARE)) * full) / FULL_SHARE);
  const share = Math.trunc(((durability - built + full) * FULL_SHARE) / full);
  return Math.min(stages, Math.max(0, stages - Math.trunc((share - (step >> 1)) / step)));
}

/**
 * Name of a building's damaged model, from the name of its whole one (`..._z0`). The game shares some: from the second
 * stage on the wall ends 2a and 3 use those of 4, and the magician's tower keeps its whole model in stage 1.
 */
export function damagedModel(whole: string, stage: number): string {
  if (stage === 0 || (stage === 1 && whole.startsWith('magierturm'))) return whole;
  const name = stage > 1 ? whole.replace(/^(mauer(?:klein|gross))_(?:2a|3)_/, '$1_4_') : whole;
  return name.replace(/_z0$/, `_z${stage}`);
}

/** Name of the shadow for a building's stage: walls 2a and 3 use that of 4, and the first stage still casts the whole one. */
export function shadowModel(whole: string, stage: number): string {
  const name = whole.replace(/^(mauer(?:klein|gross))_(?:2a|3)_/, '$1_4_');
  // The palace has four stages and shadows for the last two only.
  const kept = whole.startsWith('palast') ? 2 : 1;
  return stage <= kept ? name : name.replace(/_z0$/, `_z${stage}`);
}

export interface Ruin {
  readonly model: string;
  /** Ground picture under the rubble. */
  readonly ground: string;
}
const ruin = (model: string, ground: number): Ruin => ({ model, ground: `ruine${ground}` });
const WALL = ruin('ruine_1x1_1_lp', 1), TOWER = ruin('ruine_1x1_2_lp', 1), LARGE = ruin('ruine_2x2_2_lp', 3), WEAPON = ruin('waffen_ruine', 3);

/** What is left of a type (table 0x52f860; ground pictures 0x221d3c0). */
const RUINS: Readonly<Record<number, Ruin>> = {
  0: WALL, 1: WALL, 2: WALL, 3: WALL, 4: WALL, 5: WALL, 6: WALL, 7: WALL, 8: WALL, 9: WALL, 10: WALL, 11: WALL,
  12: TOWER, 13: TOWER, 15: LARGE, 16: LARGE, 17: LARGE,
  18: ruin('bauernhaus_ruine', 2), 19: ruin('kneipe_ruine', 2), 20: LARGE, 21: ruin('pulverfabrik_ruine', 2),
  22: ruin('schmiede_ruine', 2), 24: ruin('schatzkammer_ruine', 2), 25: ruin('windmuehle_ruine', 3),
  26: ruin('erfinder_ruine', 2), 27: ruin('magierturm_ruine', 3), 28: ruin('statue_ruine', 1), 29: ruin('palast_ruine', 3),
  30: WEAPON, 31: { ...WEAPON, ground: 'ruine2' }, 32: { ...WEAPON, ground: 'ruine2' }, 33: WEAPON,
};
export const RUIN_LIST: readonly Ruin[] = Object.values(RUINS);

export function ruinOf(type: number): Ruin | undefined { return RUINS[type]; }

/** Buildings turn their ruin with them; walls, towers and weapons leave rubble in any quarter turn. */
export function ruinTurnsWithBuilding(type: number): boolean { return type >= 0x0f && type <= 0x1f; }
