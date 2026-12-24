// Turn order and round end (P8.3e; notes/P8.3e-turn-order-round-end-port.md).
// Clean-room port of the rules read from Ballerburg.exe (P4.5k, P4.5l). No game bytes are copied here:
// the constants are the values the notes give for the EXE, and the tests only check the rules.

/** Turn counter ticks per unit: the turn check compares tick >> 4 (P4.5k, writer 0x415784..0x41584f). */
export const TICK_SHIFT = 4;
/** Turn length in units: the byte at file offset 0x136a55 (VA 0x536a55) is 30 (P4.5k). */
export const TURN_UNITS = 30;
/** Turn length in game ticks: 30 * 16 = 480 (29.8 s at the measured 16.13 ticks per second, P8.3ja). */
export const TURN_TICKS = TURN_UNITS << TICK_SHIFT;
/** Player slots per side table (DAT_0239992c, 0x144 bytes per side). */
export const SLOTS = 4;
/** Chapter and level gate of the HotSeat turn advance: chapter 5, level above 8 (P4.5k). */
export const TURN_CHAPTER = 5;
export const TURN_MIN_LEVEL_EXCLUSIVE = 8;

export interface TurnState {
  /** Turn counter (word at 0x2378fd4); incremented on every advance. */
  turn: number;
  /** Player index that is on turn (byte at 0x2378c6c). */
  current: number;
  /** Per slot: true while the slot has a live player (entry != 0xff in the side table). */
  alive: readonly boolean[];
}

/** The advance applies only in HotSeat-style chapter 5 levels above 8 (P4.5k). Solo and campaign play have no turns. */
export function turnsEnabled(chapter: number, level: number): boolean {
  return chapter === TURN_CHAPTER && level > TURN_MIN_LEVEL_EXCLUSIVE;
}

/** The advance fires on the one tick block where tick >> 4 equals (turn + 1) * 30 (P4.5k). */
export function turnDue(turn: number, tick: number): boolean {
  return (tick >> TICK_SHIFT) === (turn + 1) * TURN_UNITS;
}

/**
 * Next player on turn. The loop in P4.5k visits slots 0..3, skips dead slots and the current index,
 * and the last matching slot wins. Reading used here: the candidates are compared with the index
 * that was current when the turn started. The P4.5k pseudo-code reads the live global instead, which
 * only differs with three or more live sides (not verified at runtime; see the notes file).
 */
export function nextPlayer(current: number, alive: readonly boolean[]): number {
  let next = current;
  for (let k = 0; k < SLOTS; k++) {
    if (alive[k] && k !== current) next = k;
  }
  return next;
}

/** One frame of the turn check. Returns the same object when no advance is due. */
export function stepTurn(state: TurnState, tick: number, chapter: number, level: number): TurnState {
  if (!turnsEnabled(chapter, level) || !turnDue(state.turn, tick)) return state;
  return { turn: state.turn + 1, current: nextPlayer(state.current, state.alive), alive: state.alive };
}

export interface RoundInput {
  /** Per side: the palace (cell type 0x1d) still stands. False means the side lost (P4.5l, verified). */
  palaceStanding: readonly boolean[];
  /**
   * Elapsed match value: the tick counter at 0x2378c54 shifted right by 4 (P4.5l section 6, the same tick as the
   * turn advance). The unit is the 16-tick block, 0.99 s in the running game (P8.3ja).
   */
  elapsedUnits: number;
  /** Per side: time limit byte at 0x239997f + side*0x144, compared as byte * 60 units; 0 means no limit (inferred). The limit is
   * minutes: the flag came at tick 992 with limit 1 (P8.3ja). */
  limitMinutes: readonly number[];
}

export interface RoundResult {
  /** True once any side has lost. */
  over: boolean;
  /** Sides whose loser flag is set (0xff at 0x2380a1d + side*0x160c). */
  losers: number[];
}

/**
 * Palace standing test of the win/lose check (FUN_004163f0 calls FUN_004210e0(side, 0x1d, 0), P8.3j notes).
 * Mode 0 of that helper adds two per-side byte counters (side*0x160c + 0x237f4b6 and + 0x237f4b8, each read as a
 * byte, the sum wraps to a byte). The counters are read here as the two inputs; their meaning as "palace
 * structures" is not verified at runtime beyond the one palace removal in P4.5l.
 */
export function palaceStandingFromCounters(first: number, second: number): boolean {
  return ((first & 0xff) + (second & 0xff)) & 0xff ? true : false;
}

/** Round end by palace removal and time limit (P4.5l section 6). Goal counts are not included (open). */
export function roundResult(input: RoundInput): RoundResult {
  const losers: number[] = [];
  for (let side = 0; side < input.palaceStanding.length; side++) {
    const palaceLost = input.palaceStanding[side] === false;
    const limit = input.limitMinutes[side] ?? 0;
    const timeUp = limit > 0 && input.elapsedUnits > limit * 60;
    if (palaceLost || timeUp) losers.push(side);
  }
  return { over: losers.length > 0, losers };
}
