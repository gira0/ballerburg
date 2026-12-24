// The 13 spells of Ballerburg.exe (P8.3r; spec docs/spec/magic.md; notes/P8.3r-spells-port.md).
// A spell is one timed record of kind 8 with three handlers: start FUN_0040aed0 (0x40aed0), tick 0x40bb10 and
// end 0x40c480. Ported from the decompile; nothing here is checked against a run of the game.
// The match wires these rules up in sim/magic.ts (P8.3rb). Not ported: speech and sounds, weather and shield drawing.

import {
  COUNTER_GROUP, GRID_COLS, GRID_EMPTY, GRID_ROWS, RUIN_BASE,
  clearRuin, removeCell, removeWeapon, statuePick, takeIndex,
  type Castle, type CastleWorld, type RemovalEvent,
} from './removal.js';
import { SPELL_CHARGE_NONE } from './cpuPlannerTables.js';
import { fullDurability, isBelowHalfDurability } from './damage.js';
import { s16, SINE } from './shotPhysics.js';

export const SPELL_COST_TABLE_VA = 0x534f88; // int16 per id
export const SPELL_DURATION_TABLE_VA = 0x53517e; // byte per id, unit 16 ticks
export const SPELL_RECOVERY_TABLE_VA = 0x53515a; // byte per id, seconds of the magician's rest

export const SPELL = {
  SHIELD: 0x6e, METAL_SHIELD: 0x6f, RAIN: 0x70, FOG: 0x71, LIGHTNING: 0x72, THUNDERSTORM: 0x73, STORM: 0x74,
  EARTHQUAKE: 0x76, PLAGUE: 0x77, ROYAL_SHIELD: 0x7a, MAGIC_SAND: 0x7b, ICE_BREATH: 0x7c, HELL_SPRINGS: 0x7d,
} as const;
export type SpellId = (typeof SPELL)[keyof typeof SPELL];

export const Queen = { FOREST: 0, DESERT: 1, ICE: 2, VOLCANO: 3 } as const;

/**
 * Who a spell reaches. `own`: the caster's castle. `global`: everybody. `directed`: one chosen enemy castle.
 * `hostile`: every castle of another team that does not serve the caster's queen (a queen spell).
 */
export type SpellTarget = 'own' | 'global' | 'directed' | 'hostile';

export interface SpellInfo {
  id: SpellId;
  /** Name in the game's text table (phrase 0x200 + id - 0x6e). */
  name: string;
  cost: number;
  /** Ticks from start to end; 16 ticks are one second. */
  ticks: number;
  /** Seconds until the magician can cast or research again. */
  recovery: number;
  target: SpellTarget;
  /** The queen whose servants can have it (queen spells only). */
  queen?: number;
}

const info = (
  id: SpellId, name: string, cost: number, units: number, recovery: number, target: SpellTarget, queen?: number,
): SpellInfo => ({ id, name, cost, ticks: 16 * units, recovery, target, ...(queen === undefined ? {} : { queen }) });

export const SPELLS: readonly SpellInfo[] = [
  info(SPELL.SHIELD, 'Schutzzauber', 300, 40, 100, 'own'),
  info(SPELL.METAL_SHIELD, 'Metallschild', 300, 40, 100, 'own'),
  info(SPELL.RAIN, 'Regenzauber', 300, 20, 60, 'global'),
  info(SPELL.FOG, 'Nebel', 300, 40, 90, 'global'),
  info(SPELL.LIGHTNING, 'Blitz', 400, 2, 120, 'directed'),
  info(SPELL.THUNDERSTORM, 'Gewitter', 500, 6, 150, 'directed'),
  info(SPELL.STORM, 'Sturm', 400, 40, 90, 'global'),
  info(SPELL.EARTHQUAKE, 'Erdbeben', 500, 4, 150, 'directed'),
  info(SPELL.PLAGUE, 'Pesthauch', 500, 6, 120, 'directed'),
  info(SPELL.ROYAL_SHIELD, 'Königlicher Schild', 700, 90, 200, 'own', Queen.FOREST),
  info(SPELL.MAGIC_SAND, 'Magischer Sand', 700, 90, 200, 'hostile', Queen.DESERT),
  info(SPELL.ICE_BREATH, 'Eishauch', 700, 90, 200, 'hostile', Queen.ICE),
  info(SPELL.HELL_SPRINGS, 'Höllenquellen', 700, 90, 200, 'hostile', Queen.VOLCANO),
];

const byId = new Map<number, SpellInfo>(SPELLS.map((s) => [s.id, s]));

export function spellInfo(id: number): SpellInfo {
  const s = byId.get(id);
  if (s === undefined) throw new RangeError(`no spell ${id}`);
  return s;
}

/** A spell starts 0x40 ticks after it is cast (0x407b49). */
export const START_DELAY = 0x40;
export const MAGIC_TOWER = 0x1b;
export const READY = 0xff;
/** Default of the wind strength global 0x534ef4 (only read by the code). */
export const STORM_STRENGTH = 175;

const TYPE_HOUSE = 0x12;
const TYPE_CRATER = 0x10;
/** Weapon types (bit = id - 0x22) that Blitz can pick: all but 0x27..0x2a and ids above 0x33. */
const LIGHTNING_WEAPONS = 0x3fe1f;
const LIGHTNING_DAMAGE = 0x25;
const THUNDER_STRIKES = 5;
const THUNDER_DAMAGE = 10;
/** Cell types below this are walls and towers, the victims of the earthquake. */
const WALL_TYPES = 0x10;
const ICE_HIT_TICK = 0x50;
const ICE_HITS = 12;
export const ICE_SHOT_TYPE = 0x15;
const RAIN_TICK = 0x40;
const CRATER_ATTEMPTS = 18;

/** Where a player's castle stands (record 0x237f478..0x237f486). */
export interface CastleOrigin {
  /** Signed bytes; the world position of the corner is (x * 0x400, z * -0x400). */
  x: number;
  z: number;
  y: number;
  /** Quarter turns 0..3. */
  facing: number;
}

export interface Magician {
  /** 0x237f4b2: the spell he rests from or researches, 0 for none. */
  spell: number;
  /** 0x237f4a2: seconds of rest so far, `READY` when rested. */
  rest: number;
  /** 0x237f4a0: seconds of research left. */
  research: number;
  /** 0x237f430: bit (id - 0x6e) of every learned spell. */
  known: number;
}

export interface SpellPlayer {
  team: number;
  queen: number;
  inPlay: boolean;
  /** Computer players (0x237f498) pay from their budget pots instead of the Girokonto. */
  cpu: boolean;
  cash: number;
  /** 0x237f428. */
  account: number;
  /** Budget pots in the order of income.ts (0x237f4e0, 0x237f4dc, 0x237f4e4, 0x237f4e8). */
  pots: [number, number, number, number];
  /** 0x2380a00: gold spent on magic. */
  magicSpent: number;
  people: number;
  losses: number;
  /** Income rate (0x2399930) and the value it returns to (0x239ac90). */
  incomeRate: number;
  baseIncomeRate: number;
  /** 0x237f4b5: 1 stops class 0 shots, 2 stops class 1 shots. */
  shield: number;
  /** 0x2378c84 and 0x2378c88: Magischer Sand and Eishauch running against this player. */
  sand: number;
  ice: number;
  /** 0x237f443. */
  activeSpells: number;
  magician: Magician;
  origin: CastleOrigin;
}

export interface Weather {
  /** 0x2399973: rain spells running; gunpowder weapons cannot fire above 0. */
  rain: number;
  /** 0x2399974 and 0x2378c82. */
  fogCount: number;
  fog: boolean;
  /** 0x2378c83. */
  storms: number;
  /** 0x2399868 / 0x239986c, added to the level's wind. */
  wind: [number, number];
  /** 0x2399970 and the value of 0x239acd0 it returns to. */
  sky: number;
  normalSky: number;
}

export interface SpellWorld {
  /** Castles and the clock (0x2378c54), as in removal.ts. */
  world: CastleWorld;
  players: SpellPlayer[];
  weather: Weather;
}

/**
 * The random part of a cast order (0x49c758..0x49c76b): a word and 24 bytes. The game fills them with rand()
 * (0x411ef0, 0..32767): the word takes the whole value, each byte its low 8 bits.
 */
export interface SpellRoll {
  word: number;
  bytes: ArrayLike<number>;
}

export interface ActiveSpell {
  id: SpellId;
  caster: number;
  target: number;
  start: number;
  end: number;
  word: number;
  bytes: Uint8Array;
  /** Gewitter: strikes that have fallen. */
  struck: boolean[];
  /** Pesthauch: accumulator step and interval. */
  plague: { acc: number; interval: number };
}

export type SpellEvent =
  | RemovalEvent
  /** Rain puts out every fire of kind 0 (FUN_00412f50(0)); Greek fire (kind 1) keeps burning. */
  | { kind: 'extinguish' }
  /** An impact of shot type 0x15 one tick after `clock` (the area hit of P8.3l). */
  | { kind: 'impact'; owner: number; victim: number; shotType: number; x: number; y: number; z: number }
  | { kind: 'crater'; owner: number; cell: number; b: number; c: number };

export function newMagician(): Magician {
  return { spell: 0, rest: READY, research: 0, known: 1 << (SPELL.RAIN - 0x6e) };
}

export function newWeather(sky = 0): Weather {
  return { rain: 0, fogCount: 0, fog: false, storms: 0, wind: [0, 0], sky, normalSky: sky };
}

function playerOf(w: Pick<SpellWorld, 'players'>, p: number): SpellPlayer {
  const player = w.players[p];
  if (player === undefined) throw new RangeError(`no player ${p}`);
  return player;
}

function castleOf(w: SpellWorld, p: number): Castle {
  const castle = w.world.castles[p];
  if (castle === undefined) throw new RangeError(`no castle ${p}`);
  return castle;
}

/** Finished buildings in the counter group of `type` (FUN_004210e0 without pending ones). */
const finished = (castle: Castle, type: number): number => castle.finished[COUNTER_GROUP[type]!]!;

/** Players in play on another team who do not serve `queen`. */
export function hostile(w: Pick<SpellWorld, 'players'>, caster: number, queen: number): number[] {
  const team = playerOf(w, caster).team;
  return w.players.flatMap((p, i) => (p.inPlay && p.team !== team && p.queen !== queen ? [i] : []));
}

export type CastRefusal = 'no tower' | 'resting' | 'researching' | 'unknown' | 'wrong queen' | 'bad target' | 'no gold';

/**
 * Whether `caster` can cast `id` now. The tower, rest and research rules are the manual's and match the
 * counters; the gold test is assumed (the menu code that greys the button out is not traced).
 */
export function castRefusal(w: SpellWorld, caster: number, id: number, target: number): CastRefusal | undefined {
  const spell = spellInfo(id);
  const p = playerOf(w, caster);
  if (finished(castleOf(w, caster), MAGIC_TOWER) === 0) return 'no tower';
  if (p.magician.research > 0) return 'researching';
  if (p.magician.rest !== READY) return 'resting';
  if ((p.magician.known & (1 << (id - 0x6e))) === 0) return 'unknown';
  if (spell.queen !== undefined && spell.queen !== p.queen) return 'wrong queen';
  if (spell.target === 'directed') {
    const t = w.players[target];
    if (t === undefined || !t.inPlay || t.team === p.team) return 'bad target';
  }
  if (p.cash + p.account < spell.cost) return 'no gold';
  return undefined;
}

/**
 * Cast order (0x49c6d0): the magician starts to rest, a human's Girokonto is debited, and the spell record
 * starts 0x40 ticks later. Throws when `castRefusal` gives a reason.
 */
export function castSpell(w: SpellWorld, caster: number, id: SpellId, target: number, roll: SpellRoll): ActiveSpell {
  const why = castRefusal(w, caster, id, target);
  if (why !== undefined) throw new Error(`cannot cast ${spellInfo(id).name}: ${why}`);
  return orderSpell(w, caster, id, target, roll);
}

/** The cast order itself (0x4071c0). Like the game's it checks nothing: a menu or the computer's planner did. */
export function orderSpell(w: SpellWorld, caster: number, id: SpellId, target: number, roll: SpellRoll): ActiveSpell {
  const spell = spellInfo(id);
  const p = playerOf(w, caster);
  p.magician.spell = id;
  p.magician.rest = 0;
  if (!p.cpu) p.account -= spell.cost;
  const start = w.world.clock + START_DELAY;
  return {
    id, caster, target, start, end: start + spell.ticks, word: roll.word & 0xffff,
    bytes: Uint8Array.from({ length: 24 }, (_, i) => roll.bytes[i] ?? 0), struck: [], plague: { acc: 0, interval: 0 },
  };
}

/** One second of the magician (FUN_004182f0): rest goes on, research needs a finished tower. */
export function magicianSecond(w: SpellWorld, p: number): void {
  const m = playerOf(w, p).magician;
  // Without a spell the game reads byte 0 of its table: after a finished or cancelled research a rest lasts 50 s at most.
  const rest = byId.get(m.spell)?.recovery ?? SPELL_CHARGE_NONE;
  m.rest = m.rest < rest ? m.rest + 1 : READY;
  if (m.research > 0 && finished(castleOf(w, p), MAGIC_TOWER) > 0) {
    m.research -= 1;
    if (m.research <= 0 && m.spell !== 0) {
      m.known |= 1 << (m.spell - 0x6e);
      m.spell = 0;
    }
  } else {
    m.research = 0; // without a finished tower the research is lost, not paused (0x4182f0)
  }
  if (m.rest === READY && m.research === 0) m.spell = 0;
}

/** Seconds a research order takes (0x415fa5). It is free. */
export const RESEARCH_SECONDS = 30;

/** Basic spells of a free match, bit (id - 0x6e): all nine (0x49db93 sets 0x37f). The queen bits come on top. */
export const BASIC_SPELLS = 0x37f;

export interface ResearchRules {
  /** Spells of the level, 0x239995c: bits 0..11 basic, bit 12 + queen for the queen's own. */
  allowed: number;
  /** A person's draw in chapters 5 and from 7 on goes in two steps (0x48207e). */
  staged: boolean;
}

/**
 * The spells that the next research can bring, as bits (id - 0x6e); 0 when there is nothing left to learn. The
 * player does not choose: the game draws one of these (0x481f35..0x4820ea for a person, 0x415ea2 for the computer).
 */
export function researchPool(p: SpellPlayer, rules: ResearchRules): number {
  const { known } = p.magician;
  if ((known & 0xf000) !== 0) return 0; // the queen's spell is always the last one
  let count = 0;
  for (let bit = 0; bit < 32; bit++) count += (known >>> bit) & 1;
  if (count < 4 && (rules.allowed & 0xfff) !== known) {
    let pool = rules.allowed & ~known & BASIC_SPELLS;
    // First one of Schutzzauber, Metallschild, Nebel and Sturm, then one of the attacks.
    if (rules.staged && !p.cpu) pool &= count === 1 ? 0x4f : count === 2 ? 0xfb0 : 0xfff;
    return pool;
  }
  if (count > 4) return 0;
  const queen = 1 << (12 + p.queen);
  // Only the computer checks that the level allows the queen's spell.
  return p.cpu ? rules.allowed & queen : queen;
}

/** Draws from a non-empty pool with `rand() % 12` until one fits; a queen's spell needs no draw. */
export function drawResearch(pool: number, rand: () => number): SpellId {
  if (pool === 0) throw new RangeError('nothing to research');
  if ((pool & 0xfff) === 0) return (0x6e + 31 - Math.clz32(pool)) as SpellId;
  let n = rand() % 12;
  while ((pool & (1 << n)) === 0) n = rand() % 12;
  return (0x6e + n) as SpellId;
}

// Budget pots a computer player pays a spell from (0x40b093 switch): pot indices, each pays an equal share.
const CPU_POTS: Record<SpellId, readonly number[]> = {
  0x6e: [3, 1], 0x6f: [3, 1], 0x70: [1, 3], 0x71: [1], 0x72: [0], 0x73: [0], 0x74: [1], 0x76: [1, 0], 0x77: [1, 0],
  0x7a: [0, 1], 0x7b: [0, 1], 0x7c: [0, 1], 0x7d: [0, 1],
};

function charge(p: SpellPlayer, id: SpellId): void {
  const { cost } = spellInfo(id);
  p.cash -= cost;
  p.magicSpent += cost;
  if (!p.cpu) {
    p.account += cost; // the order already took it from the account
    return;
  }
  const pots = CPU_POTS[id];
  for (const k of pots) p.pots[k]! -= cost >> (pots.length - 1);
}

/** Start handler (0x40aed0), run when the clock reaches `spell.start`. */
export function startSpell(w: SpellWorld, spell: ActiveSpell): SpellEvent[] {
  const events: SpellEvent[] = [];
  const caster = playerOf(w, spell.caster);
  const air = w.weather;
  caster.activeSpells += 1;
  charge(caster, spell.id);
  switch (spell.id) {
    case SPELL.SHIELD:
      caster.shield = 1;
      break;
    case SPELL.METAL_SHIELD:
      caster.shield = 2;
      break;
    case SPELL.FOG:
      air.fog = true;
      air.fogCount += 1;
      break;
    case SPELL.STORM: {
      const angle = spell.bytes[0]!;
      air.wind = [(SINE[(angle + 0x400) & 0xfff]! * STORM_STRENGTH) >> 12, (SINE[angle]! * STORM_STRENGTH) >> 12];
      air.sky = 7;
      air.storms += 1;
      break;
    }
    case SPELL.PLAGUE: {
      const share = Math.trunc((playerOf(w, spell.target).people * 25) / 100);
      spell.plague = { acc: 0, interval: share === 0 ? 10000 : s16(Math.trunc((6 << 7) / share)) };
      break;
    }
    case SPELL.MAGIC_SAND:
      for (const i of hostile(w, spell.caster, Queen.DESERT)) playerOf(w, i).sand += 1;
      break;
    case SPELL.ICE_BREATH:
      for (const i of hostile(w, spell.caster, Queen.ICE)) playerOf(w, i).ice += 1;
      break;
    case SPELL.HELL_SPRINGS:
      openSprings(w, spell, events);
      break;
  }
  return events;
}

/**
 * Quellen der Hölle: 18 / max(2, targets) craters per hostile castle, each on the first free tile of up to 24
 * drawn from the order's bytes (0x40b8e0..0x40b9d8). The byte cursor runs on from castle to castle.
 */
function openSprings(w: SpellWorld, spell: ActiveSpell, events: SpellEvent[]): void {
  const targets = hostile(w, spell.caster, Queen.VOLCANO);
  const perCastle = Math.trunc(CRATER_ATTEMPTS / Math.max(2, targets.length));
  let k = 0;
  for (const victim of targets) {
    const castle = castleOf(w, victim);
    let b = 0;
    let c = 0;
    for (let n = 0; n < perCastle; n++) {
      for (let attempt = 0, placed = false; attempt < 24 && !placed; attempt++) {
        b = (b + spell.bytes[2 * k]!) % GRID_ROWS;
        c = (c + spell.bytes[2 * k + 1]!) % GRID_COLS;
        k = (k + 1) % 12;
        if (castle.cellGrid[b * GRID_COLS + c] !== GRID_EMPTY) continue;
        const cell = placeCrater(castle, spell.caster, b, c);
        if (cell !== undefined) events.push({ kind: 'crater', owner: victim, cell, b, c });
        placed = true;
      }
    }
  }
}

/**
 * A lava crater (type 16) with the caster's number in bits 12..13 of its flags. The game queues it as a building
 * order without build time (FUN_00406730); here it is finished at once, at the head of the cell list.
 */
function placeCrater(castle: Castle, caster: number, b: number, c: number): number | undefined {
  const index = takeIndex(castle.cells, castle.freedCells, 200);
  if (index === undefined) return undefined;
  const t = b * GRID_COLS + c;
  const ruin = castle.weaponGrid[t]!;
  if (ruin >= RUIN_BASE && ruin < 0xfe) clearRuin(castle, ruin - RUIN_BASE);
  castle.cells[index] = { type: TYPE_CRATER, b, c, flags: caster << 12, durability: fullDurability(TYPE_CRATER) };
  castle.cellOrder.unshift(index);
  castle.cellGrid[t] = index;
  castle.finished[COUNTER_GROUP[TYPE_CRATER]!]! += 1;
  return index;
}

/** Tick handler (0x40bb10), run for every clock value after `start` up to and including `end`. */
export function tickSpell(w: SpellWorld, spell: ActiveSpell): SpellEvent[] {
  const events: SpellEvent[] = [];
  const now = w.world.clock;
  const elapsed = now - spell.start;
  const air = w.weather;
  switch (spell.id) {
    case SPELL.RAIN:
      if (elapsed === RAIN_TICK) {
        events.push({ kind: 'extinguish' });
        air.rain += 1;
      }
      break;
    case SPELL.THUNDERSTORM:
      for (let i = 0; i < THUNDER_STRIKES; i++) {
        if (!spell.struck[i] && elapsed === (spell.bytes[i]! & 0x3f)) {
          spell.struck[i] = true;
          strike(w, spell.target, spell.bytes[12 + 2 * i]!, events);
        }
      }
      break;
    case SPELL.STORM: {
      if ((elapsed & 0x3f) === 0x3f) {
        const word = spell.bytes[0]! | (spell.bytes[1]! << 8);
        const angle = ((word - 0x574) * (elapsed >> 6)) & 0xfff;
        air.wind = [
          (SINE[(angle + 0x400) & 0xfff]! * STORM_STRENGTH) >> 12, (SINE[angle]! * STORM_STRENGTH) >> 12,
        ];
      }
      const left = spell.end - now;
      if (left === 0x20 && --air.storms === 0) air.sky = air.normalSky;
      if (left <= 0x20) air.wind = [0, 0];
      break;
    }
    case SPELL.PLAGUE: {
      const t = playerOf(w, spell.target);
      spell.plague.acc += 8;
      if (spell.plague.interval <= spell.plague.acc) {
        spell.plague.acc -= spell.plague.interval;
        if (t.people > 0) t.people -= 1;
        t.losses += 1;
      }
      break;
    }
    case SPELL.ROYAL_SHIELD:
      playerOf(w, spell.caster).shield = Math.trunc(elapsed / 0xa0) % 2 === 0 ? 1 : 2;
      for (const p of w.players) {
        if (p.queen === Queen.FOREST && p.people > 0) p.incomeRate = (p.baseIncomeRate + 2) & 0xff;
      }
      break;
    case SPELL.ICE_BREATH:
      if (elapsed === ICE_HIT_TICK) iceHits(w, spell, events);
      break;
  }
  // Every spell tick also caps each castle's people at 10 per Bauernhaus (0x40c2f0..).
  w.players.forEach((p, i) => {
    p.people = Math.min(p.people, finished(castleOf(w, i), TYPE_HOUSE) * 10);
  });
  return events;
}

/** One bolt of the Gewitter: 10 damage to a building drawn like the Statue's (no half-durability rule). */
function strike(w: SpellWorld, target: number, roll: number, events: SpellEvent[]): void {
  const castle = castleOf(w, target);
  if (castle.liveBuildings === 0) return;
  const index = statuePick(castle, roll % castle.liveBuildings);
  if (index === undefined) return;
  const cell = castle.cells[index]!;
  if (cell.durability > THUNDER_DAMAGE) cell.durability -= THUNDER_DAMAGE;
  else removeCell(w.world, target, index, true, events as RemovalEvent[]);
}

/** Eishauch: half income and 12 impacts at random places of every hostile castle. */
function iceHits(w: SpellWorld, spell: ActiveSpell, events: SpellEvent[]): void {
  for (const victim of hostile(w, spell.caster, Queen.ICE)) {
    const p = playerOf(w, victim);
    p.incomeRate = p.baseIncomeRate >> 1;
    const { x, z, y, facing } = p.origin;
    for (let i = 0; i < ICE_HITS; i++) {
      const u = 32 * spell.bytes[2 * i]!;
      const v = 32 * (spell.bytes[2 * i + 1]! % 0xc0);
      const [dx, dz] = [[u, -v], [-v, -u], [-u, v], [v, u]][facing & 3]!;
      events.push({
        kind: 'impact', owner: spell.caster, victim, shotType: ICE_SHOT_TYPE,
        x: s16(x * 0x400 + dx!), y, z: s16(z * -0x400 + dz!),
      });
    }
  }
}

/**
 * End handler (0x40c480), run at `spell.end` after that tick. `weaponOrder` is the target's weapon list in the
 * game's order (head 0x237f493); without it Blitz draws in slot order.
 */
export function endSpell(w: SpellWorld, spell: ActiveSpell, weaponOrder?: readonly number[]): SpellEvent[] {
  const events: SpellEvent[] = [];
  const caster = playerOf(w, spell.caster);
  const air = w.weather;
  caster.activeSpells -= 1;
  switch (spell.id) {
    case SPELL.SHIELD:
      caster.shield &= 0xfe;
      break;
    case SPELL.METAL_SHIELD:
      caster.shield &= 0xfd;
      break;
    case SPELL.RAIN:
      air.rain -= 1;
      break;
    case SPELL.FOG:
      if (--air.fogCount === 0) air.fog = false;
      break;
    case SPELL.LIGHTNING:
      lightning(w, spell, events, weaponOrder);
      break;
    case SPELL.EARTHQUAKE:
      earthquake(w, spell, events);
      break;
    case SPELL.ROYAL_SHIELD:
      for (const p of w.players) {
        if (p.queen !== Queen.FOREST) continue;
        caster.shield = 0;
        p.incomeRate = p.baseIncomeRate;
      }
      break;
    case SPELL.MAGIC_SAND:
      for (const i of hostile(w, spell.caster, Queen.DESERT)) playerOf(w, i).sand -= 1;
      break;
    case SPELL.ICE_BREATH:
      for (const i of hostile(w, spell.caster, Queen.ICE)) {
        const p = playerOf(w, i);
        p.ice -= 1;
        p.incomeRate = p.baseIncomeRate;
      }
      break;
    case SPELL.HELL_SPRINGS:
      closeSprings(w, spell, events);
      break;
  }
  return events;
}

/** Blitz: 37 damage to the cell under one drawn weapon; below half durability the weapon is lost. */
function lightning(
  w: SpellWorld, spell: ActiveSpell, events: SpellEvent[], weaponOrder?: readonly number[],
): void {
  const castle = castleOf(w, spell.target);
  if (castle.liveWeapons === 0) return;
  const order = weaponOrder ?? [...castle.weapons.keys()];
  const eligible = order.filter((slot) => {
    const weapon = castle.weapons[slot];
    return weapon !== undefined && weapon.type >= 0x22 && weapon.type < 0x36
      && (LIGHTNING_WEAPONS & (1 << (weapon.type - 0x22))) !== 0;
  });
  const slot = eligible[(spell.bytes[0]! % castle.liveWeapons) % eligible.length];
  if (slot === undefined) return;
  const weapon = castle.weapons[slot]!;
  const index = castle.cellGrid[weapon.b * GRID_COLS + weapon.c]!;
  const cell = castle.cells[index];
  if (cell === undefined) return;
  if (cell.durability <= LIGHTNING_DAMAGE) {
    removeCell(w.world, spell.target, index, true, events as RemovalEvent[]);
    return;
  }
  cell.durability -= LIGHTNING_DAMAGE;
  if (isBelowHalfDurability(cell.durability, cell.type)) {
    removeWeapon(w.world, spell.target, slot, events as RemovalEvent[]);
  }
}

/**
 * Erdbeben: every wall and tower loses 6 + (acc % 25), so 6 to 30, where acc starts at the order's word and
 * grows by one order byte per wall.
 */
function earthquake(w: SpellWorld, spell: ActiveSpell, events: SpellEvent[]): void {
  if (playerOf(w, spell.target).team === playerOf(w, spell.caster).team) return;
  const castle = castleOf(w, spell.target);
  let acc = s16(spell.word);
  let n = 0;
  for (const index of [...castle.cellOrder]) {
    const cell = castle.cells[index];
    if (cell === undefined || cell.type >= WALL_TYPES) continue;
    acc += spell.bytes[n++ % 24]!;
    const left = cell.durability - (acc % 25) - 6;
    if (left < 1) {
      removeCell(w.world, spell.target, index, true, events as RemovalEvent[]);
      continue;
    }
    cell.durability = left & 0xff;
    if (!isBelowHalfDurability(cell.durability, cell.type)) continue;
    const slot = castle.weaponGrid[cell.b * GRID_COLS + cell.c]!;
    if (slot < RUIN_BASE) removeWeapon(w.world, spell.target, slot, events as RemovalEvent[]);
  }
}

/** The caster's craters vanish without explosion or ruin (removal mode 1, 0x40c99d). */
function closeSprings(w: SpellWorld, spell: ActiveSpell, events: SpellEvent[]): void {
  for (const victim of hostile(w, spell.caster, Queen.VOLCANO)) {
    const castle = castleOf(w, victim);
    for (let t = 0; t < GRID_ROWS * GRID_COLS; t++) {
      const index = castle.cellGrid[t]!;
      const cell = index < 0xfe ? castle.cells[index] : undefined;
      if (cell?.type !== TYPE_CRATER || ((cell.flags >> 12) & 3) !== spell.caster) continue;
      removeCell(w.world, victim, index, false, events as RemovalEvent[]);
    }
  }
}

/** Run whatever handlers are due at the current clock. `done` is true after the end handler. */
export function runSpell(
  w: SpellWorld, spell: ActiveSpell, weaponOrder?: readonly number[],
): { events: SpellEvent[]; done: boolean } {
  const now = w.world.clock;
  if (now < spell.start) return { events: [], done: false };
  const events = now === spell.start ? startSpell(w, spell) : tickSpell(w, spell);
  const done = now === spell.end;
  if (done) events.push(...endSpell(w, spell, weaponOrder));
  return { events, done };
}

// Effects other systems have to ask about.

/** Table 0x53520a: the six gunpowder weapons 0x2e..0x33 cannot fire while it rains (0x42466f). */
export function blockedByRain(weather: Weather, weaponId: number): boolean {
  return weather.rain > 0 && weaponId >= 0x2e && weaponId <= 0x33;
}

/** Shot class by weapon id (byte 0x535274 + id - 0x22): 0 catapults and ballistas, 1 guns, 2 passes every shield. */
export function shotClass(weaponId: number): 0 | 1 | 2 {
  if (weaponId < 0x22 || weaponId > 0x35) throw new RangeError(`no weapon ${weaponId}`);
  if ((weaponId >= 0x27 && weaponId <= 0x2a) || weaponId === 0x35) return 2;
  return weaponId >= 0x2e ? 1 : 0;
}

/** Shield radius in world units (375 * 16). */
export const SHIELD_RADIUS = 6000;

/**
 * FUN_00402970: where a shot at `pos` stops at the shield around `centre`, or undefined when it goes on. The
 * caller leaves out the shooter's own castle. The stopped shot does no damage.
 */
export function shieldStop(
  shield: number, weaponId: number, centre: readonly [number, number, number], pos: readonly [number, number, number],
): [number, number, number] | undefined {
  const bit = [1, 2, 0][shotClass(weaponId)]!;
  if ((shield & bit) === 0) return undefined;
  const d = [0, 1, 2].map((i) => (pos[i]! - centre[i]!) >> 4);
  const square = d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2;
  if (square >= 375 ** 2) return undefined;
  const length = Math.max(1, Math.floor(Math.sqrt(square)));
  const at = (i: number): number => s16(centre[i]! + Math.trunc((d[i]! * SHIELD_RADIUS) / length));
  return [at(0), at(1), at(2)];
}

/**
 * Magischer Sand (0x403913 and 0x4043ea): gold that a caster's side of the desert queen gets for damage done to
 * a castle under the sand. `shooter` earns, `victim` owns the hit cell.
 */
export function sandGold(shooter: SpellPlayer, victim: SpellPlayer, cost: number, type: number, damage: number): number {
  if (victim.sand === 0 || shooter.queen !== Queen.DESERT) return 0;
  return Math.trunc(Math.trunc((cost * damage) / fullDurability(type)) / 4);
}

/** Nebel on the computer opponent (FUN_00422960): one aim level worse, and it no longer allows for the wind. */
export function fogAim(weather: Weather, level: number): { level: number; seesWind: boolean } {
  return { level: weather.fogCount > 0 ? level - 1 : level, seesWind: !weather.fog };
}
