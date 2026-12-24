// Time of day in a match (P8.4fm; notes/P8.4fm-night-flags-shake.md). The game has a clock of its own for it (0x2378c58,
// 0x2000 ticks a day), and byte +0xf5 of the level record says whether it runs (0x412016, 0x40e2df, 0x44d532).

/** Values of `LevelRecord.dayTime`. No record on the media uses `fast`. */
export const DAY_TIME = { passes: 0, dawn: 1, noon: 2, night: 3, fast: 4 } as const;

export const DAY_TICKS = 0x2000;
/** Clock at the start of a match (0x412022..0x412052). */
const STARTS_AT = [0, 0, 0x800, 0x1800, 0];
/** Hour tiles of the kinds whose light stands still (0x44d55c, 0x44d572, 0x44d588). */
const FIXED_HOURS: Readonly<Record<number, number>> = { [DAY_TIME.dawn]: 0xf0, [DAY_TIME.noon]: 0x40, [DAY_TIME.night]: 0xc0 };

const passes = (kind: number): boolean => kind === DAY_TIME.passes || kind === DAY_TIME.fast;

export class DayClock {
  /** Ticks, not cut at the end of a day. */
  clock: number;

  /** `ticks` of the match have already gone by, all of them in the first stage. */
  constructor(kind: number, ticks = 0) {
    this.clock = (STARTS_AT[kind] ?? 0) + (passes(kind) ? ticks : 0);
  }

  /** After every tick of the match, with the kind of the stage that is played. A new stage does not set the clock. */
  tick(kind: number): void {
    if (passes(kind)) this.clock += 1;
  }

  /** Hour tile of the light picture with its fraction, 0 up to 256: 0x40 is noon, 0xc0 midnight. */
  hour(kind: number): number {
    return FIXED_HOURS[kind] ?? (this.clock % (kind === DAY_TIME.fast ? DAY_TICKS / 8 : DAY_TICKS)) * (kind === DAY_TIME.fast ? 8 : 1) / 32;
  }

  /** Night for the rules of the match (0x4079a0..0x4079de). The pictures go by `hour`. */
  night(kind: number): boolean {
    const now = this.clock % DAY_TICKS;
    return kind === DAY_TIME.night || (now > 0x1400 && now < 0x1c00);
  }
}
