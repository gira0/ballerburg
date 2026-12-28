// Counters of a match for its score (P8.5ff; notes/P8.5fe-score-and-transporter.md), and the strength of every castle
// over time (0x417770, 0x417e30). score.ts makes the score from them, and the computer chooses its opponent by the newest
// sample (strength.ts). Part of the hashed match state, so a player who comes back to a network match gets it with the
// snapshot.

import { buildingCost } from '../economy.js';
import { fullDurability } from '../damage.js';
import { isqrt } from '../shotPhysics.js';
import { TICK_SHIFT } from '../turns.js';
import { TYPE_PALACE, count, type Sim, type SimCastle } from './state.js';
import { BALLS, WEAPON_COST, of } from './tables.js';

/** Values of one sample, as the game rounds them for its graphs. */
export interface Sample { strength: number; buildings: number; weapons: number; research: number; magic: number; people: number }

export interface CastleTally {
  /** 0x23809ea: balls fired. */
  shots: number;
  /** 0x23809ec: balls that struck a building, also one of their own castle. */
  hits: number;
  /** 0x23809f0: worth in gold of the damage done, also to the own castle. Fires and most spells do not count. */
  damage: number;
  /** 0x23809f4: the part of the damage that zeppelin bombs did. */
  airDamage: number;
  /** 0x23809f8: gold spent on shots. */
  ammunition: number;
  /** 0x23809fc: gold for finished research. */
  research: number;
  /** 0x2380a04: income. */
  income: number;
  /** 0x2380a08: time in units of 16 ticks at which the castle last stood. */
  time: number;
  samples: Sample[];
}

export interface Tally {
  /** A sample comes every 16 << pace ticks (0x2378c80). */
  pace: number;
  /** Team that won. Nobody does when the person in a level is beaten: the round just ends (0x4174b0). */
  winners?: number;
  readonly castles: readonly CastleTally[];
}

export const newTally = (castles: number): Tally => ({
  pace: 0,
  castles: Array.from({ length: castles }, () => ({
    shots: 0, hits: 0, damage: 0, airDamage: 0, ammunition: 0, research: 0, income: 0, time: 0, samples: [],
  })),
});

/** Samples kept; at this number every two become one and the pace halves (0x41575c). */
const MAX_SAMPLES = 50;
const SAMPLE_TICK = 5;

/** Types that buildingCost does not list, with their price in the game's table 0x534f88. */
const OTHER_COST: Readonly<Record<number, number>> = { 14: 1200, 23: 1200 };
export const costOf = (type: number): number => buildingCost(type) ?? OTHER_COST[type] ?? 0;

export function countShot(sim: Sim, owner: number, type: number, gold: number): void {
  const t = sim.tally.castles[owner]!;
  t.shots += of(BALLS, type);
  t.ammunition += gold;
}

/** The game credits whoever fired or tore down last (0x23b4300), also for explosions. */
export function countHit(sim: Sim): void {
  sim.tally.castles[sim.attacker]!.hits += 1;
}

/** Damage to a building, not more than it had left (0x403be0, 0x403e40, 0x404600, 0x404760). */
export function countDamage(sim: Sim, type: number, damage: number, bomb: boolean): void {
  const percent = Math.trunc((damage * 100) / fullDurability(type));
  const worth = Math.trunc((percent * costOf(type)) / 100);
  const t = sim.tally.castles[sim.attacker]!;
  t.damage += worth;
  if (bomb) t.airDamage += worth;
}

export function stampTime(sim: Sim, owner: number): void {
  sim.tally.castles[owner]!.time = sim.clock >> TICK_SHIFT;
}

const weaponWorth = (castle: SimCastle): number =>
  castle.weapons.reduce((sum, w) => sum + (w === undefined ? 0 : of(WEAPON_COST, w.type)), 0);

/** Whether a castle is still in the match: by its palace, in Action by its weapons. */
export const stands = (sim: Sim, castle: SimCastle): boolean =>
  (sim.inputs.rules.action ? weaponWorth(castle) > 0 : count(castle, TYPE_PALACE) > 0);

export const hitRate = ({ shots, hits }: CastleTally): number => (shots === 0 ? 0 : Math.trunc((hits * 100) / shots));

/** Strength of a castle now (0x417770). A fallen one keeps the last values but its strength. */
export function sampleOf(sim: Sim, owner: number): Sample {
  const castle = sim.castles[owner]!;
  const t = sim.tally.castles[owner]!;
  if (!stands(sim, castle)) {
    return { ...(t.samples.at(-1) ?? { buildings: 0, weapons: 0, research: 0, magic: 0, people: 0 }), strength: 0 };
  }
  const weapons = weaponWorth(castle);
  const buildings = castle.cells.reduce((sum, c) => sum + (c === undefined ? 0
    : Math.trunc((costOf(c.type) * c.durability) / fullDurability(c.type))), 0);
  const magic = sim.magic.players[owner]!.magicSpent;
  const { gold, people } = castle.wealth;
  const skill = Math.trunc(t.research / 50) + Math.trunc(magic / 50) + isqrt(hitRate(t) * 25);
  return {
    strength: (sim.inputs.rules.action
      ? Math.trunc(weapons / 10) + Math.trunc(t.damage / 10) + skill
      : isqrt(gold >>> 0) + Math.trunc(buildings / 100) + Math.trunc(weapons / 100) + people + Math.trunc(t.damage / 100) + skill) & 0xffff,
    buildings: Math.trunc(buildings / 10) & 0xffff,
    weapons: Math.trunc(weapons / 100) & 0xff,
    research: Math.trunc(t.research / 100) & 0xff,
    magic: Math.trunc(magic / 10) & 0xffff,
    // Only the low byte is kept, so the graph of a town of more than 255 people starts again at 0 (0x417770).
    people: people & 0xff,
  };
}

/** Takes the samples of all castles (0x415735..0x415761). */
export function takeSamples(sim: Sim): void {
  const { tally } = sim;
  for (const [owner, t] of tally.castles.entries()) t.samples.push(sampleOf(sim, owner));
  if (tally.castles[0]!.samples.length < MAX_SAMPLES) return;
  for (const t of tally.castles) {
    t.samples = Array.from({ length: MAX_SAMPLES / 2 }, (_, i) => {
      const a = t.samples[2 * i]!, b = t.samples[2 * i + 1]!;
      const mean = (key: keyof Sample): number => (a[key] + b[key]) >> 1;
      return {
        strength: mean('strength'), buildings: mean('buildings'), weapons: mean('weapons'), research: mean('research'),
        magic: mean('magic'), people: mean('people'),
      };
    });
  }
  tally.pace += 1;
}

/** Runs once per tick. */
export function tickTally(sim: Sim): void {
  if ((sim.clock & ((16 << sim.tally.pace) - 1)) === SAMPLE_TICK) takeSamples(sim);
}
