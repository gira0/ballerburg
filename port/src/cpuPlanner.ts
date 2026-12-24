// The computer opponent's castle decisions (P8.3q, P8.3o; notes/P8.3q-cpu-planner.md), ported from Ballerburg.exe:
//   planTurn       0x415880  a spell to cast or to learn, then the order of the four steps below
//   buyWeapon      0x41a300  the next weapon of the wish list (chooseWeapon, 0x41aaa0) and its place
//   buildWall      0x41c6a0  wall or tower where the castle's valuable buildings are least covered
//   buildEconomy   0x41aff0  the next economy building of the wish list and its place
//   research       0x418e80  the next research of the list
//   repairCastle   0x419af0  repair of the cell with the highest score
//   upkeep         0x418130  tax rate and alarm level
//   incomeGates    0x418fc0  what the income split asks about the castle
// port/test/cpuPlanner.test.ts replays decisions of the original functions (tools_src/cpu_planner_vectors.py).
// The planner only decides. Carrying out an order (action queue, payment, building time) is the caller's part.
import { FULL_DURABILITY } from './damage.js';
import {
  COUNTER_GROUP, FOOTPRINT, GRID_COLS, GRID_ROWS, RUIN_BASE, isUnderConstruction, type Castle, type CastleCell,
} from './removal.js';
import {
  T, cellsOf, countType, isFreeTile, s16, self, tileOf, typeAt, type CpuCastle, type CpuRules, type CpuWorld,
} from './cpuPlannerState.js';
import {
  FIRST_RESEARCH, FIRST_SPELL, FIRST_WEAPON, ITEM_COST, LIST_END, PERSONALITIES, PERIODS, RESEARCH_COST, RESEARCH_LISTS,
  RESEARCH_LIST_END, SPELL_CHARGE, SPELL_CHARGE_NONE, SPELL_COST, WALL_POPULATION, WEAPON_CLASS, WEAPON_THREAT, CELL_TOP,
  type Personality,
} from './cpuPlannerTables.js';
import type { IncomeGates } from './income.js';
import { economySite, wallSite, type Site } from './cpuPlannerSites.js';

export type CpuOrder =
  /** Building or weapon with its corner tile (0x406730). */
  | { kind: 'place'; type: number; b: number; c: number; facing: number }
  | { kind: 'research'; id: number }
  /** Spell with the random numbers of its effect (0x4071c0). The game names the attacked castle for every spell. */
  | { kind: 'spell'; id: number; target: number; rolls: readonly number[] }
  /** Durability points to add; the gold is already taken (0x406af0). */
  | { kind: 'repair'; cell: number; points: number; gold: number };

/**
 * Result of one step. `passed` means the next step is tried. A step that wants something it cannot pay yet does not
 * pass and gives no order: the castle saves for it.
 */
export interface StepResult { passed: boolean; order?: CpuOrder }

const PASS: StepResult = { passed: true };
const WAIT: StepResult = { passed: false };
const place = (type: number, site: Site, facing = 0): StepResult =>
  ({ passed: false, order: { kind: 'place', type, b: site.b, c: site.c, facing } });

const seconds = (w: CpuWorld): number => w.tick >> 4;
const bit = (mask: number, n: number): boolean => ((mask >>> (n & 31)) & 1) !== 0;
const cdiv = (a: number, b: number): number => Math.trunc(a / b);
const costOf = (type: number): number => ITEM_COST[type] ?? 0;

export function personalityOf(me: CpuCastle): Personality {
  const row = PERSONALITIES[me.personality];
  if (row === undefined) throw new RangeError(`no personality ${me.personality}`);
  return row;
}

function restsAtNight(w: CpuWorld, rules: CpuRules): boolean {
  return w.night && !rules.nightWork;
}

// ---- weapons (0x41a300, 0x41aaa0) ----

/** Weapon ids that finished research replaces by a better one: [wanted, research bit, replacement]. */
const UPGRADES: readonly (readonly [number, number, number])[] = [
  [0x22, 10, 0x24], [0x2e, 3, 0x2f], [0x2b, 8, 0x2c], [0x23, 12, 0x25], [0x33, 9, 0x30],
];
const BIG_WEAPONS: readonly number[] = [0x26, 0x2d, 0x31, 0x32];
/** Weapon ids that need research: [id, research bit]. */
const NEEDS_RESEARCH = new Map([[0x26, 13], [0x2d, 11], [0x31, 14], [0x32, 15], [0x34, 0]]);

/** The first weapon of the wish list that is missing, or LIST_END (0x41aaa0). */
export function chooseWeapon(me: CpuCastle, rules: CpuRules): number {
  const { castle } = me;
  const free = cellsOf(castle).some((c) => c.type <= T.LAST_FORTIFICATION && castle.weaponGrid[c.b * GRID_COLS + c.c]! >= RUIN_BASE);
  const owned = new Map<number, number>();
  for (const weapon of castle.weapons) if (weapon) owned.set(weapon.type, (owned.get(weapon.type) ?? 0) + 1);
  const smithy = countType(castle, T.SMITHY, false) !== 0;
  const wanted = new Map<number, number>();
  for (const entry of personalityOf(me).weapons) {
    if (entry === LIST_END) break;
    let id = entry === 0x26 ? BIG_WEAPONS[rules.bigWeapon] ?? entry : entry;
    id = UPGRADES.find(([from, research]) => from === id && bit(me.researched, research))?.[2] ?? id;
    const research = NEEDS_RESEARCH.get(id);
    const allowed = (research === undefined || bit(me.researched, research))
      && (id !== 0x34 || countType(castle, T.POWDER_MILL, false) !== 0)
      && (smithy || id === 0x22)
      && bit(rules.weapons, id - FIRST_WEAPON)
      && (FOOTPRINT[id] !== 1 || free);
    if (allowed) wanted.set(id, (wanted.get(id) ?? 0) + 1);
    if ((owned.get(id) ?? 0) < (wanted.get(id) ?? 0)) return id;
  }
  return LIST_END;
}

/** Small weapons stand on walls and towers: the highest and strongest free cell, less for every higher neighbour. */
function weaponPerch(castle: Castle): Site | undefined {
  let best = 0;
  let site: Site | undefined;
  for (const cell of cellsOf(castle)) {
    const { type, b, c } = cell;
    if (type > T.LAST_FORTIFICATION || isUnderConstruction(cell) || castle.weaponGrid[b * GRID_COLS + c]! < RUIN_BASE) continue;
    const top = CELL_TOP[type]! >> 5;
    let score = (top + (cell.durability >> 4)) & 0xff;
    for (let y = Math.max(0, c - 2); y <= Math.min(GRID_COLS - 1, c + 2); y++) {
      for (let x = Math.max(0, b - 2); x <= Math.min(GRID_ROWS - 1, b + 2); x++) {
        const near = typeAt(castle, x * GRID_COLS + y);
        if (near !== undefined && CELL_TOP[near]! >> 5 > top) score >>= 1;
      }
    }
    if (score >= best) {
      best = score;
      site = { b, c };
    }
  }
  return site;
}

/** Big weapons: a random free 5 x 5 block, the weapon in its middle; 50 tries, the last one does not count. */
function weaponField(w: CpuWorld, me: CpuCastle): Site | undefined {
  for (let left = 49; left >= 0; left--) {
    const b = w.rand() % 27;
    const c = w.rand() % 19;
    let free = 0;
    for (let y = c; y < c + 5; y++) {
      for (let x = b; x < b + 5; x++) {
        if (me.castle.weaponGrid[x * GRID_COLS + y]! >= RUIN_BASE && isFreeTile(w, me, x, y)) free++;
      }
    }
    if (free === 25) return left > 0 ? { b: b + 1, c: c + 1 } : undefined;
  }
  return undefined;
}

export function buyWeapon(w: CpuWorld, p: number, rules: CpuRules): StepResult {
  const me = self(w, p);
  const { castle } = me;
  if (countType(castle, T.SMITHY, false) === 0 && countType(castle, T.MASON, false) === 0) return PASS;
  if (castle.liveWeapons + me.orderedWeapons >= me.weaponCap) return PASS;
  if (rules.buildMinutes * 60 < seconds(w) || restsAtNight(w, rules)) return PASS;
  const id = chooseWeapon(me, rules);
  if (id === LIST_END) return PASS;
  if (me.cash < costOf(id)) return WAIT;
  let site: Site | undefined;
  if (FOOTPRINT[id] === 1) site = weaponPerch(castle);
  else if (FOOTPRINT[id] === 3) site = weaponField(w, me);
  else site = cellsOf(castle).find((cell) => cell.type === T.POWDER_MILL); // the zeppelin starts there
  return site === undefined ? PASS : place(id, site);
}

// ---- walls and towers (0x41c6a0) ----

/** Wall type that may be built, or undefined. */
function wallType(me: CpuCastle, rules: CpuRules): number | undefined {
  if (bit(me.researched, 1) && bit(rules.buildings, T.WALL_BIG - 5)) return T.WALL_BIG;
  return bit(rules.buildings, 0) ? T.WALL_SMALL : undefined;
}

/** Towers are wanted once there are more than t * (t / 2 + 1) walls for t towers. */
function fortificationType(me: CpuCastle, rules: CpuRules): number | undefined {
  const towers = countType(me.castle, T.TOWER_SMALL, true);
  const walls = countType(me.castle, 0, true);
  if (!bit(rules.buildings, T.TOWER_SMALL) || (towers !== 0 && towers * ((towers >> 1) + 1) >= walls)) return wallType(me, rules);
  return bit(me.researched, 1) && !bit(rules.buildings, T.TOWER_BIG) ? T.TOWER_BIG : T.TOWER_SMALL;
}

export function buildWall(w: CpuWorld, p: number, rules: CpuRules): StepResult {
  const me = self(w, p);
  const { castle } = me;
  if (countType(castle, T.MASON, false) === 0) return PASS;
  if (castle.liveBuildings + me.orderedBuildings >= rules.maxBuildings - 1) return PASS;
  if (me.population < wallPopulation(me)) return PASS;
  if (rules.wallMinutes * 60 < seconds(w) || restsAtNight(w, rules)) return PASS;
  const wanted = fortificationType(me, rules);
  if (wanted === undefined) return PASS;
  const found = wallSite(w, p, wanted, seconds(w) <= rules.repairMinutes * 60);
  if (found === undefined) return PASS;
  // A tower spot within five tiles of a wall gets a wall that grows from there; without a wall type the tower stays.
  const type = found.joinsWall ? wallType(me, rules) ?? wanted : wanted;
  return me.cash < costOf(type) ? WAIT : place(type, found);
}

function wallPopulation(me: CpuCastle): number {
  return WALL_POPULATION[personalityOf(me).wallClass]!;
}

// ---- economy buildings (0x41aff0) ----

/** The next economy building, or LIST_END. Keeps `economyStage` up to date. */
function chooseEconomy(me: CpuCastle, rules: CpuRules): number {
  const { castle } = me;
  const list = personalityOf(me).economy;
  const owned = new Map<number, number>();
  for (const { type } of cellsOf(castle)) owned.set(type, (owned.get(type) ?? 0) + 1);
  const mason = countType(castle, T.MASON, false) !== 0;
  const farms = countType(castle, T.FARM, false);
  const wanted = new Map<number, number>();
  for (let read = 1; ; read++) {
    const id = list[read - 1]!;
    if (id === LIST_END) {
      me.economyStage = 0xff;
      return LIST_END;
    }
    const allowed = (mason || id === T.FARM || id === T.MASON)
      && bit(rules.buildings, id)
      && (id !== T.MAGE_TOWER || me.spellsRunning === 0)
      && (id !== T.FARM || farms < rules.maxFarms);
    if (allowed) wanted.set(id, (wanted.get(id) ?? 0) + 1);
    if ((owned.get(id) ?? 0) >= (wanted.get(id) ?? 0)) continue;
    const stage = me.economyStage;
    // Up to two entries behind the last goal the castle keeps that goal instead of the missing building.
    if (read < stage && stage <= read + 2) return list[stage - 1]!;
    if (read !== stage) me.economyStage = read;
    return id;
  }
}

export function buildEconomy(w: CpuWorld, p: number, rules: CpuRules): StepResult {
  const me = self(w, p);
  const { castle } = me;
  if (castle.liveBuildings + me.orderedBuildings >= rules.maxBuildings - 1) return PASS;
  if (rules.buildMinutes * 60 < seconds(w)) return PASS;
  if (seconds(w) === 0) return WAIT;
  if (rules.buildings === 0 || restsAtNight(w, rules)) return PASS;
  const id = chooseEconomy(me, rules);
  if (id === LIST_END) return PASS;
  if (me.cash < costOf(id)) return WAIT;
  const site = economySite(w, p, id);
  if (site === undefined) return PASS;
  me.economyStage = 0;
  return place(id, site, castle.liveBuildings & 3);
}

// ---- research (0x418e80) ----

export function research(w: CpuWorld, p: number, rules: CpuRules): StepResult {
  const me = self(w, p);
  if (countType(me.castle, T.INVENTOR, false) === 0) return PASS;
  if (me.researching !== 0) return WAIT;
  const id = RESEARCH_LISTS[me.researchKind]!
    .find((r) => r === RESEARCH_LIST_END || (bit(rules.research, r - FIRST_RESEARCH) && !bit(me.researched, r - FIRST_RESEARCH)));
  if (id === undefined || id === RESEARCH_LIST_END) return PASS;
  if (me.cash < RESEARCH_COST[id - FIRST_RESEARCH]!) return WAIT;
  return { passed: false, order: { kind: 'research', id } };
}

// ---- spells and the order of the steps (0x415880) ----

/** Durability in percent of the best building of a type; 255 when there is none (0x416270). */
function condition(castle: Castle, type: number): number {
  if (castle.finished[COUNTER_GROUP[type]!] === 0) return 0xff;
  const best = Math.max(0, ...cellsOf(castle).filter((c) => c.type === type).map((c) => c.durability));
  return cdiv(best * 100, FULL_DURABILITY[type]!);
}

/** Mason, palace, or (while it researches) inventor below 30 percent. */
function isBadlyHit(me: CpuCastle): boolean {
  return condition(me.castle, T.MASON) < 30 || condition(me.castle, T.PALACE) < 30
    || (condition(me.castle, T.INVENTOR) < 30 && me.researching !== 0);
}

function threat(target: Castle, weaponClass: number): number {
  let sum = 0;
  for (const weapon of target.weapons) {
    if (weapon && WEAPON_CLASS[weapon.type - FIRST_WEAPON] === weaponClass) sum += WEAPON_THREAT[weapon.type - FIRST_WEAPON]!;
  }
  return sum;
}

/** Cost of the buildings that burn, once per fire (0x4220b0). */
function burningValue(w: CpuWorld, me: CpuCastle): number {
  let sum = 0;
  for (const [x, z] of w.fires) {
    const tile = tileOf(me, x, z);
    if (tile === undefined) continue;
    const index = me.castle.cellGrid[tile[0] * GRID_COLS + tile[1]];
    if (index !== undefined && index < 0xfe) sum += costOf(me.castle.cells[index]!.type);
  }
  return s16(sum);
}

/** Is there a use for a known spell now? The four spells of the queens always have one. */
function isSpellUseful(w: CpuWorld, me: CpuCastle, spell: number): boolean {
  const target = w.castles[me.opponent]!;
  const value = (wanted: (type: number) => boolean): number =>
    cellsOf(target.castle).reduce((sum, { type }) => sum + (wanted(type) ? costOf(type) : 0), 0);
  switch (spell) {
    case 0: case 1: return threat(target.castle, spell) > 4 && isBadlyHit(me);
    case 2: return burningValue(w, me) > 1000;
    case 4: return value((type) => type > 0x11) > 5000;
    case 5: return target.castle.liveWeapons > 3;
    case 8: return value((type) => type <= T.LAST_FORTIFICATION) > 4500;
    case 9: return target.population > 60;
    default: return spell >= 12;
  }
}

/** Starts learning a spell: up to three random ones of the level's twelve, then the one of the castle's queen. */
function learnSpell(w: CpuWorld, me: CpuCastle, rules: CpuRules): void {
  if ((me.spells & 0xf000) !== 0) return;
  const start = (spell: number): void => {
    me.learnTime = 30;
    me.spell = FIRST_SPELL + spell;
  };
  let known = 0;
  for (let i = 0; i < 32; i++) known += Number(bit(me.spells, i));
  const queen = me.researchKind + 12;
  if (known < 4 && (rules.spells & 0xfff) !== me.spells) {
    // The game would draw forever if nothing were left to learn.
    if ((rules.spells & ~me.spells & 0xfff) === 0) return;
    let spell: number;
    do spell = w.rand() % 12; while (!bit(rules.spells, spell) || bit(me.spells, spell));
    start(spell);
  } else if (bit(rules.spells, queen)) {
    start(queen);
  }
}

/** Casts the last useful spell of the list, else starts to learn one. The orders of the castle wait after a cast only. */
function planSpell(w: CpuWorld, p: number, rules: CpuRules): CpuOrder | undefined {
  const me = self(w, p);
  const now = seconds(w);
  if (countType(me.castle, T.MAGE_TOWER, false) === 0 || me.learnTime !== 0 || me.alarm !== 0) return undefined;
  if (rules.spellMinutes * 60 > now || rules.spellStart * 10 >= now) return undefined;
  const needed = me.spell === 0 ? SPELL_CHARGE_NONE : SPELL_CHARGE[me.spell - FIRST_SPELL]!;
  if (needed > me.charge) return undefined;
  let cast: number | undefined;
  for (let spell = 0; spell < 16; spell++) {
    const affordable = cdiv((me.level + 20) * SPELL_COST[spell]!, 20) <= me.cash;
    if (bit(me.spells, spell) && affordable && isSpellUseful(w, me, spell)) cast = spell;
  }
  if (cast === undefined) {
    learnSpell(w, me, rules);
    return undefined;
  }
  me.charge = 0;
  me.spell = FIRST_SPELL + cast;
  return { kind: 'spell', id: me.spell, target: me.opponent, rolls: Array.from({ length: 25 }, () => w.rand()) };
}

export type StepName = 'weapon' | 'economy' | 'wall' | 'research';
const STEPS = { weapon: buyWeapon, economy: buildEconomy, wall: buildWall, research } as const;

/** Order of the steps by the fullest pot; the first pot wins ties. */
export function stepOrder(pots: CpuCastle['pots']): readonly StepName[] {
  const { weapons, economy, walls, research: science } = pots;
  let best = Math.max(-500000, weapons);
  let order: readonly StepName[] = ['weapon', 'wall', 'economy', 'research'];
  if (economy > best) { best = economy; order = ['economy', 'weapon', 'wall', 'research']; }
  if (walls > best) { best = walls; order = ['wall', 'economy', 'weapon', 'research']; }
  if (science > best) order = ['research', 'wall', 'economy', 'weapon'];
  return order;
}

/** One turn of the planner: at most one order (0x415880). */
export function planTurn(w: CpuWorld, p: number, rules: CpuRules): CpuOrder | undefined {
  const spell = planSpell(w, p, rules);
  if (spell !== undefined) return spell;
  for (const name of stepOrder(self(w, p).pots)) {
    const result = STEPS[name](w, p, rules);
    if (!result.passed) return result.order;
  }
  return undefined;
}

// ---- repair (0x419af0) ----

/** Price of a cell's repair: the weapon's price for a platform, since platforms cost nothing. */
function repairCost(castle: Castle, cell: CastleCell): number {
  if (cell.type <= T.PALACE) return costOf(cell.type);
  return costOf(castle.weapons[castle.weaponGrid[cell.b * GRID_COLS + cell.c]!]?.type ?? T.CRATER);
}

function repairScore(w: CpuWorld, me: CpuCastle, cell: CastleCell, price: number): number {
  const { castle } = me;
  const { type } = cell;
  const tile = cell.b * GRID_COLS + cell.c;
  const armed = castle.weaponGrid[tile]! < RUIN_BASE;
  // The score is a byte in the game and wraps after every factor.
  let score = Math.min(0xf0, price >> 5);
  if (me.marks[tile] !== 0) score = (score + 5) & 0xff;
  if (armed) score = (score + 10) & 0xff;
  if (w.weaponsDecide && !armed) score = 0;
  if (type === T.PALACE) score = (score * 2) & 0xff;
  if (type === T.FARM) score = (score * 3) & 0xff;
  if (type === T.MASON) score = (score * 5) & 0xff;
  const common = type <= T.LAST_FORTIFICATION || countType(castle, type, true) > 1;
  return common && type !== T.FARM ? cdiv(score * 2, 3) : score;
}

/** Orders one repair and takes its price from the cash and the pots. */
export function repairCastle(w: CpuWorld, p: number, rules: CpuRules): CpuOrder | undefined {
  const me = self(w, p);
  const { castle } = me;
  const budget = cdiv(me.cash * personalityOf(me).repairPercent, 100);
  if (budget === 0 || countType(castle, T.MASON, false) === 0) return undefined;
  if (seconds(w) > rules.repairMinutes * 60 || restsAtNight(w, rules)) return undefined;
  let best = 0, gold = 0;
  let index: number | undefined;
  for (const i of castle.cellOrder) {
    const cell = castle.cells[i]!;
    const { type } = cell;
    const missing = 100 - cdiv(cell.durability * 100, FULL_DURABILITY[type]!);
    if (cell.flags >> 14 === 0 && missing > 0 && type <= 0x22) {
      const price = s16(cdiv(repairCost(castle, cell) * 75 * missing, 10000));
      const score = repairScore(w, me, cell, price);
      if (score > best) {
        best = score;
        gold = price;
        index = i;
      }
    }
    if (type === T.CRATER) break; // cells behind a lava crater in the list are never looked at
  }
  if (index === undefined) return undefined;
  const cell = castle.cells[index]!;
  const cost = repairCost(castle, cell);
  if (cost === 0) return undefined; // the game would divide by zero
  if (gold > budget) gold = s16(budget);
  const full = FULL_DURABILITY[cell.type]!;
  let points = cdiv(gold * full * 100, cost * 75) & 0xff;
  if (full - cell.durability <= points + 1) points = full - cell.durability;
  if (points < 1) return undefined;
  const share = cdiv(gold, 7) * 2;
  me.cash -= gold;
  me.pots.walls -= share;
  me.pots.economy -= share;
  me.pots.research -= share;
  me.pots.weapons -= gold - 3 * share;
  return { kind: 'repair', cell: index, points, gold };
}

// ---- tax and alarm (0x418130) ----

const FULL_PALACE = FULL_DURABILITY[T.PALACE]!;

/**
 * Sets the tax rate and the alarm level. Level 1 (first two minutes only): palace below 75 percent, or fewer than
 * four farms and no gold for one. Level 2: fewer than three farms, no gold for one and the palace below 80 percent.
 */
export function upkeep(w: CpuWorld, p: number): void {
  const me = self(w, p);
  const { castle } = me;
  const farms = countType(castle, T.FARM, false);
  const perFarm = farms === 0 ? 0 : cdiv(me.population, farms) & 0xff;
  me.taxRate = perFarm < 10 ? 30 : 40;
  const allFarms = countType(castle, T.FARM, true);
  const poor = me.cash < costOf(T.FARM);
  const palace = cdiv((castle.cells[me.palaceCell]?.durability ?? 0) * 100, FULL_PALACE) & 0xff;
  me.alarm = 0;
  if (((allFarms < 4 && poor) || palace < 75) && seconds(w) < 120) me.alarm = 1;
  if (allFarms < 3 && poor && palace < 80) me.alarm = 2;
}

/** Blast damage to a cell: twice as much for the palace of a CPU castle at alarm level 2 (0x404385). */
export function blastDamage(me: Pick<CpuCastle, 'level' | 'alarm'>, type: number, damage: number): number {
  return me.level !== 0 && me.alarm === 2 && type === T.PALACE ? damage * 2 : damage;
}

// ---- income (0x418fc0) ----

/** At most this many research entries count for the income. */
const RESEARCH_LOOKED_AT = 4;

/** What the income split of income.ts asks about the castle. */
export function incomeGates(me: CpuCastle, rules: CpuRules): IncomeGates {
  const { castle } = me;
  let looked = 0, known = 0;
  for (const id of RESEARCH_LISTS[me.researchKind]!) {
    if (id === RESEARCH_LIST_END || looked === RESEARCH_LOOKED_AT) break;
    if (!bit(rules.research, id - FIRST_RESEARCH)) continue;
    looked += 1;
    if (bit(me.researched, id - FIRST_RESEARCH)) known += 1;
  }
  return {
    erfinder: countType(castle, T.INVENTOR, true),
    letterMaskSatisfied: (rules.research & me.researched) === rules.research,
    schatzkammer: countType(castle, T.TREASURY, true),
    buildOrderDone: chooseWeapon(me, rules) === LIST_END,
    bauernhaus: countType(castle, T.FARM, true),
    featureBit: bit(rules.buildings, T.FARM),
    shortValue: me.population,
    steinmetz: countType(castle, T.MASON, true),
    // After the last building the stage is 0xff, which the game reads as the byte before the list: never the end.
    stageDone: personalityOf(me).economy[me.economyStage] === LIST_END,
    counterThreshold: me.weaponCap <= castle.liveWeapons + me.orderedWeapons,
    letterCount: known,
  };
}

// ---- timing (0x415449, 0x4156c0) ----

/** What a CPU castle does in this tick: the planner (then upkeep), or repair (then income). */
export function dueSteps(tick: number, p: number, level: number): { plan: boolean; repair: boolean } {
  const [plan, repair] = PERIODS[level] ?? [0, 0];
  return {
    plan: plan > 0 && tick % (plan * 16) === 2 * p + 1,
    repair: repair > 0 && tick % (repair * 16) === 2 * p,
  };
}
