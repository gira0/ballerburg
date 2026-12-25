// The pages behind "Unterstützen" and "Optionen" on the battle screen's left edge, the sound options and the turn clock
// (P8.4fp, notes/P8.4fp-support-options-pages.md). Checked against the original's code in an emulator
// (tools_src/hud_pages_vectors.py).
import { MAX_COMMENT_LEVEL } from '../speech.js';
import { VOLUME_STEPS } from '../sounds.js';
import { GIFT_GOLD } from '../sim/economy.js';
import { TYPE_PALACE, TYPE_TREASURY, count, type SimCastle } from '../sim/state.js';

type Castle = Pick<SimCastle, 'finished' | 'building'>;
type Sender = Castle & Pick<SimCastle, 'gift'> & { readonly wealth: Pick<SimCastle['wealth'], 'gold' | 'account'> };

/** The castles that the page lists, from the bottom one up, and whether they can be sent gold now (0x483460, page 0x14). */
export function supportRows(castles: readonly Castle[], me: number, sender: Sender): { side: number; on: boolean }[] {
  const on = count(sender, TYPE_TREASURY) > 0 && sender.wealth.gold + sender.wealth.account >= GIFT_GOLD;
  return castles.flatMap((castle, side) => (side !== me && count(castle, TYPE_PALACE) > 0 ? [{ side, on }] : []));
}

/** Whether the button of the right edge opens the page (0x45a340): one Goldtransporter at a time, and none in a tutorial. */
export const supportOpen = (castle: Castle & Pick<SimCastle, 'gift'>, chapter: number): boolean =>
  count(castle, TYPE_TREASURY) > 0 && castle.gift === undefined && chapter !== 6;

/** Cuts a name to the room of an entry (0x45b5f0). */
export function cutToWidth(text: string, width: number, length: (text: string) => number): string {
  let shown = text;
  while (shown !== '' && length(shown) > width) shown = shown.slice(0, -1);
  return shown;
}

/** What the sound options change, from top to bottom, with their most (volumes are 0x10 a step in the original). */
export const SOUND_ROWS = [
  { name: 'effects', phrase: 502, label: 'Effects', most: VOLUME_STEPS },
  { name: 'music', phrase: 503, label: 'Music', most: VOLUME_STEPS },
  { name: 'speech', phrase: 504, label: 'Speech', most: VOLUME_STEPS },
  { name: 'comments', phrase: 505, label: 'Comments', most: MAX_COMMENT_LEVEL },
] as const;

const SOUND_BAR = 198;
export const soundBar = (value: number, most: number): number => Math.trunc((SOUND_BAR * value) / most);
/** A held button takes a step every 200 ms (0x45c190). */
export const SOUND_STEP_MS = 200;
export const soundStep = (value: number, by: number, most: number): number => Math.min(most, Math.max(0, value + by));

/** The clock of a game in turns (0x4516b0): seconds left of turn `turn`, counted from 0, at `clock` ticks. */
export const turnSeconds = (turn: number, limit: number, clock: number): number => (turn + 1) * limit - (clock >> 4);
/** Whether the clock beeps as it goes from `before` to `now` seconds. */
export const clockBeeps = (before: number, now: number): boolean => now < before && now <= 10;
