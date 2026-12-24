// The 32 campaign missions, their stages and the unlock rule (P8.5f; P2.9, P2.9a, P2.9c).

import { judge, type GoalState, type Verdict } from './goals.js';
import type { LevelRecord } from './levelRecord.js';

export const CAMPAIGNS = ['Wald', 'Wüsten', 'Eis', 'Vulkan'] as const;
export const LEVELS = 8;

export interface Mission {
  /** 1..4 */
  chapter: number;
  /** 1..8 */
  level: number;
}

export const MISSIONS: readonly Mission[] = CAMPAIGNS.flatMap((_, c) =>
  Array.from({ length: LEVELS }, (_, n) => ({ chapter: c + 1, level: n + 1 })));

/** Bit of a mission in a profile's mask (FUN_004290b0). */
export function missionIndex({ chapter, level }: Mission): number {
  if (!Number.isInteger(chapter) || chapter < 1 || chapter > CAMPAIGNS.length) throw new RangeError('chapter 1..4');
  if (!Number.isInteger(level) || level < 1 || level > LEVELS) throw new RangeError('level 1..8');
  return (chapter - 1) * LEVELS + (level - 1);
}

export const isWon = (mask: number, m: Mission): boolean => ((mask >>> missionIndex(m)) & 1) === 1;

/** Level 1 is always open; level n + 1 opens once level n of the same campaign is won (FUN_00483460). */
export function isUnlocked(mask: number, m: Mission): boolean {
  return m.level === 1 || isWon(mask, { chapter: m.chapter, level: m.level - 1 });
}

/** Missions with a second record, from the flag table at 0x5364b7 (P8.3cg). */
const TWO_STAGE = new Set(['2_1', '2_4', '2_5', '2_6', '3_2', '3_5', '4_1', '4_5', '4_6']);

export const stageCount = (m: Mission): number => (TWO_STAGE.has(`${m.chapter}_${m.level}`) ? 2 : 1);

/** Name of a stage's record in the archive directory. */
export const recordName = (chapter: number, level: number, stage: number): string =>
  `Data\\Kampagne\\Lv${chapter}_${level}_${stage}.odn`;

export interface MissionRun {
  mission: Mission;
  stages: readonly LevelRecord[];
  /** Index of the running stage. */
  stage: number;
}

export function startMission(mission: Mission, stages: readonly LevelRecord[]): MissionRun {
  if (stages.length !== stageCount(mission)) throw new RangeError(`mission needs ${stageCount(mission)} records`);
  return { mission, stages, stage: 0 };
}

/**
 * Judges the running stage. Winning a stage that has a successor moves to it and leaves the mission open
 * (FUN_004174b0, 0x417612). Elapsed time is not reset between stages (UNVERIFIED).
 */
export function judgeMission(run: MissionRun, state: GoalState): Verdict & { nextStage?: true } {
  const v = judge(run.stages[run.stage]!, state, run.mission.chapter, run.mission.level);
  if (v.outcome === 'won' && run.stage + 1 < run.stages.length) {
    run.stage++;
    return { outcome: 'open', nextStage: true };
  }
  return v;
}
