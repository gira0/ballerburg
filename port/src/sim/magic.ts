// Magic in a match (P8.3rb, P8.3rc; notes/P8.3rb-spells-in-match.md): the research and cast orders, the magician's
// seconds, spell records in the action queue, and what a running spell does to shots. The rules of the spells are in
// spells.ts; this file connects them to the match state.

import type { Lcg } from '../computerOpponent.js';
import { FLAG_HIT } from '../collision.js';
import { GRID_EMPTY, type RemovalEvent } from '../removal.js';
import { cdiv, type Vec3 } from '../shotPhysics.js';
import {
  MAGIC_TOWER, RESEARCH_SECONDS, SPELLS, castRefusal, drawResearch, endSpell, magicianSecond, newMagician,
  newWeather, orderSpell, researchPool, shieldStop, spellInfo, startSpell, tickSpell,
  type ActiveSpell, type CastRefusal, type SpellEvent, type SpellId, type SpellPlayer, type SpellRoll, type SpellWorld, type Weather,
} from '../spells.js';
import { putOutFires } from './fires.js';
import { castleBox } from './impacts.js';
import { STATE, type QueueRecord } from './queue.js';
import { count, enqueue, isComputer, type CastleSetup, type ImpactRecord, type OrderRecord, type Sim, type SimCastle } from './state.js';
import { TYPE_ROCKET_BALL } from './tables.js';
import { endTruce } from './truce.js';

export interface Magic {
  /** One per castle. */
  readonly players: MagicPlayer[];
  /** Spells the level allows each player (0x239995c). */
  readonly allowed: number[];
  /** Seconds before which a player can neither fire (truce.ts) nor cast (byte 0x2399980 times 10). */
  readonly delay: number[];
  readonly weather: Weather;
}

export interface SpellRecord extends QueueRecord { spell: ActiveSpell }

export type MagicRefusal =
  | 'no tower' | 'resting' | 'researching' | 'unlearnt' | 'wrong queen' | 'bad target' | 'gold' | 'too early'
  | 'not offered' | 'nothing to learn' | 'nothing to cancel' | 'unknown type';

/** Queue records of magic are orders (bit 3) that the removal of a cell does not cancel (bit 0x40). */
const KEY = 0x48;
/** Key bit of a building order. */
const KEY_ORDER = 8;
const TYPE_CRATER = 0x10;
/** A magician's second is 16 ticks (0x414bbd). */
const SECOND_MASK = 15;
type Report = (events: readonly RemovalEvent[]) => void;

/** What spells.ts reads and changes in the castle itself: a spell can fell a building that takes gold or people along. */
type CastleField = 'team' | 'inPlay' | 'cash' | 'account' | 'pots' | 'people' | 'incomeRate';
/** The magic of one player, part of the match state. */
export type MagicPlayer = Omit<SpellPlayer, CastleField>;

export function newMagic(sim: Pick<Sim, 'castles'>, setups: readonly CastleSetup[]): Magic {
  const players = setups.map((s, i): MagicPlayer => ({
    queen: s.queen ?? s.rules?.bigWeapon ?? 0,
    cpu: s.level > 0,
    magicSpent: 0,
    losses: 0,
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

/** The castle's own values under the names of spells.ts. */
const castleSide = (castle: SimCastle): Pick<SpellPlayer, CastleField> => ({
  get team() { return castle.team; },
  get inPlay() { return !castle.lost; },
  get cash() { return castle.wealth.gold; },
  set cash(gold) { castle.wealth.gold = gold; },
  get account() { return castle.wealth.account; },
  set account(gold) { castle.wealth.account = gold; },
  get pots() { return castle.wealth.pots; },
  get people() { return castle.wealth.people; },
  set people(count) { castle.wealth.people = count; },
  get incomeRate() { return castle.income; },
  set incomeRate(rate) { castle.income = rate; },
});

/** A player whose fields are read from and written to his magic and his castle, never copied. */
function spellPlayer(player: MagicPlayer, castle: SimCastle): SpellPlayer {
  const side = castleSide(castle);
  const home = (key: PropertyKey): object => (key in side ? side : player);
  return new Proxy(player as SpellPlayer, {
    get: (_, key) => Reflect.get(home(key), key) as unknown,
    set: (_, key, value) => Reflect.set(home(key), key, value),
  });
}

export const spellPlayers = (sim: Sim): SpellPlayer[] =>
  sim.magic.players.map((p, i) => spellPlayer(p, sim.castles[i]!));

const spellWorld = (sim: Sim): SpellWorld => ({ world: sim, players: spellPlayers(sim), weather: sim.magic.weather });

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

/** Stops the magician's research (0x481ed4). It cost nothing, so nothing comes back. */
export function cancelLearning(sim: Sim, owner: number): MagicRefusal | undefined {
  const { magician } = sim.magic.players[owner]!;
  if (magician.research === 0) return 'nothing to cancel';
  magician.research = 0;
  magician.spell = 0;
  return undefined;
}

const REFUSALS: Readonly<Record<CastRefusal, MagicRefusal>> = {
  'no tower': 'no tower', resting: 'resting', researching: 'researching', unknown: 'unlearnt',
  'wrong queen': 'wrong queen', 'bad target': 'bad target', 'no gold': 'gold',
};

const targetOf = (spell: number, owner: number, target: number): number =>
  (spellInfo(spell).target === 'directed' ? target : owner);

/** What keeps a player from casting a spell now, or undefined. Changes nothing, so a page may ask at any time. */
export function spellRefusal(sim: Sim, owner: number, spell: number, target: number): MagicRefusal | undefined {
  if (!isSpell(spell)) return 'unknown type';
  if (tooEarly(sim, owner)) return 'too early';
  const why = castRefusal(spellWorld(sim), owner, spell, targetOf(spell, owner, target));
  return why === undefined ? undefined : REFUSALS[why];
}

/** Cast order: paid and resting at once, and a spell record in the queue. `target` matters for directed spells only. */
export function cast(sim: Sim, owner: number, spell: number, target: number): MagicRefusal | undefined {
  const why = spellRefusal(sim, owner, spell, target);
  if (why !== undefined) return why;
  const rand = (rng: Lcg): number => rng.next();
  const roll = { word: rand(sim.rng), bytes: Array.from({ length: 24 }, () => rand(sim.rng) & 0xff) };
  queueSpell(sim, owner, spell as SpellId, targetOf(spell, owner, target), roll);
  return undefined;
}

/** The order without any check: the magician rests, and the spell record joins the queue. */
export function queueSpell(sim: Sim, owner: number, spell: SpellId, target: number, roll: SpellRoll): void {
  const active = orderSpell(spellWorld(sim), owner, spell, target, roll);
  // The order waits for the next tick like every other, and the spell starts 0x40 ticks after that (0x407b49).
  active.start += 1;
  active.end += 1;
  const record: SpellRecord = {
    state: STATE.spell, owner, key: owner | KEY, index: GRID_EMPTY, type: spell, start: active.start, end: active.end,
    spell: active,
  };
  enqueue(sim, record);
  sim.events.push({ kind: 'magic', side: owner, spell, what: 'cast' });
}

// ---- time ----

/** The magician's rest and research, once a second (0x4182f0). */
export function magicSeconds(sim: Sim): void {
  if ((sim.clock & SECOND_MASK) !== 0) return;
  const world = spellWorld(sim);
  for (const [i, p] of sim.magic.players.entries()) {
    const known = p.magician.known;
    magicianSecond(world, i);
    const learnt = p.magician.known & ~known;
    if (learnt !== 0) sim.events.push({ kind: 'magic', side: i, spell: 0x6e + 31 - Math.clz32(learnt), what: 'learnt' });
  }
}

function apply(sim: Sim, events: readonly SpellEvent[], report: Report): void {
  for (const e of events) {
    switch (e.kind) {
      case 'impact': {
        const start = sim.clock + 1;
        const record: ImpactRecord = {
          state: STATE.impact, owner: e.owner, key: e.owner | KEY, index: GRID_EMPTY, type: e.shotType,
          start, end: start, at: [e.x, e.y, e.z], flag: FLAG_HIT,
        };
        enqueue(sim, record);
        break;
      }
      case 'crater': {
        // A building order without build time (0x406730): the crater is there on the next tick.
        const start = sim.clock + 1;
        const record: OrderRecord = {
          state: STATE.build, owner: e.owner, key: e.owner | KEY_ORDER, index: GRID_EMPTY, type: TYPE_CRATER,
          start, end: start, b: e.b, c: e.c, turn: e.turn, count: 0,
        };
        enqueue(sim, record);
        break;
      }
      case 'extinguish':
        putOutFires(sim);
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
  if (phase === 'start') endTruce(sim);
  const world = spellWorld(sim);
  const events = phase === 'start' ? startSpell(world, spell)
    : phase === 'tick' ? tickSpell(world, spell)
      : endSpell(world, spell, sim.castles[spell.target]!.weaponOrder);
  apply(sim, events, report);
  if (phase !== 'tick') {
    sim.events.push({ kind: 'magic', side: spell.caster, spell: spell.id, what: phase, target: spell.target });
  }
}

// ---- what spells do to shots ----

/** Distance between two tested points of a ball's path. */
const SHIELD_SAMPLE = 0x40;

/** Middle of a castle's shields, whose radius is SHIELD_RADIUS. */
export function shieldCentre(castle: SimCastle): Vec3 {
  const box = castleBox(castle.start);
  return [(box.xmin + box.xmax) >> 1, castle.ground, (box.ymin + box.ymax) >> 1];
}

/** Where a shield stops a ball of `owner` on its way from `from` to `to`, or undefined (0x402970). */
export function shieldHit(sim: Sim, owner: number, type: number, from: Vec3, to: Vec3): Vec3 | undefined {
  // The balls a rocket sheds count as gun shots (byte 0x535274 + 0x18 = 1).
  const weapon = type === TYPE_ROCKET_BALL ? 0x2e : type;
  const shields = sim.magic.players.flatMap((p, i) => {
    if (i === owner || p.shield === 0) return [];
    return [{ shield: p.shield, centre: shieldCentre(sim.castles[i]!) }];
  });
  if (shields.length === 0) return undefined;
  const steps = Math.max(1, Math.ceil(Math.sqrt((to[0] - from[0]) ** 2 + (to[2] - from[2]) ** 2) / SHIELD_SAMPLE));
  for (let s = 1; s <= steps; s++) {
    const at: Vec3 = [0, 1, 2].map((i) => from[i]! + cdiv((to[i]! - from[i]!) * s, steps)) as [number, number, number];
    for (const { shield, centre } of shields) {
      const stop = shieldStop(shield, weapon, centre, at);
      if (stop !== undefined) return stop;
    }
  }
  return undefined;
}
