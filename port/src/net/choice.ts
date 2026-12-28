// What each player of a network match chooses in the lobby (P8.6ai; docs/spec/network.md): the realm, whose queen gives the
// castle its own weapon, research and spell, and the team. The relay only passes the text on.

import { MAX_SEATS, cleanChat } from './protocol.js';

/** Longest player name; with realm and team it stays within MAX_NAME. */
export const MAX_PLAYER_NAME = 16;

export const REALMS = 4;

export interface LanChoice {
  /** Queen 0..3 (spells.ts Queen). */
  readonly realm: number;
  /** 0..3. Players of one team are allies; a computer castle is always on its own. */
  readonly team: number;
  /** The player's profile name (P8.5fhb); absent without one. */
  readonly name?: string;
}

/** What a player has who chose nothing. */
export const defaultChoice = (seat: number): LanChoice => ({ realm: seat % REALMS, team: seat });

/** A name as it may travel and be shown: as a chat line, cut to MAX_PLAYER_NAME. */
export const playerNameOf = (name: unknown): string => cleanChat(name).slice(0, MAX_PLAYER_NAME).replace(/\p{Surrogate}/gu, '').trim();

export function encodeChoice({ realm, team, name }: LanChoice): string {
  const clean = playerNameOf(name);
  return clean === '' ? `${realm},${team}` : `${realm},${team},${clean}`;
}

/** Reads a choice back, or undefined when the text is not one. */
export function parseChoice(text: unknown): LanChoice | undefined {
  const parts = typeof text === 'string' ? /^(\d),(\d)(?:,(.+))?$/s.exec(text) : null;
  if (!parts) return undefined;
  const realm = Number(parts[1]), team = Number(parts[2]), name = playerNameOf(parts[3]);
  return realm < REALMS && team < MAX_SEATS ? { realm, team, ...(name !== '' && { name }) } : undefined;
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
