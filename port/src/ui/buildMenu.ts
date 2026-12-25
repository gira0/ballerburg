// The four pages of the left edge list that sell something (P8.4fq; notes/P8.4fq-build-window.md): buildings, weapons, magic
// and research, with the order, the visible rows and the locks of the original (0x483460 cases 0x0b, 0x0c, 0x0f, 0x10 and
// 0x48437c). Words come from the game's own table by the entry's text number; the names here only stand in for a missing file.
import type { PreviewPiece } from '../render/previewModel.js';
import { FIRST_RESEARCH, RESEARCH_COST } from '../cpuPlannerTables.js';
import { pieceName } from '../play.js';
import { SPELLS, spellInfo } from '../spells.js';
import { allowed } from '../sim/economy.js';
import { price, spendable } from '../sim/orders.js';
import { researchOf, researchRefusal } from '../sim/research.js';
import { RESEARCH_ROWS, readyFor, researchName, unlocked } from '../sim/researchMenu.js';
import { TYPE_SUPERWEAPON, count, type Sim } from '../sim/state.js';
import { tooLateForWalls } from '../sim/workTimes.js';
import { TYPE_ZEPPELIN } from '../sim/zeppelin.js';
import { LEARN, STOP } from './magicMenu.js';

export type BuyPage = 'buildings' | 'weapons' | 'magic' | 'research';

export interface BuyEntry {
  /** Number of the entry's texts: 2 k is the name, 2 k + 1 the description in ml_tooltips.dat. */
  readonly text: number;
  /** Stands in for the name when the file is missing. */
  readonly name: string;
  /** What a press means: a type, a spell or research number, LEARN or STOP. */
  readonly key: string;
  readonly piece: PreviewPiece;
  /** Entries without one are free. */
  readonly cost?: number;
  /** How many stand in the castle; magic and research have none. */
  readonly stock?: number;
  /** Shown but not to be had now. */
  readonly locked: boolean;
}

/** Type and text number of each row, from the bottom of the list up (0x52afba, 0x52aac0). */
export const BUILDING_ROWS: readonly (readonly [type: number, text: number])[] = [
  [0x12, 0xaf], [0x13, 0xb0], [0x14, 0xb1], [0x16, 0xb3], [0x15, 0xb2], [0x18, 0xb5], [0x19, 0xb6], [0x1a, 0xb7], [0x1b, 0xb8],
  [0x1c, 0xc2], [0x00, 0xb9], [0x06, 0xba], [0x0c, 0xbb], [0x0d, 0xbc],
];
export const WEAPON_ROWS: readonly (readonly [type: number, text: number])[] = [
  [0x22, 0xa8], [0x24, 0xd9], [0x23, 0xb4], [0x25, 0xda], [0x2e, 0xaa], [0x2f, 0xab], [0x34, 0xae], [0x33, 0xad], [0x30, 0x10a],
  [0x2b, 0xa9], [0x2c, 0x109], [0x2d, 0xe0], [0x31, 0xac], [0x32, 0x10b], [0x26, 0xdb], [TYPE_SUPERWEAPON, 0x31],
];
export const SPELL_TEXTS: readonly number[] = [0xca, 0xcb, 0xcc, 0xcd, 0xce, 0xcf, 0xd0, 0x29, 0x9f, 0xc1, 0xc7, 0xd5, 0xd8, 0xf9, 0x10c, 0x10d];
/** By row of RESEARCH_ROWS. */
export const RESEARCH_TEXTS: readonly number[] = [
  0xd3, 0xfb, 0xd2, 0xff, 0x102, 0x101, 0xe7, 0x104, 0x103, 0xfd, 0x100, 0xc9, 0xfe, 0x105, 0x106, 0x107, 0x108, 0xd1, 0xfa,
];
export const LEARN_TEXT = 0x0f, CANCEL_TEXT = 0x0e;

const FARM = 0x12, MASON = 0x14, POWDER_MILL = 0x15, SMITH = 0x16, WINDMILL = 0x19;
const FIRST_SPELL = 0x6e, FIRST_ROYAL = 0x7a;
/** A magician knows at most five spells, or one of a queen. */
const MOST_SPELLS = 4;
/** The window shows a wall with towers at its ends for the plain one that is bought. */
const WALL_MODELS: ReadonlyMap<number, number> = new Map([[0x00, 0x05], [0x06, 0x0b]]);
const SMALL_WALLS = [0x00, 0x0c], LARGE_WALLS = [0x06, 0x0d];

type Lock = (type: number) => boolean;

function pieces(rows: readonly (readonly [number, number])[], shown: (type: number) => boolean, stock: (type: number) => number,
  gold: number, lock: Lock): BuyEntry[] {
  return rows.filter(([type]) => shown(type)).map(([type, text]) => {
    const cost = price(type)!;
    return { text, name: pieceName(type), key: String(type), piece: { kind: 'piece', type: WALL_MODELS.get(type) ?? type }, cost,
      stock: stock(type), locked: gold < cost || lock(type) };
  });
}

function buildings(sim: Sim, side: number): BuyEntry[] {
  const castle = sim.castles[side]!;
  const has = (type: number): boolean => allowed(sim, castle, type);
  const masons = count(castle, MASON) > 0;
  const wallsClosed = tooLateForWalls(sim, castle);
  const upgraded = unlocked(castle, LARGE_WALLS[0]!);
  const shown = (type: number): boolean => {
    if (!has(type)) return false;
    // Without a Steinmetz there is only the farm and the Steinmetz.
    if (!masons) return type === FARM || type === MASON;
    if (SMALL_WALLS.includes(type)) return !wallsClosed && !upgraded;
    return !LARGE_WALLS.includes(type) || (!wallsClosed && upgraded);
  };
  return pieces(BUILDING_ROWS, shown, (type) => count(castle, type), spendable(castle), (type) =>
    (type === FARM && count(castle, FARM, true) >= castle.rules.maxFarms) || (type === WINDMILL && count(castle, WINDMILL, true) > 0));
}

/** What only a Munitionsfabrik supplies. */
const NEEDS_POWDER_MILL = [0x2d, 0x31, 0x32, 0x26, TYPE_SUPERWEAPON];
const WITHOUT_SMITH = [0x22, 0x24];

function weapons(sim: Sim, side: number): BuyEntry[] {
  const castle = sim.castles[side]!;
  const smith = count(castle, SMITH) > 0, powder = count(castle, POWDER_MILL) > 0;
  const standing = (type: number): number => castle.weapons.filter((w) => w?.type === type).length;
  const lock: Lock = (type) => (!smith && !WITHOUT_SMITH.includes(type))
    || (!powder && (NEEDS_POWDER_MILL.includes(type) || type === TYPE_ZEPPELIN))
    || (type === TYPE_ZEPPELIN && standing(type) > 0)
    || (type === TYPE_SUPERWEAPON && count(castle, type, true) > 0);
  return pieces(WEAPON_ROWS, (type) => allowed(sim, castle, type) && unlocked(castle, type), standing, spendable(castle), lock);
}

function magic(sim: Sim, side: number): BuyEntry[] {
  const { known, research } = sim.magic.players[side]!.magician;
  const gold = spendable(sim.castles[side]!);
  const closed = research > 0 || sim.clock >> 4 <= sim.magic.delay[side]!;
  const list: BuyEntry[] = SPELLS.filter(({ id }) => (known >> (id - FIRST_SPELL)) & 1).map(({ id, name, cost }) => ({
    text: SPELL_TEXTS[id - FIRST_SPELL]!, name, key: String(id), piece: { kind: 'spell', id }, cost, locked: closed || gold < cost,
  }));
  const free = { piece: { kind: 'spell', id: 0 }, locked: false } as const;
  const full = known >> (FIRST_ROYAL - FIRST_SPELL) !== 0 || list.length > MOST_SPELLS;
  if (research > 0) list.push({ ...free, text: CANCEL_TEXT, name: 'Abbrechen', key: STOP });
  else if (!full) list.push({ ...free, text: LEARN_TEXT, name: 'Neuer Zauber', key: LEARN });
  return list;
}

function research(sim: Sim, side: number): BuyEntry[] {
  const castle = sim.castles[side]!, gold = spendable(castle), busy = researchOf(sim, side) !== 0;
  const list: BuyEntry[] = RESEARCH_ROWS.flatMap(({ id }, row) => {
    const why = researchRefusal(castle, id);
    if (why === 'mode' || why === 'known' || !readyFor(castle, id)) return [];
    const cost = RESEARCH_COST[id - FIRST_RESEARCH]!;
    return [{ text: RESEARCH_TEXTS[row]!, name: researchName(id), key: String(id), piece: { kind: 'research' as const, id }, cost, locked: busy || gold < cost }];
  });
  if (busy) list.push({ text: CANCEL_TEXT, name: 'Abbrechen', key: STOP, piece: { kind: 'spell', id: 0 }, locked: false });
  return list;
}

const PAGES = { buildings, weapons, magic, research } as const;

/** The rows of a page for one castle, from the bottom of the list up. */
export const buyEntries = (sim: Sim, side: number, page: BuyPage): BuyEntry[] => (sim.inputs.rules.action ? [] : PAGES[page](sim, side));

/** Whether the original asks for the castle that a spell goes to (0x482280). */
export const asksForTarget = (key: string): boolean => {
  const id = Number(key);
  return Number.isInteger(id) && id >= FIRST_SPELL && spellInfo(id).target === 'directed';
};

/** Castles that a spell can go to: other teams that still stand. */
export const rivalsOf = ({ castles }: Sim, side: number): number[] =>
  castles.flatMap((c, i) => (c.team !== castles[side]!.team && !c.lost ? [i] : []));
