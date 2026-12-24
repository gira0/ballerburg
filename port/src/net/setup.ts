// The settings of a network match (P8.6ae; docs/spec/network.md). The player who creates a room chooses them and
// everybody in the room must send the same. These are the port's choices; no original LAN menu was read.

import { CPU_LEVELS } from '../campaign/setup.js';
import { MAX_SEATS } from './protocol.js';

export interface LanSetup {
  /** Freie Spiel mode (match.ts FREE_MODE). Only Action changes the rules: no economy. */
  readonly mode: number;
  /** When it runs out every castle is out; 0 is no limit. */
  readonly minutes: number;
  /** Start gold of every castle (none in Action). */
  readonly gold: number;
  /** Computer castles, on top of the people's seats. */
  readonly computers: number;
  /** Their level, 1..10. */
  readonly cpuLevel: number;
}

export const DEFAULT_SETUP: LanSetup = { mode: 1, minutes: 0, gold: 1500, computers: 0, cpuLevel: 5 };
export const MAX_MINUTES = 120;
export const MAX_START_GOLD = 100000;

/** The wire form. It is canonical, so the relay can compare rooms' settings as text. */
export const encodeSetup = (s: LanSetup): string => [s.mode, s.minutes, s.gold, s.computers, s.cpuLevel].join(',');

/** Reads settings back, or undefined when the text is not the wire form of settings a match allows. */
export function parseSetup(text: unknown): LanSetup | undefined {
  if (typeof text !== 'string' || !/^\d+(,\d+){4}$/.test(text)) return undefined;
  const [mode, minutes, gold, computers, cpuLevel] = text.split(',').map(Number) as [number, number, number, number, number];
  const ok = mode <= 3 && minutes <= MAX_MINUTES && gold <= MAX_START_GOLD && computers <= MAX_SEATS - 2
    && cpuLevel >= 1 && cpuLevel <= CPU_LEVELS;
  const setup = { mode, minutes, gold, computers, cpuLevel };
  return ok && encodeSetup(setup) === text ? setup : undefined;
}
