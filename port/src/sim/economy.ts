// People, tax, the start values of a level and gifts of gold (P8.5fa, P8.3pb; notes/P8.5fa-play-missions-and-modes.md).
// 0x414010 counts the people on tick 1 of 32, 0x4180a0 sets their growth, 0x418130 is the computer's tax, 0x4a0510 the
// start values, 0x414a58 the arrival of a gold transporter. Everything here is integer arithmetic on the hashed state.

import type { LevelRecord } from '../campaign/levelRecord.js';
import { direction } from '../direction.js';
import { PEOPLE_PER_FARM } from '../removalLosses.js';
import { SINE } from '../shotPhysics.js';
import { TICK_SHIFT } from '../turns.js';
import { TYPE_FARM, TYPE_PALACE, TYPE_TREASURY, cellCentre, count, type Sim, type SimCastle } from './state.js';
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

/** Tax of a computer castle (0x418130): low until every Bauernhaus is full. */
export function computerTax(castle: SimCastle): number {
  const farms = count(castle, TYPE_FARM);
  return farms > 0 && Math.trunc(castle.wealth.people / farms) >= PEOPLE_PER_FARM ? STEADY_TAX : START_TAX;
}

export const isTax = (tax: number): boolean => tax >= 0 && tax <= MAX_TAX && tax % TAX_STEP === 0;

// ---- what a level allows ----

/** True when the level lets this side buy the type (menu masks 0x23999b4 and 0x239994c). */
export function allowed(castle: SimCastle, type: number): boolean {
  const [mask, bit] = isWeapon(type) ? [castle.weaponMask, type - FIRST_WEAPON] : [castle.buildMask, type];
  return mask === undefined || ((mask >>> bit) & 1) === 1;
}

/** The computer holds its fire for the first minutes of a level (0x41590e). */
export const mayAttack = (sim: Sim): boolean => (sim.clock >> TICK_SHIFT) >= (levelNow(sim)?.noShotMinutes ?? 0) * 60;

/** Puts the parts of a level record that the game reads during the match in force: at the start and at each new stage. */
export function applyLevel(sim: Sim): void {
  const rec = levelNow(sim);
  if (rec === undefined) return;
  sim.owed = rec.owed.map((row) => [...row]);
  for (const castle of sim.castles) {
    castle.team = rec.team[castle.side]!;
    castle.income = rec.incomeFactor[castle.side]!;
    castle.buildMask = rec.buildAllowed[castle.side]!;
    castle.weaponMask = rec.weaponsAllowed[castle.side]!;
  }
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
  castle.gift = { to, x, z };
  castle.wealth.gold = Math.max(0, castle.wealth.gold - GIFT_GOLD);
  return undefined;
}

/** Centre of the first building of a type in whole units, or of the castle's first cell when it is gone. */
function placeOf(castle: SimCastle, type: number): [number, number] {
  const cell = castle.cells.find((c) => c?.type === type) ?? castle.cells.find((c) => c !== undefined);
  return cell ? cellCentre(cell) : [castle.start.col * 1024, -castle.start.row * 1024];
}

/** One tick of a castle's transporter (0x41487e..0x414b86). */
export function tickGift(sim: Sim, castle: SimCastle): void {
  const { gift } = castle;
  if (gift === undefined) return;
  const target = sim.castles[gift.to]!;
  const [x, z] = placeOf(target, TYPE_PALACE);
  const dx = x - gift.x, dz = z - gift.z;
  if (Math.abs(dx) > ARRIVED || Math.abs(dz) > ARRIVED) {
    const way = direction(dx, -dz) & 0xfff;
    gift.x += (SINE[(way + 0x400) & 0xfff]! * WALK) >> 12;
    gift.z += (SINE[way]! * WALK) >> 12;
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
