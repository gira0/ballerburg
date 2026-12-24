// What the browser match asks the cannonball carriers to say (P8.4c, P8.4d): after hits and losses, from the match's
// own events, and once a second the hints, comparisons and idle chatter of FUN_0042a6a0
// (notes/P5.6d-speech-triggers-loops.md section 1). No DOM and no audio; the gate (speech.ts) decides what is heard.

import { fullDurability } from './damage.js';
import { buildingCost } from './economy.js';
import { COUNTER_GROUP } from './removal.js';
import { count, type Sim, type SimCastle, type SimEvent } from './sim/state.js';
import { CHATTER, COMPARISONS, HINTS, hitSpeech, lossLine, type SpeechEvent } from './speech.js';

/** The conditions are looked at when `tick & 0xf` is 0 and the tick is above 0x20 (0x414caf). */
const PERIOD = 16;
const FIRST_TICK = 0x20;
/** F201: the player has a weapon and has not shot for more than 60 s. F202: the match is over 30 minutes old. */
const IDLE_TICKS = 0x3c0;
const LONG_MATCH_TICKS = 0x7080;

/** Weapon research bits of 0x237f42c that have their own hint. */
const UPGRADES = 0x8 | 0x100 | 0x200 | 0x400 | 0x1000;
const MASON = 0x14;
const TREASURY = 0x18;
const BALLISTAS = [0x2b, 0x2c];
const QUEEN_WEAPONS = [0x26, 0x2d, 0x31, 0x32];
const ZEPPELIN = 0x34;

const weapons = (castle: SimCastle, types: readonly number[]): number =>
  castle.weapons.filter((w) => w !== undefined && types.includes(w.type)).length;

export class MatchSpeech {
  private lastShot = 0;
  /** Gold value of the damage each side has done with direct hits (0x23809f0). */
  private readonly damage: number[] = [];
  private lost: { owner: number; type: number }[] = [];
  private hits: SpeechEvent[] = [];

  /** `me` is the side whose carriers talk. `roll` returns 0..99. */
  constructor(private readonly me: number, private readonly roll: () => number) {}

  /** Takes one event of the match. Call tick() after the events of each tick. */
  event(e: SimEvent, sim: Sim): void {
    if (e.kind === 'launch') {
      if (e.side === this.me) this.lastShot = sim.clock;
    } else if (e.kind === 'landed' && e.hit !== undefined) {
      const { type, damage, removed, target } = e.hit;
      const value = Math.trunc((Math.trunc((damage * 100) / fullDurability(type)) * (buildingCost(type) ?? 0)) / 100);
      this.damage[e.side] = (this.damage[e.side] ?? 0) + value;
      const line = e.side === this.me && target !== this.me ? hitSpeech(type, damage, removed) : undefined;
      if (line) this.hits.push(line);
    } else if (e.kind === 'removal' && (e.what.kind === 'cell' || e.what.kind === 'weapon')) {
      this.lost.push({ owner: e.what.owner, type: e.what.type });
    }
  }

  /** The requests of the tick that just ran, in the game's order. */
  tick(sim: Sim): SpeechEvent[] {
    const lines = [...this.hits, ...this.losses(sim)];
    this.hits = [];
    this.lost = [];
    if (!sim.over && sim.clock > FIRST_TICK && sim.clock % PERIOD === 0) lines.push(...this.everySecond(sim));
    return lines;
  }

  private losses(sim: Sim): SpeechEvent[] {
    // The game asks at each removal; the counter then still holds what is removed later in the same tick.
    const later = new Map<string, number>();
    const lines: SpeechEvent[] = [];
    for (const { owner, type } of [...this.lost].reverse()) {
      const own = owner === this.me;
      let left = 0;
      if (type < 0x22) {
        const group = `${owner}/${COUNTER_GROUP[type]}`;
        left = count(sim.castles[owner]!, type) + (later.get(group) ?? 0);
        later.set(group, (later.get(group) ?? 0) + 1);
      }
      const line = lossLine(own, type, left);
      if (line) lines.unshift(line);
    }
    return lines;
  }

  private everySecond(sim: Sim): SpeechEvent[] {
    const me = sim.castles[this.me]!;
    const lines: SpeechEvent[] = [];
    const hint = this.hint(sim, me);
    if (hint) lines.push(hint);

    for (const [side, enemy] of sim.castles.entries()) {
      if (side === this.me || enemy.level === 0) continue;
      const compare = (pair: { behind: SpeechEvent; ahead: SpeechEvent }, mine: number, its: number, least = 0): void => {
        if (mine * 2 < its && mine >= least) lines.push(pair.behind);
        else if (its * 2 < mine && its >= least) lines.push(pair.ahead);
      };
      compare(COMPARISONS.people, me.wealth.people, enemy.wealth.people);
      compare(COMPARISONS.weapons, me.liveWeapons, enemy.liveWeapons, 1);
      // C103 and C107 compare the gold spent on research: the port's match has no research yet.
      compare(COMPARISONS.damage, this.damage[this.me] ?? 0, this.damage[side] ?? 0, 1000);
    }

    if (sim.clock - this.lastShot > IDLE_TICKS && me.liveWeapons > 0) lines.push(CHATTER.noShot);
    else if (sim.clock > LONG_MATCH_TICKS) lines.push(CHATTER.longMatch);
    else lines.push(this.roll() < 50 ? CHATTER.calm : CHATTER.bored);
    return lines;
  }

  /** H201..H209 are one if/else chain. The port allows every building and has no build time limit. */
  private hint(sim: Sim, me: SimCastle): SpeechEvent | undefined {
    const { gold, people } = me.wealth;
    const builds = !sim.inputs.rules.action;
    const enemies = sim.castles.filter((_, side) => side !== this.me);
    if (people < 30) return HINTS.fewPeople;
    if (builds && count(me, TREASURY, true) === 0 && gold > 1900) return HINTS.noTreasury;
    if (gold >= 100000) return HINTS.fullPurse;
    if (enemies.some((c) => weapons(c, [ZEPPELIN]) > 0) && weapons(me, BALLISTAS) === 0) return HINTS.zeppelin;
    if (builds && count(me, MASON, true) === 0) return HINTS.noMason;
    if ((me.research & UPGRADES) === 0) {
      return enemies.some((c) => (c.research & UPGRADES) !== 0) ? HINTS.noUpgrade : undefined;
    }
    return enemies.some((c) => weapons(c, QUEEN_WEAPONS) > 0) ? HINTS.queenWeapon : undefined;
  }
}
