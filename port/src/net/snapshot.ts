// A match state as text, for a player who comes back into a network match (P8.6ac; docs/spec/network.md). It holds the
// same fields as the hash (sim/hash.ts), plus the ball trails that the page draws. The inputs are not in it: the
// receiver has them from its own copy of the game. The encoder knows no field names, so new state needs no change here,
// but it refuses a kind of value it cannot restore.

import { Lcg } from '../computerOpponent.js';
import type { Match } from '../match.js';
import { SKIPPED } from '../sim/hash.js';
import type { Sim } from '../sim/state.js';

/** Key of an object that stands for something JSON cannot say. */
const TAG = '$';

function encode(v: unknown): unknown {
  switch (typeof v) {
    case 'number':
      if (!Number.isSafeInteger(v)) throw new Error(`not an integer in the match state: ${v}`);
      return v;
    case 'boolean': return v;
    // Lists have free entries. The match state holds no null, so null can stand for them.
    case 'undefined': return null;
    case 'object': break;
    default: throw new Error(`no ${typeof v} belongs in the match state`);
  }
  if (Array.isArray(v)) return Array.from(v, encode);
  if (v instanceof Uint8Array) return { [TAG]: 'bytes', v: Array.from(v) };
  const fields = v !== null && [Object.prototype, Lcg.prototype].includes(Object.getPrototypeOf(v))
    ? Object.entries(v) : undefined;
  if (fields === undefined) throw new Error('the match state holds an object that a snapshot cannot carry');
  const out = Object.fromEntries(fields.filter(([, x]) => x !== undefined).map(([k, x]) => [k, encode(x)]));
  return v instanceof Lcg ? { [TAG]: 'rng', v: out } : out;
}

function decode(v: unknown): unknown {
  if (v === null) return undefined;
  if (typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(decode);
  const { [TAG]: tag, v: content } = v as Record<string, unknown>;
  if (tag === 'bytes') return Uint8Array.from(content as number[]);
  const fields = tag === 'rng' ? content : v;
  const out = Object.fromEntries(Object.entries(fields as object).map(([k, x]) => [k, decode(x)]));
  return tag === 'rng' ? Object.assign(new Lcg(0), out) : out;
}

const stateOf = (sim: Sim): object => Object.fromEntries(Object.entries(sim).filter(([key]) => !SKIPPED.has(key)));

export function saveMatch(match: Match): string {
  return JSON.stringify(encode({ turn: match.turn, sim: stateOf(match.sim) }));
}

/** A second match state on the same inputs, to try something out in. */
export function copySim(sim: Sim): Sim {
  const { inputs, ranges } = sim;
  return { ...(decode(encode(stateOf(sim))) as Sim), inputs, ranges, events: [] };
}

/** Puts a saved state into a match that was started with the same data, seed and castles. */
export function loadMatch(match: Match, text: string): void {
  const { turn, sim } = decode(JSON.parse(text)) as Pick<Match, 'turn' | 'sim'>;
  if (sim.castles.length !== match.sim.castles.length) throw new Error('the saved match has other castles');
  match.turn = turn;
  // A field that is no longer set must not keep its value from the start of the match.
  for (const key of Object.keys(match.sim)) if (!SKIPPED.has(key)) delete (match.sim as unknown as Record<string, unknown>)[key];
  Object.assign(match.sim, sim);
}
