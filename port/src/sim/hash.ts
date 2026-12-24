// Hash of a match state (P8.3p): every number that affects later ticks, in a fixed order. Two machines that run the
// same orders compare it to find out whether they still agree (docs/spec/network.md).

import type { Sim } from './state.js';

/** Not state: inputs, values computed from them, and what only the page reads. */
const SKIPPED: ReadonlySet<string> = new Set(['inputs', 'ranges', 'events', 'trail', 'tally']);

const mix = (h: number, v: number): number => {
  const x = Math.imul(h ^ v, 0x01000193);
  return (x ^ (x >>> 15)) >>> 0;
};

function add(h: number, v: unknown): number {
  switch (typeof v) {
    case 'number':
      // A fraction would mean a rule that is not integer arithmetic; it could differ between machines.
      if (!Number.isSafeInteger(v)) throw new Error(`not an integer in the match state: ${v}`);
      return mix(mix(h, v | 0), Math.floor(v / 2 ** 32));
    case 'boolean': return mix(h, v ? 3 : 2);
    case 'undefined': return mix(h, 1);
    case 'object': break;
    default: throw new Error(`no ${typeof v} belongs in the match state`);
  }
  if (v === null) return mix(h, 1);
  if (v instanceof Uint8Array) return v.reduce(mix, mix(h, v.length));
  if (Array.isArray(v)) {
    // Not forEach: it skips the holes of lists with free entries.
    let out = mix(h, v.length);
    for (let i = 0; i < v.length; i++) out = add(out, v[i]);
    return out;
  }
  let out = mix(h, 5);
  for (const key of Object.keys(v).sort()) {
    const value = (v as Record<string, unknown>)[key];
    if (SKIPPED.has(key) || value === undefined) continue;
    for (let i = 0; i < key.length; i++) out = mix(out, key.charCodeAt(i));
    out = add(out, value);
  }
  return out;
}

/** Unsigned 32-bit hash of the state. */
export function hashSim(sim: Sim): number {
  return add(0x811c9dc5, sim);
}
