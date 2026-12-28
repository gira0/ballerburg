// Lines on what the player and the others order, finish, cast and shoot, and the line of a mission's start (P8.4dc;
// notes/P8.4dc-order-and-shot-lines.md): the speech calls of the handlers of the action queue, of the magician's
// seconds, of the shield, of the landing of a shot and of the mission's goals screen. No DOM and no audio.

import { castleBox } from './sim/impacts.js';
import { TYPE_ROCKET, TYPE_ROCKET_SPLIT } from './sim/tables.js';
import { barrel, count, isComputer, weaponCentre, type Sim, type SimEvent } from './sim/state.js';
import { line, type SpeechEvent } from './speech.js';
import { genie, kampagne, magier } from './speechCampaign.js';
import { READY } from './spells.js';
import { facedCastle, weaponSpot } from './ui/hudMaps.js';

const PUB = 0x13;
const MAGIC_TOWER = 0x1b;
const SUPERWEAPON = 0x11;
/** Mauerausbau. */
const WALL_RESEARCH = 0x5b;
const SUPERWEAPON_RESEARCH = 0x5e;
/** Research that turns weapons into better ones. */
const WEAPON_UPGRADES: ReadonlySet<number> = new Set([0x5d, 0x62, 0x63, 0x64, 0x66]);
/** A weapon finished in the first five ticks has no line (0x409329). */
const FIRST_DONE_TICK = 5;

const carrier = (id: number, name: string, variants = 1): SpeechEvent => line(id, name, variants);
/** The warnings of an enemy's spell cut off the carriers' other lines. */
const warning = (id: number, name: string, variants: number): SpeechEvent =>
  line(id, name, variants, 'kugelschlepper', 2);

/** Own weapon finished, by type (0x409346). */
const OWN_DONE: Readonly<Record<number, SpeechEvent>> = {
  0x34: line(468, 'E601', 2), 0x2d: line(470, 'E602', 2), 0x26: line(472, 'E603', 2), 0x31: line(474, 'E604', 2),
  0x32: line(476, 'E605', 2),
};
/** An enemy's weapon finished, told in the pub (0x4093d5). */
const ENEMY_DONE: Readonly<Record<number, SpeechEvent>> = {
  0x34: line(445, 'E501', 2), 0x23: line(447, 'E502', 2), 0x2f: line(449, 'E503', 2), 0x24: line(451, 'E504', 2),
  0x25: line(455, 'E506', 2), 0x31: line(457, 'E507', 2), 0x26: line(459, 'E508', 2), 0x32: line(461, 'E509', 3),
  0x2d: line(464, 'E510', 2),
};
const E505 = carrier(453, 'E505', 2);
const E511 = carrier(466, 'E511', 2);
const E606 = carrier(478, 'E606', 2);
const U102 = genie(3, 'U102', 3);
const U103 = genie(6, 'U103', 3);
const U104 = genie(9, 'U104', 1);

/** The player casts a spell (0x40af5e). */
const OWN_SPELL: Readonly<Record<number, SpeechEvent>> = {
  0x6e: line(183, 'A601', 4), 0x6f: line(183, 'A601', 4), 0x70: line(187, 'A602', 2), 0x71: line(189, 'A603', 2),
  0x72: line(433, 'D604', 2), 0x73: line(435, 'D605', 2), 0x74: line(191, 'A606', 2), 0x76: line(437, 'D607', 2),
  0x77: line(439, 'D608', 2), 0x7a: line(193, 'A609', 2), 0x7b: line(195, 'A610', 3), 0x7c: line(441, 'D611', 2),
  0x7d: line(443, 'D612', 2),
};

/**
 * A computer casts a spell (0x40b093). `hits` says when the player is warned: always, when the spell is aimed at him,
 * when the caster is an enemy, or then only if he does not serve the queen of that spell himself.
 */
const ENEMY_SPELL: Readonly<Record<number, { line: SpeechEvent; hits: 'all' | 'me' | 'enemy' | number }>> = {
  0x6e: { line: warning(268, 'B401', 2), hits: 'enemy' },
  0x6f: { line: warning(270, 'B402', 2), hits: 'enemy' },
  0x70: { line: warning(272, 'B403', 2), hits: 'all' },
  0x71: { line: warning(274, 'B404', 2), hits: 'all' },
  0x72: { line: warning(276, 'B405', 2), hits: 'me' },
  0x73: { line: warning(278, 'B406', 4), hits: 'me' },
  0x74: { line: warning(282, 'B407', 2), hits: 'all' },
  0x76: { line: warning(284, 'B408', 2), hits: 'me' },
  0x77: { line: warning(286, 'B409', 2), hits: 'me' },
  0x7a: { line: warning(288, 'B410', 2), hits: 0 },
  0x7b: { line: warning(290, 'B411', 3), hits: 1 },
  0x7c: { line: warning(293, 'B412', 2), hits: 2 },
  0x7d: { line: warning(295, 'B413', 2), hits: 3 },
};
/** Spells after which the Magier says that the player is under attack (0x40b47e). */
const HARMFUL: ReadonlySet<number> = new Set([0x72, 0x73, 0x76, 0x77, 0x7a, 0x7b, 0x7c, 0x7d]);
/** The queens' spells: the Magier speaks as the player's one ends (0x40c9d0). */
const QUEEN_SPELLS: ReadonlySet<number> = new Set([0x7a, 0x7b, 0x7c, 0x7d]);

const M102 = magier(13, 'M102', 4);
const M103 = magier(17, 'M103', 3);
const M104 = magier(20, 'M104', 2);
const M106 = magier(24, 'M106', 4);
const K3041 = kampagne(100, 'K3041');

/** The line of each mission's goals screen, K<chapter><level>0 (0x4554a0). */
const BRIEFINGS: readonly (readonly SpeechEvent[])[] = [
  [kampagne(33, 'K1010'), kampagne(36, 'K1020'), kampagne(40, 'K1030'), kampagne(43, 'K1040'),
    kampagne(46, 'K1050'), kampagne(48, 'K1060'), kampagne(51, 'K1070'), kampagne(55, 'K1080')],
  [kampagne(62, 'K2010'), kampagne(67, 'K2020'), kampagne(70, 'K2030'), kampagne(72, 'K2040'),
    kampagne(75, 'K2050'), kampagne(79, 'K2060'), kampagne(85, 'K2070'), kampagne(87, 'K2080')],
  [kampagne(92, 'K3010'), kampagne(94, 'K3020'), kampagne(97, 'K3030'), kampagne(99, 'K3040'),
    kampagne(101, 'K3050'), kampagne(103, 'K3060'), kampagne(106, 'K3070'), kampagne(108, 'K3080')],
  [kampagne(113, 'K4010'), kampagne(117, 'K4020'), kampagne(119, 'K4030'), kampagne(121, 'K4040'),
    kampagne(123, 'K4050'), kampagne(126, 'K4060'), kampagne(128, 'K4070'), kampagne(130, 'K4080')],
];

/** The player's shot is stopped by a shield (0x402970). */
const D204 = line(340, 'D204', 4);
const H101 = line(132, 'H101', 9);
const H102 = line(141, 'H102', 8);
const H103 = line(149, 'H103', 8);
const H104 = line(157, 'H104', 8);
const BALLISTAS: ReadonlySet<number> = new Set([0x2b, 0x2c]);
const ROCKETS: ReadonlySet<number> = new Set([TYPE_ROCKET, TYPE_ROCKET_SPLIT]);

/** Whether the player's screen is the view from his weapon. */
export type WeaponSight = () => boolean;

const hasPub = (sim: Sim, me: number): boolean => count(sim.castles[me]!, PUB) > 0;
const hasTower = (sim: Sim, me: number): boolean => count(sim.castles[me]!, MAGIC_TOWER) > 0;
const enemies = (sim: Sim, a: number, b: number): boolean => sim.castles[a]!.team !== sim.castles[b]!.team;

export function briefingLine(sim: Sim): SpeechEvent | undefined {
  const goals = sim.inputs.rules.goals;
  return goals && BRIEFINGS[goals.chapter - 1]?.[goals.level - 1];
}

/** K3041: a shot is tried at night in level 4 of chapter 3 (0x424268). The line says so only there. */
export function nightShotLine(sim: Sim): SpeechEvent | undefined {
  const goals = sim.inputs.rules.goals;
  return goals?.chapter === 3 && goals.level === 4 ? K3041 : undefined;
}

/** The Superwaffe is begun (0x408329). Whoever begins it, an ally too, the pub tells of it. */
export function startedLine(sim: Sim, me: number, side: number, type: number): SpeechEvent | undefined {
  if (type !== SUPERWEAPON) return undefined;
  return side === me ? E606 : hasPub(sim, me) ? E505 : undefined;
}

/** A weapon is finished (0x409310). Buildings have no line. */
export function builtLines(sim: Sim, me: number, side: number, type: number): SpeechEvent[] {
  if (side === me) return sim.clock > FIRST_DONE_TICK && OWN_DONE[type] ? [OWN_DONE[type]!] : [];
  return hasPub(sim, me) && enemies(sim, me, side) && ENEMY_DONE[type] ? [ENEMY_DONE[type]!] : [];
}

/** A research is finished (0x409bf0). */
export function researchedLines(sim: Sim, me: number, side: number, id: number): SpeechEvent[] {
  if (side !== me) return id === WALL_RESEARCH && hasPub(sim, me) ? [E511] : [];
  if (WEAPON_UPGRADES.has(id)) return [U102];
  // Only the Superwaffe's research reaches U104 (switch 0x409ce7, case 0x409e9d). The game asks for U103 right after it,
  // which the gate refuses while U104 runs.
  return id === SUPERWEAPON_RESEARCH ? [U104, U103] : [U103];
}

/** A spell is learnt, begins or ends (0x4182f0, 0x40aed0, 0x40c480). */
export function magicLines(sim: Sim, me: number, e: Extract<SimEvent, { kind: 'magic' }>): SpeechEvent[] {
  const { side, spell, what, target } = e;
  if (what === 'learnt') return side === me ? [M102] : [];
  if (what === 'end') return side === me && QUEEN_SPELLS.has(spell) && hasTower(sim, me) ? [M104] : [];
  if (what !== 'start') return [];
  const out: SpeechEvent[] = [];
  if (side === me && OWN_SPELL[spell]) out.push(OWN_SPELL[spell]!);
  const warns = ENEMY_SPELL[spell];
  if (warns && isComputer(sim.castles[side]!)) {
    const enemy = enemies(sim, me, side);
    const due = warns.hits === 'all' || (warns.hits === 'me' ? target === me
      : warns.hits === 'enemy' ? enemy : enemy && sim.magic.players[me]!.queen !== warns.hits);
    if (due) out.push(warns.line);
  }
  if (side !== me && target === me && HARMFUL.has(spell)) out.push(M106);
  return out;
}

/** M103: the magician has rested (0x4182f0). `resting` is what the last tick found. */
export function magicianRested(sim: Sim, me: number, resting: boolean): { resting: boolean; line?: SpeechEvent } {
  const now = sim.magic.players[me]!.magician.rest !== READY;
  return { resting: now, ...(resting && !now && hasTower(sim, me) && { line: M103 }) };
}

/**
 * The line on where the player's ball came down: D204 at a shield, else how far from the castle he looks at (0x4256b0):
 * H101 to H104. Asked for his own balls only.
 * A rocket never gets a line: the game resets the count of landings on it each time, and then says nothing.
 */
export function landedLine(
  sim: Sim, e: Extract<SimEvent, { kind: 'landed' }>, sight: WeaponSight,
): SpeechEvent | undefined {
  if (e.end === 'shield') return D204;
  if (BALLISTAS.has(e.type) || ROCKETS.has(e.type) || e.end === 'air') return undefined;
  // A ball that leaves the world gets the first line, wherever the player looks.
  if (e.end === 'left') return H101;
  if (e.flagged || !sight() || sim.magic.weather.fog) return undefined;
  const me = sim.castles[e.side]!;
  const w = me.weapons[e.slot];
  if (w === undefined) return undefined;
  const starts = sim.castles.map((c) => (c.lost ? undefined : c.start));
  const faced = facedCastle(starts, e.side, { heading: barrel(me, w).heading, from: weaponSpot(me, w) });
  if (faced === undefined) return undefined;
  const box = castleBox(sim.castles[faced]!.start);
  const [gx, gz] = weaponCentre(me, w);
  const far = (x: number, z: number): number => Math.trunc(Math.hypot(x - (gx >> 2), z - (gz >> 2)));
  // In quarters of a world unit, in steps of 128: above 0 the shot was short.
  const short = (far((box.xmin + box.xmax) >> 3, (box.ymin + box.ymax) >> 3) - far(e.at[0] >> 2, e.at[2] >> 2)) >> 7;
  if (short < -0x18) return H102;
  if (short < -8) return H101;
  return short > 0x20 ? H104 : short > 0xc ? H103 : undefined;
}

/** Every event of this module (for the check against the disc). */
export function orderEvents(): SpeechEvent[] {
  const all = [
    D204, H101, H102, H103, H104, ...Object.values(OWN_DONE), ...Object.values(ENEMY_DONE), E505, E511, E606, U102, U103, U104,
    ...Object.values(OWN_SPELL), ...Object.values(ENEMY_SPELL).map((s) => s.line), M102, M103, M104, M106, K3041,
    ...BRIEFINGS.flat(),
  ];
  return [...new Map(all.map((e) => [e.id, e])).values()].sort((a, b) => a.id - b.id);
}
