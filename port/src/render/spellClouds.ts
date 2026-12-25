// Clouds of spells over a whole castle (P8.4fn; notes/P8.4fn-spell-clouds.md): dust of an earthquake, plague, sand, and the
// grey cloud of lightning, thunderstorm and a destroyed Statue. The game counts four timers per castle down (0x414010) and
// adds one particle per tick for each that runs (0x465210). Render units, y down; no DOM.
import { CASTLE_CELL, castleGridToWorld } from '../castles.js';
import { STATUE_TIMER } from '../removal.js';
import { Queen, SPELL, hostile, spellInfo, type SpellWorld } from '../spells.js';
import { spellPlayers, type SpellRecord } from '../sim/magic.js';
import { STATE } from '../sim/queue.js';
import type { Sim, SimCastle, SimEvent } from '../sim/state.js';
import type { NewParticle } from './particles.js';
import { COLOURS, type Rand } from './shotEffects.js';
import { WORLD_PER_UNIT } from './terrainMesh.js';

/** In the order in which the game draws them, and so their random numbers. */
export const CLOUDS = ['dust', 'plague', 'sand', 'grey'] as const;
export type Cloud = (typeof CLOUDS)[number];
const DUST = 16, HAZE = 3, RAIN_CLOUD = 4;
const PLAGUE_GREEN = [0, 133, 78], SAND = [224, 194, 115];
/** A lightning or thunderstorm sets the grey cloud's timer to this, whatever the spell's own length. */
const GREY_TICKS = 8;
const TYPE_STATUE = 28;
const UNITS_PER_CELL = CASTLE_CELL / WORLD_PER_UNIT;

/** One particle of a cloud over `castle`. */
export function cloudParticle(cloud: Cloud, { start, ground }: Pick<SimCastle, 'start' | 'ground'>, rand: Rand): NewParticle {
  const grey = cloud === 'grey';
  // A place in the castle's 160 x 120 units, seen from its corner. The grey cloud keeps to the middle.
  const u = grey ? 40 + (rand() % 80) : rand() % 160, v = grey ? 40 + (rand() % 40) : rand() % 120;
  const [x, z] = castleGridToWorld(start, u / UNITS_PER_CELL, v / UNITS_PER_CELL);
  const at = { x: x / WORLD_PER_UNIT, y: ground / WORLD_PER_UNIT, z: z / WORLD_PER_UNIT };
  if (grey) {
    // Largest and lowest over the middle.
    const size = (80 - Math.hypot(u - 80, v - 60)) * 0.3, [r, g, b] = COLOURS.white;
    return { ...at, y: at.y - 100 - size / 2, w: 1.5 * size, h: size, r, g, b, a: 0xf2, kind: RAIN_CLOUD, left: 120, da: -2 };
  }
  if (cloud === 'dust') {
    const [r, g, b] = COLOURS.dust;
    return { ...at, y: at.y - 3, w: 18, h: 6, r, g, b, a: 0xf0, kind: DUST, left: 30, grow: 1.5, growH: 0.5, da: -8 };
  }
  const [r, g, b] = (cloud === 'plague' ? PLAGUE_GREEN : SAND) as [number, number, number];
  return { ...at, y: at.y - 10, w: 9, h: 6, r, g, b, a: 0x79, kind: HAZE, left: 120, grow: 0.3, growH: 0.2, da: -1 };
}

/** What a spell raises when it starts (0x40aed0): the cloud, its timer, and the castles. */
export function cloudsOf(
  players: SpellWorld['players'], { type, spell: { caster, target } }: SpellRecord,
): { cloud: Cloud; ticks: number; castles: readonly number[] } | undefined {
  switch (type) {
    case SPELL.LIGHTNING:
    case SPELL.THUNDERSTORM:
      return { cloud: 'grey', ticks: GREY_TICKS, castles: [target] };
    case SPELL.EARTHQUAKE:
      return { cloud: 'dust', ticks: spellInfo(type).ticks, castles: players[target]!.team === players[caster]!.team ? [] : [target] };
    case SPELL.PLAGUE:
      return { cloud: 'plague', ticks: spellInfo(type).ticks, castles: [target] };
    case SPELL.MAGIC_SAND:
      return { cloud: 'sand', ticks: spellInfo(type).ticks, castles: hostile({ players }, caster, Queen.DESERT) };
    default:
      return undefined;
  }
}

export class SpellClouds {
  private readonly timers: Record<Cloud, number>[];
  private readonly seen = new WeakSet<SpellRecord>();

  constructor(private readonly sim: Sim) {
    this.timers = sim.castles.map(() => ({ dust: 0, plague: 0, sand: 0, grey: 0 }));
  }

  /** A Statue that falls by force brings the cloud over the castle of the player who shot last (0x405d13). */
  event(e: SimEvent): void {
    if (e.kind !== 'removal' || e.what.kind !== 'ruin' || e.what.type !== TYPE_STATUE) return;
    const struck = this.timers[this.sim.statuePlayer];
    if (struck) struck.grey = STATUE_TIMER;
  }

  /** The particles of one tick. Call after the tick and its events. */
  tick(rand: Rand): NewParticle[] {
    const { actions, castles, clock } = this.sim;
    for (const a of actions) {
      const record = a as SpellRecord;
      if (a.state !== STATE.spell || record.start >= clock || this.seen.has(record)) continue;
      this.seen.add(record);
      const raised = cloudsOf(spellPlayers(this.sim), record);
      // A view that joins a running match finds spells that started earlier.
      for (const i of raised?.castles ?? []) this.timers[i]![raised!.cloud] = Math.max(0, raised!.ticks - (clock - 1 - record.start));
    }
    return this.timers.flatMap((timer, i) => CLOUDS.flatMap((cloud) => {
      if (timer[cloud] === 0) return [];
      timer[cloud] -= 1; // before drawing, so the last tick shows nothing
      return timer[cloud] > 0 ? [cloudParticle(cloud, castles[i]!, rand)] : [];
    }));
  }
}
