// The movie list of Extras > Movies (P8.4ga; P2.9a "Extra: the movie list uses the same mask", P4.6o).
// Intro is always listed. Each other clip is listed once the mission it belongs to is won in the profile's mask.
// Superwaffe (index 30) has no file on the media and no menu path, so it is not listed.

import { MISSIONS, isWon, type Mission } from './campaign/missions.js';
import { chapterEndClip, INTRO, missionClip } from './videos.js';

export interface Movie {
  /** Clip name, as in the converted file `<clip>.webm`. */
  clip: string;
  /** The mission whose win lists the clip; undefined for the Intro. */
  mission?: Mission;
}

/** Every clip of the list, in the order of the missions. */
export const MOVIES: readonly Movie[] = [
  { clip: INTRO },
  ...MISSIONS.flatMap((m): Movie[] => {
    const weapon = missionClip(m);
    const ending = chapterEndClip(m);
    return [
      ...(weapon ? [{ clip: weapon, mission: m }] : []),
      ...(ending ? [{ clip: ending, mission: m }] : []),
    ];
  }),
];

/** The clips a profile with this mask can play, in list order. */
export function listedMovies(mask: number): Movie[] {
  return MOVIES.filter((movie) => movie.mission === undefined || isWon(mask, movie.mission));
}
