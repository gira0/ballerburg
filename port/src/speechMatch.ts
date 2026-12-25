// What the browser match asks the cannonball carriers to say (P8.4c, P8.4d, P8.4db): after hits and losses, from
// the match's own events, and once a second the hints, comparisons and idle chatter of FUN_0042a6a0
// (notes/P5.6d-speech-triggers-loops.md section 1). The lines of missions, Genie and Magier are in speechCampaign.ts,
// those on what the player and the others order, finish, cast and shoot in speechOrders.ts. No DOM and no audio; the
// gate (speech.ts) decides what is heard.

import { fullDurability } from './damage.js';
import { buildingCost } from './economy.js';
import { COUNTER_GROUP } from './removal.js';
import { ResearchSpending } from './researchSpending.js';
import { count, type LandedHit, type Sim, type SimCastle, type SimEvent } from './sim/state.js';
import { CHATTER, COMPARISONS, HINTS, disarmedLine, hitSpeech, lossLine, type SpeechEvent } from './speech.js';
import {
  briefingLine, builtLines, landedLine, magicLines, magicianRested, nightShotLine, researchedLines, startedLine,
  type WeaponSight,
} from './speechOrders.js';
import {
  adviserLines, campaignHints, campaignHit, hasUpgrade, researchOpen, weaponCount, type AdviserClock,
} from './speechCampaign.js';

/** The conditions are looked at when `tick & 0xf` is 0 and the tick is above 0x20 (0x414caf). */
const PERIOD = 16;
const FIRST_TICK = 0x20;
/** F201: the player has a weapon and has not shot for more than 60 s. F202: the match is over 30 minutes old. */
const IDLE_TICKS = 0x3c0;
const LONG_MATCH_TICKS = 0x7080;

const MASON = 0x14;
const TREASURY = 0x18;
const GENIE = 0x1a;
const MAGIC_TOWER = 0x1b;
const BALLISTAS = [0x2b, 0x2c];
const QUEEN_WEAPONS = [0x26, 0x2d, 0x31, 0x32];
const ZEPPELIN = 0x34;

const weapons = (castle: SimCastle, types: readonly number[]): number =>
  types.reduce((sum, type) => sum + weaponCount(castle, type), 0);

/** A lost building or weapon. `left` is the weapon counter before the loss, for weapons only. */
interface Loss { owner: number; type: number; by: number; demolished: boolean; left?: number }

export class MatchSpeech {
  private lastShot = 0;
  private readonly adviser: AdviserClock = { genie: 0, magic: 0 };
  /** The player's running research, 0 for none. */
  private researching = 0;
  private readonly spending = new ResearchSpending();
  /** Gold value of the damage each side has done (0x23809f0). */
  private readonly damage: number[] = [];
  private lost: Loss[] = [];
  /** Lines of the events, in the order of the events. */
  private hits: SpeechEvent[] = [];
  private resting = false;

  /** `me` is the side whose carriers talk. `roll` returns 0..99. `sight` tells what the page looks at. */
  constructor(
    private readonly me: number, private readonly roll: () => number, private readonly sight: WeaponSight = () => true,
  ) {}

  /** The lines said as the match begins: those of the mission. */
  start(sim: Sim): SpeechEvent[] {
    const line = briefingLine(sim);
    return line ? [line] : [];
  }

  /** The player pressed fire at night, where nobody can shoot. */
  nightShot(sim: Sim): SpeechEvent[] {
    const line = nightShotLine(sim);
    return line ? [line] : [];
  }

  /** Takes one event of the match. Call tick() after the events of each tick. */
  event(e: SimEvent, sim: Sim): void {
    if (e.kind === 'launch') {
      if (e.side === this.me) this.lastShot = sim.clock;
    } else if (e.kind === 'landed') {
      if (e.hit) this.damaged(sim, e.side, e.hit, true);
      for (const hit of e.blast) this.damaged(sim, e.side, hit, false);
      const line = e.side === this.me ? landedLine(sim, e, this.sight) : undefined;
      if (line) this.hits.push(line);
    } else if (e.kind === 'explosion') {
      if (e.by !== undefined) for (const hit of e.blast) this.damaged(sim, e.by, hit, false);
    } else if (e.kind === 'removal' && (e.what.kind === 'cell' || e.what.kind === 'weapon')) {
      const { what } = e;
      const { owner, type, demolished = false } = what;
      // A weapon that goes with the damage of a fire counts as the player's work (0x405ac9, 0x405ba2).
      const by = what.kind === 'weapon' && e.fire ? this.me : e.by;
      this.lost.push({ owner, type, by, demolished, ...(what.kind === 'weapon' && { left: what.left }) });
    } else if (e.kind === 'started') {
      const line = startedLine(sim, this.me, e.side, e.type);
      if (line) this.hits.push(line);
    } else if (e.kind === 'built') {
      this.hits.push(...builtLines(sim, this.me, e.side, e.type));
      // Whoever built it (0x408818, 0x40882c).
      if (e.type === GENIE) this.adviser.genie = sim.clock;
      else if (e.type === MAGIC_TOWER) this.adviser.magic = sim.clock;
    } else if (e.kind === 'magic') {
      this.hits.push(...magicLines(sim, this.me, e));
      if (e.what === 'start' && e.side === this.me) this.adviser.magic = sim.clock;
    } else if (e.kind === 'researched') {
      this.spending.finished(e.side, e.id);
      this.hits.push(...researchedLines(sim, this.me, e.side, e.id));
    }
  }

  /** Damage to a building, by a shot or an explosion (FUN_00403820). */
  private damaged(sim: Sim, by: number, hit: LandedHit, direct: boolean): void {
    const { type, damage, removed, target } = hit;
    const value = Math.trunc((Math.trunc((damage * 100) / fullDurability(type)) * (buildingCost(type) ?? 0)) / 100);
    this.damage[by] = (this.damage[by] ?? 0) + value;
    const mission = campaignHit(sim, this.me, by, hit, direct);
    if (mission) this.hits.push(mission);
    const line = direct && by === this.me && target !== this.me ? hitSpeech(type, damage, removed) : undefined;
    if (line) this.hits.push(line);
  }

  /** The requests of the tick that just ran, in the game's order. */
  tick(sim: Sim): SpeechEvent[] {
    const { researching } = sim.castles[this.me]!;
    if (researching !== this.researching && researching !== 0) this.adviser.genie = sim.clock; // 0x409ac2
    this.researching = researching;
    this.spending.tick(sim);
    const rested = magicianRested(sim, this.me, this.resting);
    this.resting = rested.resting;
    if (rested.line) this.hits.push(rested.line);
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
    for (const { owner, type, by, demolished, left: weaponsLeft } of [...this.lost].reverse()) {
      let left = 0;
      if (weaponsLeft === undefined) {
        const group = `${owner}/${COUNTER_GROUP[type]}`;
        left = count(sim.castles[owner]!, type) + (later.get(group) ?? 0);
        later.set(group, (later.get(group) ?? 0) + 1);
      }
      // Nothing is said about what its owner tears down, or about an enemy's loss that is not the player's work.
      const own = owner === this.me;
      if (demolished || (!own && by !== this.me)) continue;
      const line = lossLine(own, type, left);
      if (line) lines.unshift(line);
      const disarmed = weaponsLeft === undefined ? undefined : disarmedLine(own, weaponsLeft);
      if (disarmed) lines.unshift(disarmed);
    }
    return lines;
  }

  private everySecond(sim: Sim): SpeechEvent[] {
    const me = sim.castles[this.me]!;
    const lines = adviserLines(sim, this.me, this.adviser);
    const hint = this.hint(sim, me);
    if (hint) lines.push(hint);
    lines.push(...campaignHints(sim, this.me, this.adviser));

    for (const [side, enemy] of sim.castles.entries()) {
      if (enemy.team === me.team || enemy.level === 0) continue;
      const compare = (pair: { behind: SpeechEvent; ahead: SpeechEvent }, mine: number, its: number, least = 0): void => {
        if (mine * 2 < its && mine >= least) lines.push(pair.behind);
        else if (its * 2 < mine && its >= least) lines.push(pair.ahead);
      };
      compare(COMPARISONS.people, me.wealth.people, enemy.wealth.people);
      compare(COMPARISONS.weapons, me.liveWeapons, enemy.liveWeapons, 1);
      compare(COMPARISONS.research, this.spending.of(this.me), this.spending.of(side));
      compare(COMPARISONS.damage, this.damage[this.me] ?? 0, this.damage[side] ?? 0, 1000);
    }

    if (sim.clock - this.lastShot > IDLE_TICKS && me.liveWeapons > 0) lines.push(CHATTER.noShot);
    else if (sim.clock > LONG_MATCH_TICKS) lines.push(CHATTER.longMatch);
    else lines.push(this.roll() < 50 ? CHATTER.calm : CHATTER.bored);
    return lines;
  }

  /** H201..H209 are one if/else chain. */
  private hint(sim: Sim, me: SimCastle): SpeechEvent | undefined {
    const { gold, people } = me.wealth;
    const { buildings, buildMinutes } = me.rules;
    const inTime = !sim.inputs.rules.action && sim.clock >> 4 < buildMinutes * 60;
    const lacks = (type: number): boolean => inTime && ((buildings >>> type) & 1) === 1 && count(me, type, true) === 0;
    const enemies = sim.castles.filter((c) => c.team !== me.team);
    if (people < 30) return HINTS.fewPeople;
    if (lacks(TREASURY) && gold > 1900) return HINTS.noTreasury;
    if (gold >= 100000) return HINTS.fullPurse;
    if (enemies.some((c) => weapons(c, [ZEPPELIN]) > 0) && weapons(me, BALLISTAS) === 0) return HINTS.zeppelin;
    if (lacks(MASON)) return HINTS.noMason;
    if (!hasUpgrade(me)) {
      return enemies.some(hasUpgrade) && researchOpen(me) ? HINTS.noUpgrade : undefined;
    }
    return enemies.some((c) => weapons(c, QUEEN_WEAPONS) > 0) ? HINTS.queenWeapon : undefined;
  }
}
