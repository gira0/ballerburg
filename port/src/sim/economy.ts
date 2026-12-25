// People, tax, the start values of a level and gifts of gold (P8.5fa, P8.3pb; notes/P8.5fa-play-missions-and-modes.md).
// 0x414010 counts the people on tick 1 of 32, 0x4180a0 sets their growth, 0x4a0510 the
// start values, 0x414a58 the arrival of a gold transporter. Everything here is integer arithmetic on the hashed state.

import type { LevelRecord } from '../campaign/levelRecord.js';
import { castleGridToWorld } from '../castles.js';
import { direction } from '../direction.js';
import { PEOPLE_PER_FARM } from '../removalLosses.js';
import { SINE } from '../shotPhysics.js';
import { SPELL } from '../spells.js';
import { enterGift } from './airTargets.js';
import type { CastleRules } from './cpuState.js';
import { TYPE_FARM, TYPE_PALACE, TYPE_SUPERWEAPON, TYPE_TREASURY, count, type Sim, type SimCastle } from './state.js';
import { FIRST_WEAPON, isWeapon } from './tables.js';

export const TYPE_WINDMILL = 0x19;
/** Tax every castle starts with (0x4a0b4c), the step of the buttons (0x486cf0, 0x486d30) and its limit. */
export const START_TAX = 30;
export const TAX_STEP = 5;
export const MAX_TAX = 80;
/** At this tax the people neither come nor go (0x4180b7). */
const STEADY_TAX = 40;
/** Growth is set again every 256 ticks (0x414ccf). */
const GROWTH_MASK = 0xff;
/** One gift of gold (0x407400), and the unit of the level record's debts (0x414a94). */
export const GIFT_GOLD = 1000;
const DEBT_UNIT = 100;
/** Unit of the record's time before the first shot or spell (0x42437a, 0x415941). */
const ATTACK_START_SECONDS = 10;
/** Regen: every level allows it, whatever its record says (0x4a0982). */
const RAIN_BIT = 1 << (SPELL.RAIN - 0x6e);
/** A transporter walks this far per tick, and has arrived this close to its goal (0x41496a, 0x4148ef). */
const WALK = 40;
const ARRIVED = 100;

/** The level record that is in force, or undefined in a match without one. */
export const levelNow = (sim: Sim): LevelRecord | undefined => sim.inputs.rules.goals?.records[sim.stage];

// ---- people and tax ----

/** Growth word 0x237f4aa: people per 64 rounds of 32 ticks, times 8. */
export function growthOf(castle: SimCastle): number {
  let rate = STEADY_TAX - castle.tax;
  if (rate > 0 && count(castle, TYPE_WINDMILL) > 0) rate *= 4;
  else if (rate < 0) rate *= 2;
  return rate * 8;
}

/** People who come (or go, negative) in round `n` (0x414d69..0x414dc6): the growth spread evenly over 64 rounds. */
export function peopleStep(growth: number, n: number): number {
  const step = growth >> 3;
  return ((growth - n * step) >> 6) - ((growth - (n + 1) * step) >> 6);
}

/** Runs once per tick for every castle, lost ones too. */
export function tickPeople(sim: Sim, castle: SimCastle): void {
  if ((sim.clock & GROWTH_MASK) === 0) castle.growth = growthOf(castle);
  if ((sim.clock & 31) !== 1) return;
  const { wealth } = castle;
  wealth.peopleRoom = count(castle, TYPE_FARM) * PEOPLE_PER_FARM;
  const next = wealth.people + peopleStep(castle.growth, (sim.clock >> 5) & 0xff);
  wealth.people = Math.max(0, Math.min(next, wealth.peopleRoom));
}

/** A finished Bauernhaus (0x4087d4): room for ten people, and as many new ones as the level record says. */
export function farmFinished(sim: Sim, castle: SimCastle): void {
  castle.wealth.peopleRoom = count(castle, TYPE_FARM) * PEOPLE_PER_FARM;
  castle.wealth.people += levelNow(sim)?.farmPeople ?? DEFAULT_FARM_PEOPLE;
}
/** What every record of the campaigns and of the free play holds. */
export const DEFAULT_FARM_PEOPLE = 5;

export const isTax = (tax: number): boolean => tax >= 0 && tax <= MAX_TAX && tax % TAX_STEP === 0;

/** Steps and ends of the menu buttons: threshold by 5 (0x45ef57, 0x45ef97), gold by 100 (0x45efd7, 0x45f017). */
const THRESHOLD_STEP = 5, MAX_THRESHOLD = 100, MAX_KEEP = 99;

/** Whether the menu can set these two values. */
export const isAutoRepair = (threshold: number, keep: number): boolean =>
  threshold >= 0 && threshold <= MAX_THRESHOLD && threshold % THRESHOLD_STEP === 0 && keep >= 0 && keep <= MAX_KEEP;

// ---- what a level allows ----

/** Bit of the Superwaffe in the weapon mask (0x483460 case 0xb, row 15). */
const SUPERWEAPON_BIT = 19;

/** True when the level lets this side buy the type (menu masks 0x23999b4 and 0x239994c). */
export function allowed(sim: Sim, { rules }: SimCastle, type: number): boolean {
  if (levelNow(sim) === undefined) return true;
  const [mask, bit] = type === TYPE_SUPERWEAPON ? [rules.weapons, SUPERWEAPON_BIT] : isWeapon(type) ? [rules.weapons, type - FIRST_WEAPON] : [rules.buildings, type];
  return ((mask >>> bit) & 1) === 1;
}

/** The chapters whose computer castles know the human's goal (cpuTargets.ts). */
const LAST_MISSION_CHAPTER = 4;

/** Rules of the castle from side `castle.side` of a record. Its masks name sides, the match's name castles. */
function rulesOf(sim: Sim, rec: LevelRecord, { side }: SimCastle): CastleRules {
  const castles = (sides: number): number =>
    sim.castles.reduce((mask, other, i) => mask | (((sides >> other.side) & 1) << i), 0);
  return {
    buildings: rec.buildAllowed[side]!,
    weapons: rec.weaponsAllowed[side]!,
    research: rec.researchAllowed[side]!,
    // What a castle may cast is in sim.magic, for a computer castle too (cpuMagic.ts).
    spells: 0,
    bigWeapon: rec.queen[side]!,
    nightWork: rec.nightWork,
    maxBuildings: Math.min(rec.buildingLimit, 199),
    maxFarms: rec.maxFarms,
    wallMinutes: rec.wallMinutes,
    buildMinutes: rec.buildMinutes,
    repairMinutes: rec.repairMinutes,
    spellStart: rec.attackStart[side]!,
    spellMinutes: rec.truceMinutes,
    attack: castles(rec.attack[side]!),
    enemies: castles(rec.enemies[side]!),
    chooseMinutes: rec.chooseMinutes,
    ...(sim.inputs.rules.goals!.chapter <= LAST_MISSION_CHAPTER && {
      mission: { human: sim.castles.findIndex((c) => c.side === rec.human), keep: rec.keep[rec.human]! },
    }),
  };
}

/** Puts the parts of a level record that the game reads during the match in force: at the start and at each new stage. */
export function applyLevel(sim: Sim): void {
  const rec = levelNow(sim);
  if (rec === undefined) return;
  sim.owed = rec.owed.map((row) => [...row]);
  sim.truce = rec.truceMinutes;
  // Only the strength byte counts again at a new stage: the wind itself is drawn once, when the match starts.
  sim.magic.weather.sky = rec.wind.strength;
  sim.magic.weather.normalSky = rec.wind.strength;
  for (const [i, castle] of sim.castles.entries()) {
    const { side } = castle;
    castle.team = rec.team[side]!;
    castle.income = rec.incomeFactor[side]!;
    castle.rules = rulesOf(sim, rec, castle);
    const player = sim.magic.players[i]!;
    player.queen = rec.queen[side]!;
    player.baseIncomeRate = castle.income;
    sim.magic.allowed[i] = rec.spellsAllowed[side]! | RAIN_BIT;
    sim.magic.delay[i] = rec.attackStart[side]! * ATTACK_START_SECONDS;
  }
}

/**
 * What the first stage's record starts the match with (P2.13a): the shared-loss player (word 0x2399944 = +0xc4, which the removal
 * rule reads at that address in every stage) and the rain and fog counters (0x2399973, 0x2399974 = +0xf3, +0xf4 of stage 0).
 * Checked against the emulated start in tools_src/level_start_vectors.py (`match`).
 */
export function applyStartCounters(sim: Sim, first: LevelRecord): void {
  if (first.sharedLoss >> 14 === 1) sim.sharedLossPlayer = first.sharedLoss & 0x3fff;
  sim.magic.weather.rain = first.rainStart;
  sim.magic.weather.fogCount = first.fogStart;
  sim.magic.weather.fog = first.fogStart > 0;
}

// ---- gifts of gold ----

export type GiftRefusal = 'missing' | 'malformed' | 'busy';

/** Sends a gold transporter to another castle (0x40a040). It carries 1000 even when the sender has less. */
export function sendGold(sim: Sim, owner: number, to: number): GiftRefusal | undefined {
  const castle = sim.castles[owner]!;
  if (to === owner || sim.castles[to] === undefined) return 'malformed';
  if (count(castle, TYPE_TREASURY) === 0) return 'missing';
  if (castle.gift !== undefined) return 'busy';
  const [x, z] = placeOf(castle, TYPE_TREASURY);
  // The goal stays the same when the palace falls on the way.
  const [goalX, goalZ] = placeOf(sim.castles[to]!, TYPE_PALACE);
  castle.gift = { to, x, z, goalX, goalZ, damage: 0 };
  enterGift(castle);
  castle.wealth.gold = Math.max(0, castle.wealth.gold - GIFT_GOLD);
  return undefined;
}

/** Grid corner of the newest building of a type, or of the castle when there is none (0x408b5a..0x408da7, 0x408c49..0x408e32). */
function placeOf(castle: SimCastle, type: number): [number, number] {
  const cell = castle.cellOrder.map((i) => castle.cells[i]).find((c) => c?.type === type);
  return cell ? castleGridToWorld(castle.start, cell.b, cell.c) : castleGridToWorld(castle.start, 0, 0);
}

/** One tick of a castle's transporter (0x41487e..0x414b86). */
export function tickGift(sim: Sim, castle: SimCastle): void {
  const { gift } = castle;
  if (gift === undefined) return;
  const target = sim.castles[gift.to]!;
  const dx = gift.goalX - gift.x, dz = gift.goalZ - gift.z;
  if (Math.abs(dx) > ARRIVED || Math.abs(dz) > ARRIVED) {
    const way = direction(dx, -dz) & 0xfff;
    gift.x += (SINE[(way + 0x400) & 0xfff]! * WALK) >> 12;
    gift.z += (SINE[way]! * WALK) >> 12;
    enterGift(castle);
    return;
  }
  if (target.wealth.usesPots) target.wealth.unassigned += GIFT_GOLD;
  else target.wealth.gold += GIFT_GOLD;
  const units = GIFT_GOLD / DEBT_UNIT;
  if (sim.owed[castle.side] && sim.owed[target.side]) {
    sim.owed[castle.side]![target.side]! += units;
    sim.owed[target.side]![castle.side]! -= units;
  }
  delete castle.gift;
}
