// What each player of a network match chooses in the lobby (P8.6ai; docs/spec/network.md): the realm, whose queen gives the
// castle its own weapon, research and spell, and the team. The relay only passes the text on.

import { MAX_SEATS } from './protocol.js';

export const REALMS = 4;

export interface LanChoice {
  /** Queen 0..3 (spells.ts Queen). */
  readonly realm: number;
  /** 0..3. Players of one team are allies; a computer castle is always on its own. */
  readonly team: number;
}

/** What a player has who chose nothing. */
export const defaultChoice = (seat: number): LanChoice => ({ realm: seat % REALMS, team: seat });

export const encodeChoice = ({ realm, team }: LanChoice): string => `${realm},${team}`;

/** Reads a choice back, or undefined when the text is not one. */
export function parseChoice(text: unknown): LanChoice | undefined {
  if (typeof text !== 'string' || !/^\d,\d$/.test(text)) return undefined;
  const [realm, team] = text.split(',').map(Number) as [number, number];
  return realm < REALMS && team < MAX_SEATS ? { realm, team } : undefined;
}

/** True when these players could not fight anybody: they are all in one team and no computer castle is there. */
export const noFoes = (choices: readonly LanChoice[], computers: number): boolean =>
  computers === 0 && new Set(choices.map((c) => c.team)).size < 2;

/**
 * Realm and team of every castle of a match, the players' first. A team is named by its first castle. The relay does not
 * know the rules, so a match in which nobody has a foe falls back to everybody for themselves.
 */
export function castleSides(texts: readonly (string | undefined)[], seats: number, computers: number): LanChoice[] {
  const people = Array.from({ length: seats }, (_, seat) => parseChoice(texts[seat]) ?? defaultChoice(seat));
  const alone = noFoes(people, computers);
  return Array.from({ length: seats + computers }, (_, side) => {
    const choice = people[side];
    return {
      realm: choice?.realm ?? side % REALMS,
      team: choice && !alone ? people.findIndex((p) => p.team === choice.team) : side,
    };
  });
}
