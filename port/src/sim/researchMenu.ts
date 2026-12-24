// The Universalgenie's menu (P8.3qg; notes/P8.3rd-magic-and-research-menus.md): its rows in the game's order, and what must be known
// before a row shows (0x483e0c..0x484075). The game tests this in the menu only. Computer castles follow their own lists.

import { FIRST_RESEARCH } from '../cpuPlannerTables.js';
import type { SimCastle } from './state.js';

const ID = {
  zeppelin: 0x5a, walls: 0x5b, aim: 0x5c, doubleCannon: 0x5d, superweapon: 0x5e, splinters: 0x5f, fire: 0x60, fireBallista: 0x62,
  rockets: 0x63, longFritz: 0x64, arcaballista: 0x65, hotGina: 0x66, trebuchet: 0x67, luise: 0x68, organ: 0x69,
  weapons1: 0x6a, weapons2: 0x6b, weapons3: 0x6c, weapons4: 0x6d,
} as const;

/** Rows 0..18 of the menu. */
export const RESEARCH_ROWS: readonly { readonly id: number; readonly name: string }[] = [
  { id: ID.splinters, name: 'Splitterschutz' },
  { id: ID.fire, name: 'Feuerschutz' },
  { id: ID.aim, name: 'Zielgenauigkeit' },
  { id: ID.longFritz, name: 'Langer Fritz' },
  { id: ID.trebuchet, name: 'Trebuchet' },
  { id: ID.hotGina, name: 'Heiße Gina' },
  { id: ID.doubleCannon, name: 'Doppelkanone' },
  { id: ID.organ, name: 'Höllenorgel' },
  { id: ID.luise, name: 'Dicke Luise' },
  { id: ID.fireBallista, name: 'Feuerballista' },
  { id: ID.arcaballista, name: 'Arcaballista' },
  { id: ID.zeppelin, name: 'Zeppelin' },
  { id: ID.rockets, name: 'Raketenwerfer II' },
  { id: ID.weapons1, name: 'Waffenausbau I' },
  { id: ID.weapons2, name: 'Waffenausbau II' },
  { id: ID.weapons3, name: 'Waffenausbau III' },
  { id: ID.weapons4, name: 'Waffenausbau IV' },
  { id: ID.walls, name: 'Mauerausbau' },
  { id: ID.superweapon, name: 'Superwaffe' },
];

export const researchName = (id: number): string => RESEARCH_ROWS.find((r) => r.id === id)?.name ?? `Research ${id}`;

const knows = (castle: SimCastle, id: number): boolean => (castle.research & (1 << (id - FIRST_RESEARCH))) !== 0;

/** The weapon of each queen, and the research that leads to it. */
const QUEEN_WEAPONS: readonly { readonly id: number; readonly after: number }[] = [
  { id: ID.trebuchet, after: ID.longFritz }, { id: ID.arcaballista, after: ID.longFritz },
  { id: ID.luise, after: ID.doubleCannon }, { id: ID.organ, after: ID.doubleCannon },
];
const BEFORE_SUPERWEAPON = [ID.hotGina, ID.longFritz, ID.doubleCannon, ID.fireBallista, ID.rockets];

/** Whether a person's castle has what the research builds on. */
export function readyFor(castle: SimCastle, id: number): boolean {
  if (id > ID.weapons1 && id <= ID.weapons4) return knows(castle, id - 1);
  if (id === ID.superweapon) {
    return BEFORE_SUPERWEAPON.every((r) => knows(castle, r)) && QUEEN_WEAPONS.some((w) => knows(castle, w.id));
  }
  const queen = QUEEN_WEAPONS.findIndex((w) => w.id === id);
  return queen < 0 || (queen === castle.rules.bigWeapon && knows(castle, QUEEN_WEAPONS[queen]!.after));
}

/** Weapons, large walls and the Superwaffe that the buy menus show only after a research (0x483460 cases 0xb and 0xc). */
const UNLOCKED_BY: ReadonlyMap<number, number> = new Map([
  ...[6, 7, 8, 9, 10, 11, 13].map((type): [number, number] => [type, ID.walls]),
  [0x11, ID.superweapon], [0x24, ID.longFritz], [0x25, ID.hotGina], [0x26, ID.trebuchet], [0x2c, ID.fireBallista],
  [0x2d, ID.arcaballista], [0x2f, ID.doubleCannon], [0x30, ID.rockets], [0x31, ID.luise], [0x32, ID.organ], [0x34, ID.zeppelin],
]);

/** Whether the castle's research lets it buy the type. */
export function unlocked(castle: SimCastle, type: number): boolean {
  const id = UNLOCKED_BY.get(type);
  return id === undefined || knows(castle, id);
}
