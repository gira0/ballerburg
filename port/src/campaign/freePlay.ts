// Freies Spiel rules (P8.3nb; values from notes/P4.13-mode-start-sets.md, PR 494). Numbers that the level records
// Lv8_<mode+1>_1 hold are read from the user's record (levelRecord.ts); only the code's own rules are here.
// setup.ts makes a match of them.

import type { Verdict } from './goals.js';
import { SIDES } from './levelRecord.js';

export const FREE_CHAPTER_LEVELS = [
  { mode: 0, name: 'Action', parMinutes: 10 },
  { mode: 1, name: 'Schnellspiel', parMinutes: 15 },
  { mode: 2, name: 'Taktik', parMinutes: 45 },
  { mode: 3, name: 'Strategie', parMinutes: 60 },
] as const;

export type Mode = 0 | 1 | 2 | 3;

function check(mode: number, enemies: number): void {
  if (!Number.isInteger(mode) || mode < 0 || mode > 3) throw new RangeError('mode 0..3');
  if (!Number.isInteger(enemies) || enemies < 1 || enemies > 3) throw new RangeError('1..3 enemies');
}

/** Factor on the human's start gold and income (FUN_0042a080): money, not weapons. */
export function moneyFactor(mode: number, enemies: number): number {
  check(mode, enemies);
  return mode === 0 ? 1 : (enemies + 1) / 2;
}

/** Plateau list of a side: one of the five of the mode (0x42a3aa). */
export const plateauIndex = (mode: Mode, draw: number): number => 200 + 10 * mode + (draw % 5);

/** Allowed count at the start per building or weapon id for one side (FUN_00480e50). */
export function allowance(mode: Mode, enemies: number, cpu: boolean): Map<number, number> {
  check(mode, enemies);
  if (mode < 2) {
    const a = new Map([[0x12, 8], [0x13, 2], [0x14, 2], [0x15, 1], [0x16, 1], [0x19, 1], [0x1a, 1], [0x1c, 1],
      [0x22, 0], [0x24, 2], [0x25, 1], [0x26, 1], [0x2e, 0], [0x2f, 2]]);
    if (mode === 1) a.set(0x18, 1).set(0x1b, 1);
    if (cpu && enemies === 2) a.set(0x24, 1).set(0x2f, 1);
    if (cpu && enemies === 3) a.set(0x24, 1).set(0x2f, 0);
    return a;
  }
  if (mode === 2) {
    return new Map([[0x12, 6], [0x14, 1], [0x16, 1], [0x18, 1], [0x22, cpu ? 0 : enemies - 1], [0x2e, 1]]);
  }
  return new Map([[0x12, 3], [0x14, 1], [0x22, !cpu && enemies > 1 ? enemies : 1]]);
}

/** The MSVC generator the game draws with (FUN_00411ef0). */
export function msvcRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 214013) + 2531011) >>> 0;
    return (s >>> 16) & 0x7fff;
  };
}

const QUEEN_WEAPON = [0x26, 0x2d, 0x31, 0x32];
const END = 0xffffffff;

/** The u32 words of a plateau record up to its terminator. Opcode = bits 16..21, x = 10..14, y = 4..8. */
export function plateauWords(bytes: Uint8Array): number[] {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out: number[] = [];
  for (let o = 0; o + 4 <= Math.min(bytes.length, 0x400); o += 4) {
    const w = v.getUint32(o, true);
    if (w === END) return out;
    out.push(w);
  }
  throw new RangeError('plateau list has no terminator');
}

/** What the thinning leaves of a dropped entry. */
export const DROPPED = 0xfffffffe;

const op = (w: number): number => (w >>> 16) & 0x3f;
const px = (w: number): number => (w >>> 10) & 0x1f;
const py = (w: number): number => (w >>> 4) & 0x1f;

/**
 * The second pass of FUN_00480e50: keeps, replaces or drops each slot so that the allowed counts stand.
 * The last free slots are drawn with chance 100, so the counts do not depend on the draw. Returns the list as the game
 * keeps it: replaced entries have their new id, dropped ones are DROPPED. Checked against the original (level_start_vectors.py).
 */
export function thinPlateau(words: readonly number[], mode: Mode, allow: ReadonlyMap<number, number>,
  rand: () => number, queen = 0): number[] {
  const slots = new Map<number, number>();
  for (const w of words) slots.set(op(w), (slots.get(op(w)) ?? 0) + 1);
  const left = new Map(allow);
  const get = (id: number): number => left.get(id) ?? 0;
  const take = (id: number): void => void left.set(id, get(id) - 1);
  const draw = (code: number, pool: number): boolean => {
    const spare = slots.get(code)! - pool;
    slots.set(code, slots.get(code)! - 1);
    const chance = spare < 0 ? 100 : Math.floor(100 / (spare + 1));
    return rand() % 100 < chance && pool > 0;
  };
  const palace = words.find((w) => op(w) === 0x1d);
  if (palace === undefined) throw new RangeError('plateau list has no palace');
  const mixed = mode < 2 ? [0x13, 0x16, 0x1a] : [0x13, 0x16, 0x1a, 0x18];
  const plain = mode < 2 ? [0x12, 0x14, 0x15, 0x1c, 0x2f]
    : mode === 2 ? [0x12, 0x14, 0x1b, 0x2e, 0x22] : [0x12, 0x1b, 0x14, 0x22, 0x2e];
  const cannons = new Set<string>();
  const thinned = (w: number): number => {
    let id = op(w);
    const x = px(w);
    const y = py(w);
    if (plain.includes(id)) {
      if (!draw(id, get(id))) return DROPPED;
      take(id);
      if (id === 0x2e) cannons.add(`${x},${y}`);
    } else if (id === 0x16) {
      if (!draw(id, mixed.reduce((n, i) => n + get(i), 0))) return DROPPED;
      id = mixed.find((i) => get(i) > 0)!;
      take(id);
    } else if (id === 0x24 && mode < 2) {
      const pool = get(0x24) + get(0x25);
      if (!draw(id, pool)) return DROPPED;
      id = rand() % pool < get(0x24) ? 0x24 : 0x25;
      take(id);
    } else if (id === 0x26 && mode < 2) {
      if (!draw(id, get(id))) return DROPPED;
      take(id);
      id = QUEEN_WEAPON[queen & 3]!;
    } else if (id === 0x0c && mode === 3) {
      const ax = px(palace);
      const ay = py(palace);
      const corner = (x === ax - 1 || x === ax + 4) && (y === ay - 1 || y === ay + 4);
      if (!corner && !cannons.has(`${x},${y}`)) return DROPPED;
    }
    return ((w & ~0x3f0000) | (id << 16)) >>> 0;
  };
  return words.map(thinned);
}

/** A building or weapon of a start castle: type, grid corner and quarter turns. */
export type Piece = readonly [type: number, b: number, c: number, turn: number];

/**
 * The order in which the game sets the pieces of a list (0x480c62..0x480e3b): each weapon trades places with the last entry
 * that has not been traded yet, so the weapons come after the buildings they stand on. A list may hold more weapons than the
 * castle may have; 0x406730 refuses the rest, and buildings from two below the level's limit on.
 */
export function placementOrder(list: readonly number[], weaponCap: number, buildingLimit: number): Piece[] {
  const words = [...list];
  const isGun = (w: number): boolean => w !== DROPPED && op(w) >= 0x22 && op(w) < 0x36;
  let guns = words.filter(isGun).length;
  for (let i = 0, end = words.length; guns > 0 && i < words.length; i++) {
    const w = words[i]!;
    if (!isGun(w)) continue;
    end--;
    words[i] = words[end]!;
    words[end] = w;
    guns--;
  }
  const out: Piece[] = [];
  let buildings = 0;
  for (const w of words) {
    if (w === DROPPED) continue;
    const type = op(w);
    if (type >= 0x22 && guns++ >= weaponCap) continue;
    if (type < 0x1e && type !== 0x10 && type !== 0x11 && buildings++ >= buildingLimit - 2) continue;
    out.push([type, px(w), py(w), w & 3]);
  }
  return out;
}

export interface ActionSide {
  present: boolean;
  team: number;
  weapons: number;
}

/** Action's win rule (0x416482..0x41665f): a side without weapons is out; the human wins when no other team has any. */
export function judgeAction(human: number, sides: readonly ActionSide[]): Verdict {
  const own = sides[human];
  if (own === undefined) throw new RangeError('no human side');
  if (own.weapons === 0) return { outcome: 'lost' };
  const others = sides.slice(0, SIDES).some((s) => s.present && s.team !== own.team && s.weapons > 0);
  return others ? { outcome: 'open' } : { outcome: 'won' };
}

/** In Action a destroyed palace loses the match for whoever destroyed it (0x4186af, 0x41870b). */
export function judgeActionPalace(human: number, team: readonly number[], shooter: number): Verdict {
  return team[shooter] === team[human] ? { outcome: 'lost' } : { outcome: 'won' };
}

/** Research bits of the weapon limit (0x42a490): fixed in Action and Schnellspiel, else by the computer's level. */
export function limitBits(mode: Mode, level: number, startWeapons: number): number {
  if (mode < 2) return 0x40000;
  const byLevel = level < 3 ? 2 : level < 5 ? 3 : level < 7 ? 4 : level < 8 ? 6 : 8;
  const n = Math.max(byLevel, startWeapons);
  return (n > 2 ? 0x10000 : 0) | (n > 3 ? 0x20000 : 0) | (n > 4 ? 0x40000 : 0) | (n > 6 ? 0x80000 : 0);
}
