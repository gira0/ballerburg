// Aim statistics of a run of CPU salvos, measured as tools_src/ai_shot_stats.py measures the running game (the bands
// in tools_src/golden/ai_stats.json): changes between two salvos of the same weapon, landing points in world units.
// Used by the band test and by port/scripts/band-*.mjs.
import { headingDiff, type Salvo } from '../src/computerOpponent.js';

export const median = (xs: readonly number[]): number => xs.slice().sort((a, b) => a - b)[Math.floor(xs.length / 2)]!;

export interface AimMetrics {
  median_power: number;
  median_elev: number;
  median_heading_change: number;
  median_landing_shift: number;
}

export function aimMetrics(salvos: readonly Salvo[]): AimMetrics {
  const turn: number[] = [], shift: number[] = [];
  const last = new Map<number, Salvo>();
  for (const s of salvos) {
    const before = last.get(s.weapon);
    last.set(s.weapon, s);
    if (before === undefined) continue;
    turn.push(Math.abs(headingDiff(s.aim.heading, before.aim.heading)));
    const [a, b] = [before.flight.impact, s.flight.impact];
    shift.push(Math.hypot(b[0] - a[0], b[2] - a[2]));
  }
  return {
    median_power: median(salvos.map((s) => s.aim.power)),
    median_elev: median(salvos.map((s) => s.aim.elevation)),
    median_heading_change: median(turn),
    median_landing_shift: median(shift),
  };
}
