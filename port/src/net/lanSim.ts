// The real match behind the lockstep client (P8.6aa; docs/spec/network.md): 2 to 4 players, one castle each, and
// computer castles on the free places (P8.6ae), on the same level data. Everything that decides a tick comes from
// LanData, the room's settings and the relay's seed, so peers that agree on lanDigest(data) and the settings and
// get the same turn packets stay equal. No Node or DOM APIs here.

import { matchGravity } from '../aim.js';
import { palaceCell, type CastlePlan, type LayoutDoc } from '../castleLayout.js';
import type { CollisionTables } from '../collision.js';
import { Lcg } from '../computerOpponent.js';
import { MATCH_START, PLAY_CHAPTER, PLAY_LEVEL, airText, announce, describeEvent, hitText, type Game } from '../play.js';
import { newMatch, tickMatch } from '../match.js';
import type { ShotTables } from '../shotPhysics.js';
import { freePlayRules } from '../sim/cpuState.js';
import { giveOrder } from '../sim/orders.js';
import { hashSim } from '../sim/hash.js';
import { BUILDING_TYPES } from '../sim/faces.js';
import type { SimEvent } from '../sim/state.js';
import { castleSides, parseChoice } from './choice.js';
import type { LockstepSim } from './client.js';
import { DEFAULT_SETUP, type LanSetup } from './setup.js';
import { loadMatch, saveMatch } from './snapshot.js';

/** What every player of a match must have alike. It comes from each player's own copy of the game. */
export interface LanData {
  /** Level id, such as "Level07". */
  readonly level: string;
  readonly terrain: CollisionTables;
  readonly shots: ShotTables;
  /** One castle per seat, seat 0 first, then one per computer castle. */
  readonly castles: readonly CastlePlan[];
}

/**
 * The castles of a `seats` player match on a level: the record's human slot first, then the others in player
 * order. Undefined when the level is absent or has fewer castles.
 */
export function lanCastles(doc: LayoutDoc, level: number, seats: number): CastlePlan[] | undefined {
  const lv = doc.levels.find((l) => l.level === level);
  if (!lv || lv.castles.length < seats) return undefined;
  const order = [...lv.castles].sort((a, b) =>
    Number(a.player !== lv.human) - Number(b.player !== lv.human) || a.player - b.player);
  return order.slice(0, seats).map((start) => ({ start, pieces: doc.plateaus[start.plateau]! }));
}

/** Types whose shot values are compared: every index the match can ask for. */
const SHOT_TYPES = 0x40;

/**
 * Fingerprint of the data a match runs on: level, terrain, the shot values and building faces read from the EXE, and the castles.
 * The relay refuses a player whose fingerprint differs from the room's. It catches accidents, not cheating.
 */
export function lanDigest(data: LanData): string {
  let a = 0x811c9dc5, b = 0x01000193;
  const mix = (v: number): void => {
    a = Math.imul(a ^ (v | 0), 0x01000193) >>> 0;
    b = Math.imul(b ^ (v | 0) ^ (b >>> 13), 0x5bd1e995) >>> 0;
  };
  const list = (values: ArrayLike<number>): void => {
    mix(values.length);
    for (let i = 0; i < values.length; i++) mix(values[i]!);
  };
  list(Array.from(data.level, (c) => c.charCodeAt(0)));
  list(data.terrain.heights);
  list(data.terrain.flags);
  const { shots } = data;
  for (let t = 0; t < SHOT_TYPES; t++) {
    const drag = shots.drag(t);
    list([shots.speed(t), drag.num, drag.den, shots.muzzle(t), shots.elevation(t)]);
  }
  for (let type = 0; shots.faces && type < BUILDING_TYPES; type++) {
    for (let turn = 0; turn < 4; turn++) {
      for (const durability of [0, 0xff]) {
        const faces = shots.faces(type, turn, durability);
        mix(faces.length);
        for (const { plane, edges } of faces) [plane, ...edges].forEach(list);
      }
    }
  }
  mix(data.castles.length);
  for (const { start, pieces } of data.castles) {
    list([start.col, start.row, start.type]);
    for (const [type, x, y, turn = 0] of pieces) list([type, x, y, turn]);
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0');
}

/** A match of `seats` people and the settings' computer castles. Seat i owns castle i. */
export class LanSim implements LockstepSim {
  /** The match in the page's terms (play.ts), so the page can draw it and preview shots. */
  readonly game: Game;
  /** What happened since the reader last emptied it; bounded, and not part of the state. */
  readonly events: SimEvent[] = [];
  /** Hears of every order before it is carried out. */
  onOrder?: (seat: number) => void;

  /**
   * `state` is what save() gave on another machine with the same data, seed, seats, settings and choices; `choices` is
   * what each seat chose in the lobby (choice.ts).
   */
  /** The names the players gave in the lobby; no part of the match or its state. */
  private readonly names: readonly (string | undefined)[];

  constructor(
    readonly data: LanData, seed: number, readonly seats: number, state?: string, readonly setup: LanSetup = DEFAULT_SETUP,
    choices: readonly (string | undefined)[] = [],
  ) {
    this.names = choices.slice(0, seats).map((text) => parseChoice(text)?.name);
    const total = seats + setup.computers;
    if (data.castles.length < total) throw new RangeError(`${data.level} has no ${total} castles`);
    const { terrain, shots } = data;
    const random = new Lcg(seed);
    const gravity = matchGravity(random.next());
    const castles = data.castles.slice(0, total);
    const sides = castleSides(choices, seats, setup.computers);
    const foes = (side: number): number =>
      sides.reduce((mask, { team }, other) => (team === sides[side]!.team ? mask : mask | (1 << other)), 0);
    this.game = {
      terrain,
      shots,
      gravity,
      anchors: { human: palaceCell(castles[0]!), cpu: palaceCell(castles[1] ?? castles[0]!) },
      match: newMatch({
        chapter: PLAY_CHAPTER, level: PLAY_LEVEL, terrain, shots, gravity, seed, mode: setup.mode,
        castles: castles.map((c, side) => {
          const { realm, team } = sides[side]!;
          const person = side < seats;
          // A computer castle starts with the research of a Schnellspiel, and has a character drawn from the seed.
          const { rules, research } = freePlayRules(realm, !person);
          return {
            ...c, ...MATCH_START, gold: setup.gold, limitMinutes: setup.minutes, queen: realm, team, research,
            rules: { ...rules, attack: foes(side), enemies: foes(side) },
            ...(person ? { level: 0, kind: 0 } : { level: setup.cpuLevel, kind: random.next() % 3 }),
          };
        }),
      }),
      me: 0,
      handover: false,
      waiting: new Set(),
      fired: [0, 0],
      lines: [],
    };
    if (state !== undefined) loadMatch(this.game.match, state);
  }

  get sim() {
    return this.game.match.sim;
  }

  /** The relay stamps the seat; the core ignores orders its rules do not allow. */
  applyOrder(seat: number, order: unknown): void {
    this.onOrder?.(seat);
    giveOrder(this.sim, seat, order);
  }

  /** A player who left has lost. What they already started still happens. */
  dropSeat(seat: number): void {
    const castle = this.sim.castles[seat];
    if (!castle || castle.lost || this.sim.over) return;
    castle.lost = true;
    this.events.push({ kind: 'lost', side: seat });
  }

  tick(): void {
    tickMatch(this.game.match);
    for (const e of this.sim.events.splice(0)) {
      announce(this.game, e);
      this.events.push(e);
    }
    this.game.onTick?.();
    if (this.events.length > 500) this.events.splice(0, this.events.length - 500);
  }

  save(): string {
    return saveMatch(this.game.match);
  }

  hash(): number {
    return hashSim(this.sim);
  }

  /** What the others call the castle of `side`. */
  name(side: number): string {
    return this.names[side] ?? `${side < this.seats ? 'Player' : 'Computer'} ${side + 1}`;
  }

  /** Log text of an event, seen from `seat`. */
  describe(e: SimEvent, seat: number): string | undefined {
    const who = (side: number): string => (side === seat ? 'You' : this.name(side));
    if (e.kind === 'landed') {
      if (e.air) return `${who(e.side)}: ${airText(e.air, seat, who)}.`;
      return `${who(e.side)}: ${hitText(e.hit ? [e.hit, ...e.blast] : e.blast, e.side, seat, who) ?? 'shot missed'}.`;
    }
    if (e.kind === 'explosion') {
      const text = hitText(e.blast, undefined, seat, who);
      return text && `An explosion ${text}.`;
    }
    if (e.kind === 'lost') return `${who(e.side)} ${e.side === seat ? 'are' : 'is'} out.`;
    return describeEvent(e, who, seat);
  }
}
