// Lines of the browser match that depend on the mission, and those of the Genie and the Magier (P8.4da;
// notes/P8.4da-campaign-and-comparison-lines.md): the once-a-second conditions of FUN_0042a6a0 and the lines in the
// damage function FUN_00403820. No DOM and no audio. Player numbers are slots of the level record (SimCastle.side).

import { FREE_CHAPTER, TUTORIAL_CHAPTER } from './campaign/goals.js';
import { fullDurability } from './damage.js';
import { buildingCost } from './economy.js';
import {
  TYPE_FARM, TYPE_PALACE, TYPE_POWDER_MILL, TYPE_TREASURY, cellAtWorld, count, type LandedHit, type Sim, type SimCastle,
} from './sim/state.js';
import { line, type SpeechEvent } from './speech.js';
import { READY } from './spells.js';

const GENIE = 0x1a;
const MAGIC_TOWER = 0x1b;
const STATUE = 0x1c;
const BALLISTA = 0x2b;
const DICKE_LUISE = 0x31;
const RESEARCH_LANGER_FRITZ = 0x400;
/** Research bits of 0x237f42c: weapons that have their own hint, and those of the queens. */
const UPGRADES = 0x8 | 0x100 | 0x200 | 0x400 | 0x1000;
const QUEEN_RESEARCH = 0x800 | 0x2000 | 0x4000 | 0x8000;

export const hasUpgrade = (castle: SimCastle): boolean => (castle.research & UPGRADES) !== 0;
/** Something is left to research: the level's mask differs from what is known. */
export const researchOpen = (castle: SimCastle): boolean => castle.rules.research !== castle.research;
/** Weapons of a type, those under construction included (0x4212d0). */
export const weaponCount = (castle: SimCastle, type: number): number =>
  castle.weapons.filter((w) => w?.type === type).length;

export const genie = (id: number, name: string, variants: number): SpeechEvent => line(id, name, variants, 'genie', 2);
export const magier = (id: number, name: string, variants: number): SpeechEvent => line(id, name, variants, 'magier', 2);
export const kampagne = (id: number, name: string, variants = 1): SpeechEvent => line(id, name, variants, 'kampagne', 3);

const U101 = genie(0, 'U101', 3);
const M101 = magier(10, 'M101', 3);
const M107 = magier(28, 'M107', 2);
/** Greeting of the chosen queen in the free modes, by queen 0..3. */
const GREETINGS = [kampagne(30, 'K1000', 3), kampagne(59, 'K2000', 3), kampagne(89, 'K3000', 3), kampagne(110, 'K4000', 3)] as const;

/** Ticks at which the match last did something that the Genie or the Magier wait for; 0 for never. */
export interface AdviserClock {
  /** A Universalgenie was finished, or the player began a research (0x2378c48). */
  genie: number;
  /** A Magierturm was finished, or a spell of the player began (0x2378c4c). */
  magic: number;
}

/** Summed price of the castle's buildings that have a fire on them, once per fire (0x4220b0). */
export function burningValue(sim: Sim, castle: SimCastle): number {
  return sim.fires.reduce((sum, fire) => {
    const cell = cellAtWorld(castle, fire.x, fire.z);
    return cell === undefined ? sum : sum + (buildingCost(castle.cells[cell]!.type) ?? 0);
  }, 0);
}

/** U101, M101 and M107. */
export function adviserLines(sim: Sim, side: number, last: AdviserClock): SpeechEvent[] {
  const me = sim.castles[side]!;
  const { magician } = sim.magic.players[side]!;
  const { gold } = me.wealth;
  const tower = count(me, MAGIC_TOWER) > 0;
  const lines: SpeechEvent[] = [];
  if (sim.clock - last.genie > 0x12c0 && count(me, GENIE, true) > 0 && gold > 1000
    && sim.inputs.rules.goals?.chapter !== TUTORIAL_CHAPTER && !hasUpgrade(me) && me.researching === 0 && researchOpen(me)) lines.push(U101);
  if (sim.clock - last.magic > 0xf00 && magician.research === 0 && gold > 2000 && tower) lines.push(M101);
  if (tower && magician.rest === READY && burningValue(sim, me) > 900) lines.push(M107);
  return lines;
}

// ---- hints of the missions, once a second ----

/** What the conditions look at. */
class Mission {
  constructor(readonly sim: Sim, readonly me: SimCastle, private readonly index: number, readonly last: AdviserClock) {}

  /** The match has lasted this many seconds. */
  after(seconds: number): boolean { return this.sim.clock >= seconds * 16; }
  stage(n: 1 | 2): boolean { return this.sim.stage === n - 1; }
  player(side: number): SimCastle | undefined { return this.sim.castles.find((c) => c.side === side); }
  /** Own buildings of a type, sites included. */
  own(type: number): number { return count(this.me, type, true); }

  /** The palace has less than this share of its durability. A palace that is gone has no line: the round is over then. */
  palaceBelow(castle: SimCastle | undefined, percent: number): boolean {
    const palace = castle?.cells.find((c) => c?.type === TYPE_PALACE);
    return palace !== undefined && Math.trunc((palace.durability * 100) / fullDurability(TYPE_PALACE)) < percent;
  }

  othersHaveTower(): boolean { return this.sim.castles.some((c) => c !== this.me && count(c, MAGIC_TOWER) > 0); }

  /** The Magierturm of the start stands, and no spell was cast yet. */
  idleMagician(): boolean { return this.after(360) && this.last.magic === 0 && count(this.me, MAGIC_TOWER) > 0; }

  /** People that a player has lost with buildings and to the plague (0x23809ee). */
  peopleLost(castle: SimCastle | undefined): number {
    if (castle === undefined) return 0;
    const index = castle === this.me ? this.index : this.sim.castles.indexOf(castle);
    return castle.wealth.peopleLost + this.sim.magic.players[index]!.losses;
  }
}

type Rule = readonly [SpeechEvent, (m: Mission) => boolean];
const ALLY_IN_DANGER = kampagne(53, 'K1072');

/** By "chapter/level", in the order of the game (jump tables 0x42bbda, 0x42bbfa, 0x42bc1a, 0x42bc36). */
const HINTS: Readonly<Record<string, readonly Rule[]>> = {
  '1/1': [[kampagne(35, 'K1012'), (m) => m.after(1500)]],
  '1/2': [
    [kampagne(37, 'K1021'), (m) => m.after(300) && m.own(GENIE) === 0 && researchOpen(m.me)],
    [kampagne(39, 'K1023'), (m) => m.after(480) && m.own(GENIE) === 1 && (m.me.research & RESEARCH_LANGER_FRITZ) === 0],
  ],
  '1/3': [[kampagne(42, 'K1032'), (m) => m.after(900)]],
  '1/4': [[kampagne(45, 'K1042'), (m) => m.after(900)]],
  '1/5': [[kampagne(47, 'K1051'), (m) => m.after(4)]],
  '1/6': [
    [kampagne(49, 'K1061'), (m) => m.after(600)],
    [kampagne(50, 'K1062'), (m) => { const c = m.player(0); return m.after(300) && c !== undefined && weaponCount(c, DICKE_LUISE) > 0; }],
  ],
  '1/7': [
    [ALLY_IN_DANGER, (m) => m.palaceBelow(m.player(1), 40)],
    [kampagne(54, 'K1073'), (m) => m.idleMagician()],
  ],
  '1/8': [
    [ALLY_IN_DANGER, (m) => m.palaceBelow(m.player(1), 40)],
    [kampagne(58, 'K1083'), (m) => m.idleMagician()],
  ],
  '2/1': [
    [kampagne(63, 'K2011'), (m) => m.after(300) && m.own(STATUE) === 0 && m.stage(1)],
    [kampagne(64, 'K2012'), (m) => m.after(420) && m.me.wealth.people < 50 && m.stage(1)],
    [kampagne(65, 'K2013'), (m) => m.stage(2)],
    [kampagne(66, 'K2014'), (m) => m.after(480) && (m.me.research & QUEEN_RESEARCH) !== 0 && m.own(TYPE_POWDER_MILL) === 0],
  ],
  '2/2': [
    [kampagne(68, 'K2021'), (m) => m.palaceBelow(m.player(3), 40)],
    [kampagne(69, 'K2022'), (m) => m.after(300) && weaponCount(m.me, BALLISTA) === 0],
  ],
  '2/3': [[kampagne(71, 'K2031'), (m) => m.after(600)]],
  '2/4': [
    [kampagne(73, 'K2041'), (m) => m.after(300) && m.own(STATUE) === 0],
    [kampagne(74, 'K2042'), (m) => m.stage(2)],
  ],
  '2/5': [[kampagne(77, 'K2052'), (m) => m.stage(2)]],
  '2/6': [
    [kampagne(80, 'K2061'), (m) => m.after(360) && m.stage(1)],
    [kampagne(81, 'K2062'), (m) => m.after(480) && m.stage(1)],
    [kampagne(82, 'K2063'), (m) => m.after(180) && m.own(TYPE_TREASURY) === 0],
    [kampagne(84, 'K2065'), (m) => m.stage(2)],
  ],
  '2/7': [[kampagne(86, 'K2071'), (m) => m.peopleLost(m.player(3)) > 0]],
  '2/8': [[kampagne(88, 'K2081'), (m) => m.palaceBelow(m.player(1), 40)]],
  '3/2': [[kampagne(96, 'K3022'), (m) => m.stage(2)]],
  '3/3': [[kampagne(98, 'K3031'), (m) => m.palaceBelow(m.player(2), 40)]],
  '3/5': [[kampagne(102, 'K3051'), (m) => m.after(600)]],
  '3/6': [
    [kampagne(104, 'K3061'), (m) => m.peopleLost(m.me) > 40 || (m.after(600) && m.me.wealth.people < 80)],
    [kampagne(105, 'K3062'), (m) => m.after(720)],
  ],
  '3/7': [[kampagne(107, 'K3071'), (m) => m.after(180) && m.othersHaveTower()]],
  '3/8': [[kampagne(109, 'K3081'), (m) => m.palaceBelow(m.me, 70)]],
  '4/1': [
    [kampagne(114, 'K4011'), (m) => m.after(600) && m.othersHaveTower()],
    [kampagne(115, 'K4012'), (m) => m.stage(2)],
    [kampagne(116, 'K4013'), (m) => m.palaceBelow(m.me, 60)],
  ],
  '4/2': [[kampagne(118, 'K4021'), (m) => m.idleMagician()]],
  '4/3': [[kampagne(120, 'K4031'), (m) => m.after(4)]],
  '4/4': [[kampagne(122, 'K4041'), (m) => m.palaceBelow(m.me, 40)]],
  '4/5': [
    [kampagne(124, 'K4051'), (m) => m.after(240) && m.othersHaveTower()],
    [kampagne(125, 'K4052'), (m) => !m.othersHaveTower()],
  ],
  '4/6': [[kampagne(127, 'K4061'), (m) => m.after(1080)]],
  '4/7': [[kampagne(129, 'K4071'), (m) => m.after(4)]],
  '4/8': [[kampagne(131, 'K4081'), (m) => m.palaceBelow(m.me, 40)]],
};

const GREETING_TICK = 0x20;

/** The queen's greeting in chapters 5, 7 and 8, or the hints of the mission. A match without a level is a free one. */
export function campaignHints(sim: Sim, side: number, last: AdviserClock): SpeechEvent[] {
  const { chapter, level } = sim.inputs.rules.goals ?? { chapter: FREE_CHAPTER, level: 1 };
  if (chapter === 5 || chapter === 7 || chapter === FREE_CHAPTER) {
    const greeting = GREETINGS[sim.magic.players[side]!.queen];
    return sim.clock >= GREETING_TICK && greeting ? [greeting] : [];
  }
  const mission = new Mission(sim, sim.castles[side]!, side, last);
  return (HINTS[`${chapter}/${level}`] ?? []).filter(([, when]) => when(mission)).map(([event]) => event);
}

// ---- lines of the damage function ----

const K1011 = kampagne(34, 'K1011');
const K1022 = kampagne(38, 'K1022');
const K1031 = kampagne(41, 'K1031');
const K1041 = kampagne(44, 'K1041');
const K2051 = kampagne(76, 'K2051');

/** Levels in which the player must spare another one: his slot, the line, and whether that holds in stage 1 only. */
const SPARED: Readonly<Record<string, { side: number; event: SpeechEvent; firstStage?: true }>> = {
  '1/7': { side: 1, event: kampagne(52, 'K1071') },
  '1/8': { side: 1, event: kampagne(56, 'K1081') },
  '2/6': { side: 2, event: kampagne(83, 'K2064') },
  '3/1': { side: 1, event: kampagne(93, 'K3011') },
  '3/2': { side: 3, event: kampagne(95, 'K3021'), firstStage: true },
};

/**
 * The mission's line on damage to a building. `by` fired the shot; `direct` is the building that was struck, the others are
 * in reach of the blast.
 */
export function campaignHit(sim: Sim, me: number, by: number, hit: LandedHit, direct: boolean): SpeechEvent | undefined {
  const { goals } = sim.inputs.rules;
  if (goals === undefined) return undefined;
  const { type, target } = hit;
  const key = `${goals.chapter}/${goals.level}`;
  const spared = SPARED[key];
  if (spared !== undefined) {
    const hurt = by === me && sim.castles[target]!.side === spared.side && (!spared.firstStage || sim.stage === 0);
    return hurt ? spared.event : undefined;
  }
  if (key === '1/3') {
    const worn = hit.before !== undefined && Math.trunc((hit.before * 100) / fullDurability(type)) < 70;
    return type === GENIE && target === me && worn ? K1031 : undefined;
  }
  if (!direct) return undefined;
  switch (key) {
    case '1/1': return target !== me && (type === TYPE_PALACE || type < 0x10) ? K1011 : undefined;
    case '1/2': return target !== me && type > 0x10 && type !== TYPE_FARM ? K1022 : undefined;
    case '1/4': return target !== me && type === TYPE_PALACE ? K1041 : undefined;
    case '2/5': {
      const owner = sim.castles.find((c) => c.side === 3);
      return type === TYPE_PALACE && owner !== undefined && count(owner, STATUE) > 0 ? K2051 : undefined;
    }
    default: return undefined;
  }
}

/** Every line of this module (for the check against the disc). */
export function campaignEvents(): SpeechEvent[] {
  const all = [
    U101, M101, M107, ...GREETINGS, ...Object.values(HINTS).flatMap((rules) => rules.map(([event]) => event)),
    K1011, K1022, K1031, K1041, K2051, ...Object.values(SPARED).map((s) => s.event),
  ];
  return [...new Map(all.map((e) => [e.id, e])).values()].sort((a, b) => a.id - b.id);
}
