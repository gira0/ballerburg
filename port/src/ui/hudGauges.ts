// The gauges and team colours of the battle screen (P8.4fi; 0x456bc0, 0x452a40, 0x451310). Checked against the painters in
// an emulator (tools_src/battle_hud_vectors.py).

/** What a gauge shows: a bar of so many pixels, and a black end when it is not full. */
export interface Bar { readonly width: number; readonly end?: number; readonly colour: number }

export const BAR_WIDTH = 172;
export const TRACK_COLOUR = 0xb4b4b4;
export const READY_COLOUR = 0xf1bf2d, RELOADING_COLOUR = 0xe0aa6f, RESEARCH_COLOUR = 0x2dbff1;
export const TEXT_POOR = '#980000';

/** Bar for a condition of 0 to 255 (hudMaps.ts condition), with its colour. */
export const conditionBar = (u: number, table: readonly number[]): Bar => ({
  width: (BAR_WIDTH * (u + 1)) >> 8, ...(u < 255 && { end: (BAR_WIDTH * u) >> 8 }), colour: table[u]!,
});

/** Bar that fills while `left` of `full` ticks run. */
export function progressBar(left: number, full: number, colour: number): Bar {
  const width = Math.max(0, BAR_WIDTH - Math.trunc((BAR_WIDTH * left) / full));
  return { width, colour, ...(width < BAR_WIDTH && { end: width }) };
}

/** Colour of a crest number (0x51a488): the castle's marker, name and countdown. */
export const TEAM_COLOURS: readonly number[] = [
  0xff3237, 0x46aaf0, 0x00c80f, 0xffff05, 0x80e080, 0x008000, 0xbdbd54, 0x606000, 0x96dcf4, 0x46dcd2, 0xe08000, 0x800000,
  0x465afa, 0xff3237, 0x00b4fa, 0x00c80f, 0xffff05,
];

/**
 * The countdown in the badge (0x452120): the shortest of the castles' that runs. A list entry of 0, or 255 and more, does
 * not run.
 */
export function shownCountdown(counts: readonly number[]): { side: number; count: number } | undefined {
  let best: { side: number; count: number } | undefined;
  for (const [side, count] of counts.entries()) {
    if (count > 0 && count < 0xff && (!best || count < best.count)) best = { side, count };
  }
  return best;
}
