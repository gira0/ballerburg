// Magic in a match (P8.3rb, P8.3rc; notes/P8.3rb-spells-in-match.md): the research and cast orders, the magician's
// seconds, spell records in the action queue, and what a running spell does to shots. The rules of the spells are in
// spells.ts; this file connects them to the match state.
//
// Not ported: a building does not shield the one behind it from an Eishauch impact (0x4048f0).

import type { Lcg } from '../computerOpponent.js';
import { buildingCost } from '../economy.js';
import { castleGridToWorld } from '../castles.js';
import { GRID_COLS, GRID_EMPTY, GRID_ROWS, damageCell, footprint, type RemovalEvent } from '../removal.js';
import { cdiv, type Vec3 } from '../shotPhysics.js';
import {
  MAGIC_TOWER, RESEARCH_SECONDS, SPELLS, castRefusal, castSpell, drawResearch, endSpell, magicianSecond, newMagician,
  newWeather, researchPool, sandGold, shieldStop, spellInfo, startSpell, tickSpell,
  type ActiveSpell, type CastRefusal, type SpellEvent, type SpellId, type SpellPlayer, type SpellWorld, type Weather,
} from '../spells.js';
import { STATE, type QueueRecord } from './queue.js';
import { cellCentre, count, enqueue, isComputer, squareAt, type CastleSetup, type Sim, type SimCastle } from './state.js';
import { TYPE_ROCKET_BALL } from './tables.js';

export interface Magic {
  /** One per castle. Gold, people and income rate are copied from the castle before the rules of spells.ts run. */
  readonly players: SpellPlayer[];
  /** Spells the level allows each player (0x239995c). */
  readonly allowed: number[];
  /** Seconds before which a player cannot cast (byte 0x2399980 times 10). */
  readonly delay: number[];
  readonly weather: Weather;
}

export interface SpellRecord extends QueueRecord { spell: ActiveSpell }
export interface AreaRecord extends QueueRecord { at: Vec3 }

export type MagicRefusal =
  | 'no tower' | 'resting' | 'researching' | 'unlearnt' | 'wrong queen' | 'bad target' | 'gold' | 'too early'
  | 'not offered' | 'nothing to learn' | 'unknown type';

/** Queue records of magic are orders (bit 3) that the removal of a cell does not cancel (bit 0x40). */
const KEY = 0x48;
const TYPE_CRATER = 0x10;
/** A magician's second is 16 ticks (0x414bbd). */
const SECOND_MASK = 15;
/** Splash of a shot type: radius (word at 0x5356f0 + 10 * t) and damage at the centre (byte at 0x5356f8 + 10 * t). */
export const SPLASH: Readonly<Record<number, { radius: number; damage: number }>> = { 0x15: { radius: 1224, damage: 10 } };
/** Height of a building by type, for the centre a splash is measured to: word at 0x518238 + 18 * type. */
export const CELL_HEIGHT = [
  865, 865, 865, 865, 865, 865, 1120, 1120, 1120, 1120, 1120, 1120, 1280, 1690, 1290, 1690, 100, 250, 310, 310, 360,
  400, 390, 0, 270, 920, 400, 1110, 490, 1030, 5114, 360, 360, 5114,
] as const;
/** Research bit of 0x237f42c that halves splash damage (0x4043..). */
const RESEARCH_STURDY = 0x20;
/** A splash reaches the castle whose ground rectangle, grown by this, holds the hit (0x404..: 2000). */
const SPLASH_MARGIN = 2000;

type Report = (events: readonly RemovalEvent[]) => void;

export function newMagic(sim: Pick<Sim, 'castles'>, setups: readonly CastleSetup[]): Magic {
  const players = setups.map((s, i): SpellPlayer => ({
    team: s.team ?? i,
    queen: s.queen ?? 0,
    inPlay: true,
    cpu: s.level > 0,
    cash: 0,
    account: 0,
    pots: [0, 0, 0, 0],
    magicSpent: 0,
    people: 0,
    losses: 0,
    incomeRate: s.income,
    baseIncomeRate: s.income,
    shield: 0,
    sand: 0,
    ice: 0,
    activeSpells: 0,
    magician: newMagician(),
    origin: { x: s.start.col, z: s.start.row, y: sim.castles[i]!.ground, facing: s.start.type },
  }));
  return {
    players,
    // A free match allows the nine basic spells and the queen's own (0x49db93..0x49dbf3).
    allowed: setups.map((s, i) => s.spells ?? 0x37f | (1 << (12 + players[i]!.queen))),
    delay: setups.map((s) => s.magicDelay ?? 0),
    weather: newWeather(),
  };
}

// ---- the match state as spells.ts sees it ----

function load(sim: Sim): SpellWorld {
  for (const [i, p] of sim.magic.players.entries()) {
    const castle = sim.castles[i]!;
    const { wealth } = castle;
    p.inPlay = !castle.lost;
    p.cash = wealth.gold;
    p.account = 0;
    p.pots = [...wealth.pots];
    p.people = wealth.people;
    p.incomeRate = castle.income;
  }
  return { world: sim, players: sim.magic.players, weather: sim.magic.weather };
}

function store(sim: Sim): void {
  for (const [i, p] of sim.magic.players.entries()) {
    const castle = sim.castles[i]!;
    const { wealth } = castle;
    wealth.gold = p.cash + p.account;
    wealth.pots = [...p.pots];
    wealth.people = p.people;
    castle.income = p.incomeRate;
    p.cash = 0;
    p.account = 0;
  }
}

// ---- orders ----

const isSpell = (id: number): boolean => SPELLS.some((s) => s.id === id);
const hasTower = (castle: SimCastle): boolean => count(castle, MAGIC_TOWER) > 0;
const tooEarly = (sim: Sim, owner: number): boolean => (sim.clock >> 4) <= sim.magic.delay[owner]!;

/** What keeps a player from starting a research now, or undefined. */
export function learnRefusal(sim: Sim, owner: number, spell?: number): MagicRefusal | undefined {
  if (spell !== undefined && !isSpell(spell)) return 'unknown type';
  const castle = sim.castles[owner]!;
  const p = sim.magic.players[owner]!;
  if (!hasTower(castle)) return 'no tower';
  if (p.magician.research > 0) return 'researching';
  // The computer also waits out the level's delay and its rest (0x415919..0x415980); a person does not.
  if (isComputer(castle) && tooEarly(sim, owner)) return 'too early';
  if (isComputer(castle) && p.magician.rest !== 0xff) return 'resting';
  const pool = researchPool(p, { allowed: sim.magic.allowed[owner]!, staged: sim.inputs.rules.stagedSpells === true });
  if (pool === 0) return 'nothing to learn';
  return spell !== undefined && (pool & (1 << (spell - 0x6e))) === 0 ? 'not offered' : undefined;
}

/**
 * Start a research of 30 s. The game draws the spell (rand); `spell` only names one of the spells the draw could
 * bring, for tests and scripts.
 */
export function learn(sim: Sim, owner: number, spell?: number): MagicRefusal | undefined {
  const why = learnRefusal(sim, owner, spell);
  if (why !== undefined) return why;
  const p = sim.magic.players[owner]!;
  const pool = researchPool(p, { allowed: sim.magic.allowed[owner]!, staged: sim.inputs.rules.stagedSpells === true });
  p.magician.spell = spell ?? drawResearch(pool, () => sim.rng.next());
  p.magician.research = RESEARCH_SECONDS;
  return undefined;
}

const REFUSALS: Readonly<Record<CastRefusal, MagicRefusal>> = {
  'no tower': 'no tower', resting: 'resting', researching: 'researching', unknown: 'unlearnt',
  'wrong queen': 'wrong queen', 'bad target': 'bad target', 'no gold': 'gold',
};

const targetOf = (spell: number, owner: number, target: number): number =>
  (spellInfo(spell).target === 'directed' ? target : owner);

/** What keeps a player from casting a spell now, or undefined. */
export function spellRefusal(sim: Sim, owner: number, spell: number, target: number): MagicRefusal | undefined {
  if (!isSpell(spell)) return 'unknown type';
  if (tooEarly(sim, owner)) return 'too early';
  const why = castRefusal(load(sim), owner, spell, targetOf(spell, owner, target));
  store(sim);
  return why === undefined ? undefined : REFUSALS[why];
}

/** Cast order: paid and resting at once, and a spell record in the queue. `target` matters for directed spells only. */
export function cast(sim: Sim, owner: number, spell: number, target: number): MagicRefusal | undefined {
  const why = spellRefusal(sim, owner, spell, target);
  if (why !== undefined) return why;
  const rand = (rng: Lcg): number => rng.next();
  const roll = { word: rand(sim.rng), bytes: Array.from({ length: 24 }, () => rand(sim.rng) & 0xff) };
  const active = castSpell(load(sim), owner, spell as SpellId, targetOf(spell, owner, target), roll);
  store(sim);
  // The order waits for the next tick like every other, and the spell starts 0x40 ticks after that (0x407b49).
  active.start += 1;
  active.end += 1;
  const record: SpellRecord = {
    state: STATE.spell, owner, key: owner | KEY, index: GRID_EMPTY, type: spell, start: active.start, end: active.end,
    spell: active,
  };
  enqueue(sim, record);
  sim.events.push({ kind: 'magic', side: owner, spell, what: 'cast' });
  return undefined;
}

// ---- time ----

/** The magician's rest and research, once a second (0x4182f0). */
export function magicSeconds(sim: Sim): void {
  if ((sim.clock & SECOND_MASK) !== 0) return;
  const world = load(sim);
  for (const [i, p] of sim.magic.players.entries()) {
    const known = p.magician.known;
    magicianSecond(world, i);
    const learnt = p.magician.known & ~known;
    if (learnt !== 0) sim.events.push({ kind: 'magic', side: i, spell: 0x6e + 31 - Math.clz32(learnt), what: 'learnt' });
  }
  store(sim);
}

function apply(sim: Sim, events: readonly SpellEvent[], report: Report): void {
  for (const e of events) {
    switch (e.kind) {
      case 'impact': {
        const record: AreaRecord = {
          state: STATE.area, owner: e.owner, key: e.owner | KEY, index: GRID_EMPTY, type: e.shotType,
          start: sim.clock + 1, end: sim.clock + 2, at: [e.x, e.y, e.z],
        };
        enqueue(sim, record);
        break;
      }
      case 'crater': {
        const castle = sim.castles[e.owner]!;
        Object.assign(castle.cells[e.cell]!, squareAt(castle.start, footprint(TYPE_CRATER), e.b, e.c));
        break;
      }
      case 'extinguish':
        sim.events.push({ kind: 'extinguish' });
        break;
      default:
        report([e]);
    }
  }
}

/** The handlers of a spell record: start 0x40aed0, tick 0x40bb10, end 0x40c480. */
export function runSpellRecord(sim: Sim, record: SpellRecord, phase: 'start' | 'tick' | 'end', report: Report): void {
  const { spell } = record;
  sim.attacker = spell.caster;
  const world = load(sim);
  const events = phase === 'start' ? startSpell(world, spell)
    : phase === 'tick' ? tickSpell(world, spell)
      : endSpell(world, spell, sim.castles[spell.target]!.weaponOrder);
  store(sim);
  apply(sim, events, report);
  if (phase !== 'tick') sim.events.push({ kind: 'magic', side: spell.caster, spell: spell.id, what: phase });
}

// ---- splash damage ----

/** The castle's ground rectangle in world units (0x237f47c..0x237f482). */
function boxOf(castle: SimCastle): { x0: number; x1: number; z0: number; z1: number } {
  const [ax, az] = castleGridToWorld(castle.start, 0, 0);
  const [bx, bz] = castleGridToWorld(castle.start, GRID_ROWS, GRID_COLS);
  return { x0: Math.min(ax, bx), x1: Math.max(ax, bx) - 1, z0: Math.min(az, bz), z1: Math.max(az, bz) - 1 };
}

/**
 * Splash damage of one hit (the second half of 0x403820): every building of one castle within `radius` of its centre
 * loses `damage`, less the further it is.
 */
export function splash(sim: Sim, at: Vec3, radius: number, damage: number, report: Report): void {
  const [x, y, z] = at;
  const victim = sim.castles.findIndex((c) => {
    const box = boxOf(c);
    return x >= box.x0 - SPLASH_MARGIN && x <= box.x1 + SPLASH_MARGIN && z >= box.z0 - SPLASH_MARGIN && z <= box.z1 + SPLASH_MARGIN;
  });
  const castle = sim.castles[victim];
  if (castle === undefined) return;
  for (const index of [...castle.cellOrder]) {
    const cell = castle.cells[index];
    if (cell === undefined || cell.type >= CELL_HEIGHT.length) continue;
    const [cx, cz] = cellCentre(cell);
    const cy = castle.ground - (CELL_HEIGHT[cell.type]! >> 1);
    const distance = Math.floor(Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2));
    if (distance >= radius) continue;
    let lost = damage - Math.trunc((damage * distance) / radius);
    if ((castle.research & RESEARCH_STURDY) !== 0) lost >>= 1;
    report(damageCell(sim, victim, index, lost));
  }
}

export function runAreaRecord(sim: Sim, record: AreaRecord, report: Report): void {
  const shot = SPLASH[record.type]!;
  sim.attacker = record.owner;
  splash(sim, record.at, shot.radius, shot.damage, report);
}

// ---- what spells do to shots ----

/** Distance between two tested points of a ball's path. */
const SHIELD_SAMPLE = 0x40;

/** Where a shield stops a ball of `owner` on its way from `from` to `to`, or undefined (0x402970). */
export function shieldHit(sim: Sim, owner: number, type: number, from: Vec3, to: Vec3): Vec3 | undefined {
  // The balls a rocket sheds count as gun shots (byte 0x535274 + 0x18 = 1).
  const weapon = type === TYPE_ROCKET_BALL ? 0x2e : type;
  const shields = sim.magic.players.flatMap((p, i) => {
    if (i === owner || p.shield === 0) return [];
    const castle = sim.castles[i]!;
    const box = boxOf(castle);
    const centre: Vec3 = [(box.x0 + box.x1) >> 1, castle.ground, (box.z0 + box.z1) >> 1];
    return [{ shield: p.shield, centre }];
  });
  if (shields.length === 0) return undefined;
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[2] - from[2]) / SHIELD_SAMPLE));
  for (let s = 1; s <= steps; s++) {
    const at: Vec3 = [0, 1, 2].map((i) => from[i]! + cdiv((to[i]! - from[i]!) * s, steps)) as [number, number, number];
    for (const { shield, centre } of shields) {
      const stop = shieldStop(shield, weapon, centre, at);
      if (stop !== undefined) return stop;
    }
  }
  return undefined;
}

/** Gold for a hit on a castle under Magischer Sand, paid before the damage is applied (0x4038f6). */
export function sandShare(sim: Sim, shooter: number, victim: number, type: number, damage: number): void {
  const gain = sandGold(sim.magic.players[shooter]!, sim.magic.players[victim]!, buildingCost(type) ?? 0, type, damage);
  sim.castles[shooter]!.wealth.gold += gain;
}
