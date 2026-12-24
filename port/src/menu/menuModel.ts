// What the menu page shows (P8.5f): pure functions over the profiles, so that the page only draws.

import { CAMPAIGNS, LEVELS, MISSIONS, isUnlocked, isWon, type Mission } from '../campaign/missions.js';
import type { Profile } from '../campaign/profiles.js';
import { FREE_CHAPTER_LEVELS } from '../campaign/freePlay.js';

export interface LevelEntry extends Mission {
  won: boolean;
  best?: number;
}

export interface CampaignEntry {
  chapter: number;
  name: string;
  /** Open levels only: the game leaves locked ones out of the list. */
  levels: LevelEntry[];
  locked: number;
}

export function campaignMenu(profile: Profile): CampaignEntry[] {
  return CAMPAIGNS.map((name, c) => {
    const levels = MISSIONS.filter((m) => m.chapter === c + 1 && isUnlocked(profile.mask, m)).map((m) => {
      const best = profile.best[c * LEVELS + m.level - 1];
      return { ...m, won: isWon(profile.mask, m), ...(best === undefined ? {} : { best }) };
    });
    return { chapter: c + 1, name, levels, locked: LEVELS - levels.length };
  });
}

export const freeModes = (): readonly { mode: number; name: string; parMinutes: number }[] => FREE_CHAPTER_LEVELS;
