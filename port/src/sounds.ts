// Which of the game's sounds belongs to which event of the browser match (P8.4b; notes/P8.4b-match-sounds.md).
// Pure functions: no DOM, no audio output (that is soundPlayer.ts) and no game bytes. The per-weapon sound tables
// are read from the user's own EXE, the WAV files from their converted cpr folder, music from their Sound folder.

import { CELL } from './collision.js';
import type { CprRecord } from './assetFolder.js';
import type { FiredShot } from './play.js';
import { VIEW_CENTRE } from './match.js';

/** Sound key of each sound index (table built by FUN_004a8550, notes/P5.6-sound-music-triggers.md). '' = empty slot. */
export const SOUND_KEYS: readonly string[] = [
  'weaponfx\\katapult_horizontal', 'weaponfx\\ballista_ausrichten', 'weaponfx\\ballista_ausrichten_schwer',
  'weaponfx\\kanone_horizontal', '', '', 'weaponfx\\katapult_spannen', 'weaponfx\\katapult_spannen_schwer',
  'weaponfx\\ballista_spannen', 'weaponfx\\ballista_spannen_schwer', 'weaponfx\\feuer_leise', '',
  'weaponfx\\zeppelin_motor', 'weaponfx\\katapult_abschuss', 'weaponfx\\katapult_abschuss_schwer',
  'weaponfx\\ballista_abschuss', 'weaponfx\\ballista_abschuss_schwer', 'weaponfx\\kanone_abschuss',
  'weaponfx\\rakete_flug', 'weaponfx\\kanone_abschuss_schwer', 'weaponfx\\hoellenorgel_abschuss',
  'weaponfx\\zeppelin_abwurf_luke', 'weaponfx\\zeppelin_pff2', 'weaponfx\\pfeifen', 'weaponfx\\pfeifen_feuer',
  'weaponfx\\pfeifen_short', 'weaponfx\\pfeifen_leicht', 'weaponfx\\pfeifen_laut', 'weaponfx\\raketenflug_loop',
  'weaponfx\\pfeifen_bombe', 'weaponfx\\aufschlag_fels_dreck', 'weaponfx\\aufschlag_feuer', '',
  'weaponfx\\aufschlag_kugel_dreck1', 'weaponfx\\aufschlag_speer', 'weaponfx\\aufschlag_kugel_dreck',
  'weaponfx\\aufschlag_kugel_gewaltig', 'weaponfx\\aufschlag_speer_gewaltig', 'weaponfx\\aufschlag_bombe',
  'weaponfx\\aufschlag_fels_splitter', '', 'weaponfx\\aufschlag_kugel_splitter',
  'weaponfx\\aufschlag_kugel_gewaltig_splitter', 'weaponfx\\aufschlag_fels_gewaltig_splitter',
  'weaponfx\\fontaine', 'weaponfx\\fontaine_zischen', 'umweltfx\\eisberg', 'weaponfx\\fontaine_klein',
  'weaponfx\\fontaine_gewaltig', 'umweltfx\\schlange', 'zauberfx\\platzregen2-loopbar',
  'umweltfx\\zeppelin explodiert', 'umweltfx\\zeitpiepen', 'umweltfx\\env_maus_fehler',
  'zauberfx\\metallschild2_short', 'zauberfx\\nebel', 'umweltfx\\feuerherd',
  'umweltfx\\infomeldung_eingetroffen', 'zauberfx\\zauberspruch', 'zauberfx\\sturm', 'zauberfx\\sturm sand',
  'umweltfx\\abreissen+einsturzsound', 'umweltfx\\baugeraeusch', 'umweltfx\\reparierensound', 'umweltfx\\hund',
  'umweltfx\\windmühle', 'mousefx\\ingame_mouse-over', 'weaponfx\\superwaffe', 'mousefx\\standardbutten_klick',
  'mousefx\\großer_menuebutten_mouse_over', 'mousefx\\großer menuebutten klick', 'umweltfx\\alienoid',
  'umweltfx\\alienei', 'umweltfx\\alarm kurz', 'mousefx\\popupmenue öffnen',
  'mousefx\\popupmenue eintrag auswählen', 'mousefx\\neue chatmessage', '',
  'mousefx\\großer gruener bereitbutten', 'mousefx\\großer gruener startbutten', 'mousefx\\zeppelin_menue_klick',
  'mousefx\\infozeile_auf_zu', '', 'umweltfx\\frosch', 'umweltfx\\wolf', 'zauberfx\\vulkanzauber',
  'zauberfx\\kristalle_bauen_zerspringen', 'zauberfx\\eiszauber kälte', 'zauberfx\\blitz', 'zauberfx\\erdbeben',
  'zauberfx\\pesthauch', 'umweltfx\\vogel', 'umweltfx\\adler', 'umweltfx\\lava', 'umweltfx\\seeloewe',
  'umweltfx\\universalgenie_tonal', 'umweltfx\\bauernhaus', 'umweltfx\\steinmetz', 'umweltfx\\kneipe',
  'umweltfx\\schatzkammer', 'umweltfx\\magierturm', 'umweltfx\\palast', 'umweltfx\\waffenschmiede',
  'umweltfx\\götterstatue', 'umweltfx\\munitionsfabrik',
];

/** Indices the page plays by itself (notes/P5.6c-sound-index-writers.md sections 1 and 2). */
export const SOUND = {
  bomb: 0x26, error: 0x35, collapse: 0x3d, hover: 0x42, click: 0x44, popupOpen: 0x4a, popupChoose: 0x4b, start: 0x4f,
} as const;

/** The file of every sound index: index -> path under the cpr folder. Names match without case, as the game's do. */
export function soundFiles(records: readonly CprRecord[]): Map<number, string> {
  const byName = new Map<string, string>();
  for (const r of records) if (r.status === 'entry') byName.set(nameKey(r.name), r.file);
  const files = new Map<number, string>();
  SOUND_KEYS.forEach((key, index) => {
    const file = key === '' ? undefined : byName.get(nameKey(`Sound\\${key}.wav`));
    if (file !== undefined) files.set(index, file);
  });
  return files;
}

const nameKey = (name: string): string => name.normalize('NFC').toLowerCase();

/** Sound indices of one weapon type (cost id 0x22..0x35); undefined = the game plays nothing. */
export interface WeaponSounds {
  launch?: number;
  flight?: number;
  /** Impact on the ground (collision kind 1). */
  ground?: number;
  /** Impact on a castle (kind 2, set at 0x402ed7). */
  castle?: number;
  /** Impact on a cell whose flag byte has 0x80 (kind 8, the `fontaine` sounds). */
  flagged?: number;
}

const IMAGE_BASE = 0x400000;
const FIRST_WEAPON = 0x22;
const WEAPON_COUNT = 20;
const NO_SOUND = 0xff;
/** The five byte tables of 20 weapons each (notes/P5.6c-sound-index-writers.md section 3). */
const TABLES = { launch: 0x533c88, flight: 0x533c9c, ground: 0x533cb0, castle: 0x533cc4, flagged: 0x533cd8 } as const;

export type SoundTables = (weapon: number) => WeaponSounds;

/** Reads the weapon sound tables from the bytes of the user's Ballerburg.exe. */
export function readSoundTables(exe: Uint8Array): SoundTables {
  return (weapon) => {
    const i = weapon - FIRST_WEAPON;
    const sounds: WeaponSounds = {};
    if (i < 0 || i >= WEAPON_COUNT) return sounds;
    for (const [name, va] of Object.entries(TABLES) as [keyof WeaponSounds, number][]) {
      const index = exe[va - IMAGE_BASE + i];
      if (index !== undefined && index !== NO_SOUND) sounds[name] = index;
    }
    return sounds;
  };
}

const CASTLE_VARIANTS = [0x24, 0x29, 0x2a, 0x2b] as const;
const GROUND_VARIANTS = [0x21, 0x23, 0x1e, 0x1e] as const;

/** Random replacement of an impact sound (FUN_004a4380: 0x4a4659 castle, 0x4a46c6 ground). `roll` is 0..3. */
export function impactVariant(kind: 'ground' | 'castle' | 'flagged', index: number, roll: number): number {
  if (kind === 'castle' && (CASTLE_VARIANTS as readonly number[]).includes(index)) return CASTLE_VARIANTS[roll & 3]!;
  if (kind === 'ground' && (GROUND_VARIANTS as readonly number[]).includes(index)) return GROUND_VARIANTS[roll & 3]!;
  return index;
}

/** Cell type whose loss sounds like a bomb instead of a collapse (FUN_004a5870, 0x4a59dc: cell word 0x5400). */
export const EXPLODING_TYPE = 0x15;

/** Seconds per game tick: a turn of 480 ticks took 31.35 s in the original (notes/P4.5k-hotseat-turn-advance.md). */
export const TICK_SECONDS = 31.35 / 480;
/** Placeholder: pause between one shot's impact and the next side's launch. The page resolves both at once. */
export const SHOT_GAP_SECONDS = 1;
/** `pfeifen_short` starts only this close to the impact point (0x4a7df3, 0x4a7e7e), the others at the launch. */
const SHORT_WHISTLE = 0x19;
const SHORT_WHISTLE_CELLS = 0x1e14 / CELL;

/** One sound on the time line, in seconds from the first launch. */
export interface Cue {
  index: number;
  at: number;
  /** The flight sound ends with the shot; the others play to their end. */
  until?: number;
  /** Stereo position, -1 (left edge of the level) to 1. Placeholder for the game's 3D position. */
  pan: number;
}

const panOf = (cell: readonly [number, number]): number =>
  Math.max(-1, Math.min(1, (cell[0] - VIEW_CENTRE) / VIEW_CENTRE));

/** Launch and impact of one shot on the time line of its turn, in seconds. `end`: index of the path's last cell. */
export interface ShotTime { start: number; until: number; end: number }

/** Times of the shots of one turn, one shot after the other. */
export function shotTimes(shots: readonly FiredShot[]): ShotTime[] {
  let start = 0;
  return shots.map(({ flight, struck }) => {
    // The cells are passed at nearly constant speed, so a castle hit is timed by its place on the path.
    const last = flight.cells.length - 1;
    const end = struck ? flight.cells.findIndex(([c, r]) => c === struck.cell[0] && r === struck.cell[1]) : last;
    const seconds = flight.ticks * TICK_SECONDS;
    const time = { start, until: start + (last > 0 ? (seconds * end) / last : seconds), end };
    start = time.until + SHOT_GAP_SECONDS;
    return time;
  });
}

/** The sounds of the shots of one turn, one shot after the other. `roll` returns 0..3 (impact variants). */
export function shotCues(shots: readonly FiredShot[], tables: SoundTables, roll: () => number): Cue[] {
  const cues: Cue[] = [];
  const times = shotTimes(shots);
  shots.forEach((shot, i) => {
    const { flight, report, struck } = shot;
    const { start, until, end } = times[i]!;
    const sounds = tables(shot.weapon);
    const last = flight.cells.length - 1;
    const seconds = flight.ticks * TICK_SECONDS;
    const from = panOf(flight.cells[0]!);
    const to = panOf(flight.cells[end]!);

    if (sounds.launch !== undefined) cues.push({ index: sounds.launch, at: start, pan: from });
    if (sounds.flight === SHORT_WHISTLE) {
      const near = last > 0 ? (seconds * SHORT_WHISTLE_CELLS) / last : 0;
      cues.push({ index: SHORT_WHISTLE, at: Math.max(start, until - near), until, pan: to });
    } else if (sounds.flight !== undefined) {
      cues.push({ index: sounds.flight, at: start, until, pan: from });
    }

    const kind = report ? 'castle' : flight.end !== 'hit' ? null : flight.flagged ? 'flagged' : 'ground';
    const impact = kind === null ? undefined : sounds[kind];
    if (kind !== null && impact !== undefined) {
      cues.push({ index: impactVariant(kind, impact, roll()), at: until, pan: to });
    }
    if (struck && report?.removed) {
      cues.push({ index: struck.type === EXPLODING_TYPE ? SOUND.bomb : SOUND.collapse, at: until, pan: to });
    }
  });
  return cues;
}

/** Track number of the menu music; the numbers below it are the levels (Level00 to Level27). */
export const MENU_TRACK = 0x1c;

/**
 * File of a track under the Sound folder (FUN_004a7f30). The music volume decides between the two tables: with
 * music off the game plays the level's atmosphere instead. The menu track is the same in both.
 */
export function trackFile(track: number, music: boolean): string | undefined {
  if (track === MENU_TRACK) return 'Menue.mp3';
  if (!Number.isInteger(track) || track < 0 || track > MENU_TRACK) return undefined;
  const alien = track === 6 || track === 13 || track === 20;
  if (music) {
    if (alien || track > 20) return 'Level2228.mp3';
    return track < 6 ? 'Level0107.mp3' : track < 13 ? 'Level0814.mp3' : 'Level1521.mp3';
  }
  if (alien || track === 27) return 'atmos/alienatmo.mp3';
  if (track > 20) return 'atmos/Vulkanatmo.mp3';
  return track < 6 ? 'atmos/waldatmo.mp3' : track < 13 ? 'atmos/wuestenatmo.mp3' : 'atmos/eisatmo.mp3';
}

/** The options sliders step a volume by 0x10 from 0 to 0x70 (FUN_0045c190); Miles counts to 127. */
export const VOLUME_STEPS = 7;
export const volumeByte = (step: number): number => Math.max(0, Math.min(VOLUME_STEPS, Math.round(step))) * 0x10;
const gain = (byte: number): number => byte / 127;
export const effectGain = (step: number): number => gain(volumeByte(step));
/** Stream volume: the music slider, or a quarter of the effect volume for the atmosphere (FUN_004a8220). */
export const streamGain = (musicStep: number, effectStep: number): number =>
  gain(volumeByte(musicStep) || volumeByte(effectStep) >> 2);
