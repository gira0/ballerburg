// Which clip the game plays at which event (P8.4g, from notes/P5.8-event-video-map.md). Names only: the files are the
// user's own, converted by `npm run assets`. A clip that is not there is left out without a word.

import { LEVELS, type Mission } from './campaign/missions.js';

/** Once per program start, before the main menu (E1). */
export const INTRO = 'Intro';

/** Mission start (E2, table at 0x5364f7): the ten weapon clips, by `chapter_level`. */
const MISSION_CLIPS: Readonly<Record<string, string>> = {
  '1_2': 'LangerFritz', '1_6': 'Trebuchet',
  '2_1': 'AtlantischeBallista', '2_2': 'Feuerballista', '2_3': 'Zeppelin', '2_5': 'HeisseGina',
  '3_1': 'Doppelkanone', '3_2': 'DickeLuise',
  '4_1': 'Hoellenorgel', '4_2': 'Raketenwerfer2',
};

export const missionClip = ({ chapter, level }: Mission): string | undefined => MISSION_CLIPS[`${chapter}_${level}`];

/** Winning the last mission of a campaign (E3). */
export const chapterEndClip = ({ chapter, level }: Mission): string | undefined =>
  level === LEVELS ? `Kampagne${chapter}` : undefined;

/** The converted file of a clip among the files of the chosen folder, whatever the case of its name. */
export function findClip<F extends { name: string }>(files: Iterable<F>, clip: string): F | undefined {
  const wanted = `${clip}.webm`.toLowerCase();
  return [...files].find((f) => f.name.toLowerCase() === wanted);
}
