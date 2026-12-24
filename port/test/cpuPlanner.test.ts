import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import {
  blastDamage, buildEconomy, buildWall, buyWeapon, chooseWeapon, dueSteps, planTurn, repairCastle, research, stepOrder,
  upkeep, type CpuOrder, type StepResult,
} from '../src/cpuPlanner.js';
import type { CpuCastle, CpuRules, CpuWorld } from '../src/cpuPlannerState.js';
import {
  COUNTER_GROUP, RUIN_BASE, emptyCastle, footprintTiles, isUnderConstruction, type Castle,
} from '../src/removal.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

type Op = 'plan' | 'weapon' | 'item' | 'wall' | 'economy' | 'research' | 'repair' | 'upkeep';
interface GoldenCastle {
  cells: [index: number, type: number, b: number, c: number, flags: number, durability: number][];
  palace: number;
  weapons: [slot: number, type: number, b: number, c: number][];
  ruins: [index: number, type: number, b: number, c: number][];
  reserved: number[];
  marks: [tile: number, value: number][];
  rotation: number;
  origin: [number, number];
  box: [number, number, number, number];
}
interface Vector {
  op: Op;
  p: number;
  castles: number[];
  seed: number;
  tick: number;
  night: number;
  chapter: number;
  mission: number;
  freeMode: number;
  rules: number[];
  fires: [number, number][];
  /** One row per castle; other castles than `p` only where the original looks at them (op "plan"). */
  input: (number[] | null)[];
  state: (number[] | null)[];
  want: { order: number[] | null; seed: number; state: Record<string, number>; ret?: number };
}
interface Golden { fields: Record<'input' | 'state' | 'rules', string[]>; castles: GoldenCastle[]; vectors: Vector[] }
const golden: Golden = JSON.parse(readFileSync(`${root}tools_src/golden/cpu_planner.json`, 'utf8'));

const named = (names: string[], row: number[]): Record<string, number> =>
  Object.fromEntries(names.map((name, i) => [name, row[i]!]));

function buildCastle(g: GoldenCastle): Castle {
  const castle = emptyCastle();
  for (const t of g.reserved) castle.cellGrid[t] = 0xfe;
  for (const [i, type, b, c, flags, durability] of g.cells) {
    const cell = { type, b, c, flags, durability };
    castle.cells[i] = cell;
    castle.cellOrder.push(i);
    (isUnderConstruction(cell) ? castle.building : castle.finished)[COUNTER_GROUP[type]!]! += 1;
    for (const t of footprintTiles(type, b, c)) castle.cellGrid[t] = i;
    if (type <= 0x1d && type !== 0x10 && type !== 0x11) castle.liveBuildings++;
  }
  for (const [i, type, b, c] of g.weapons) {
    castle.weapons[i] = { type, b, c };
    castle.liveWeapons++;
    if (type < 0x34) for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = i;
  }
  for (const [i, type, b, c] of g.ruins) {
    castle.ruins[i] = { type, b, c, flags: 0 };
    castle.ruinOrder.push(i);
    for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = RUIN_BASE + i;
  }
  return castle;
}

function buildCpu(v: Vector, q: number): CpuCastle {
  const g = golden.castles[v.castles[q]!]!;
  const i = named(golden.fields.input, v.input[q] ?? v.input[v.p]!) as Record<string, number>;
  const s = named(golden.fields.state, v.state[q] ?? v.state[v.p]!);
  const marks = new Uint8Array(32 * 24);
  for (const [tile, value] of g.marks) marks[tile] = value;
  return {
    ...(i as unknown as CpuCastle),
    castle: buildCastle(g),
    cash: s.cash!,
    pots: { weapons: s.weapons!, economy: s.economy!, walls: s.walls!, research: s.research! },
    learnTime: s.learnTime!, spell: s.spell!, economyStage: s.economyStage!, taxRate: s.taxRate!, alarm: s.alarm!,
    charge: s.charge!,
    palaceCell: g.cells[g.palace]![0], rotation: g.rotation, origin: g.origin, box: g.box, marks,
  };
}

/** The game's LCG with its state visible, to compare how many numbers were drawn. */
class Rand extends Lcg {
  state: number;
  constructor(seed: number) { super(seed); this.state = seed >>> 0; }
  override next(): number {
    this.state = (Math.imul(this.state, 0x343fd) + 0x269ec3) >>> 0;
    return super.next();
  }
}

/** The arguments of the original's order functions. */
function encode(order: CpuOrder | undefined): number[] | null {
  if (order === undefined) return null;
  if (order.kind === 'place') return [0x406730, order.type, order.b, order.c, order.facing];
  if (order.kind === 'research') return [0x4072d0, order.id];
  if (order.kind === 'spell') return [0x4071c0, order.target, order.id, 1];
  return [0x406af0, order.cell, order.points];
}

const stateOf = (me: CpuCastle): Record<string, number> => ({
  cash: me.cash, ...me.pots, learnTime: me.learnTime, spell: me.spell, economyStage: me.economyStage,
  taxRate: me.taxRate, alarm: me.alarm, charge: me.charge,
});

function replay(v: Vector): Vector['want'] {
  const rng = new Rand(v.seed);
  const castles = v.castles.map((_, q) => buildCpu(v, q));
  const special = (v.chapter === 5 && v.mission > 8) || v.chapter === 7 || v.chapter === 8;
  const w: CpuWorld = {
    castles, tick: v.tick, night: v.night === 1, fires: v.fires, weaponsDecide: v.freeMode === 0 && special,
    rand: () => rng.next(),
  };
  const r = named(golden.fields.rules, v.rules);
  const rules = { ...r, nightWork: r.nightWork === 1 } as unknown as CpuRules;
  const me = castles[v.p]!;
  const before = stateOf(me);
  let order: CpuOrder | undefined;
  let ret: number | undefined;
  const step = (result: StepResult): void => {
    order = result.order;
    ret = Number(result.passed);
  };
  switch (v.op) {
    case 'plan': order = planTurn(w, v.p, rules); break;
    case 'weapon': step(buyWeapon(w, v.p, rules)); break;
    case 'item': ret = chooseWeapon(me, rules); break;
    case 'wall': step(buildWall(w, v.p, rules)); break;
    case 'economy': step(buildEconomy(w, v.p, rules)); break;
    case 'research': step(research(w, v.p, rules)); break;
    case 'repair': order = repairCastle(w, v.p, rules); break;
    case 'upkeep': upkeep(w, v.p); break;
  }
  const state = Object.fromEntries(Object.entries(stateOf(me)).filter(([k, value]) => value !== before[k]));
  return { order: encode(order), seed: rng.state, state, ...(ret === undefined ? {} : { ret }) };
}

for (const op of ['item', 'weapon', 'wall', 'economy', 'research', 'plan', 'repair', 'upkeep'] as const) {
  test(`${op}: every decision equals the original code`, () => {
    const vectors = golden.vectors.filter((v) => v.op === op);
    assert.ok(vectors.length >= 60);
    vectors.forEach((v, i) => assert.deepEqual(replay(v), v.want, `${op} vector ${i}`));
  });
}

test('the fullest pot decides the order of the steps', () => {
  assert.equal(stepOrder({ weapons: 5, economy: 5, walls: 5, research: 5 })[0], 'weapon');
  assert.equal(stepOrder({ weapons: 5, economy: 6, walls: 6, research: 6 })[0], 'economy');
  assert.equal(stepOrder({ weapons: 5, economy: 6, walls: 7, research: 7 })[0], 'wall');
  assert.equal(stepOrder({ weapons: 5, economy: 6, walls: 7, research: 8 })[0], 'research');
});

test('blast damage counts twice for the palace of a CPU castle at alarm level 2 only', () => {
  const v = golden.vectors[0]!;
  const me = { ...buildCpu(v, 0), level: 3, alarm: 2 };
  assert.equal(blastDamage(me, 29, 7), 14);
  assert.equal(blastDamage(me, 28, 7), 7);
  assert.equal(blastDamage({ ...me, alarm: 1 }, 29, 7), 7);
  assert.equal(blastDamage({ ...me, level: 0 }, 29, 7), 7);
});

test('level 1 plans every 8 seconds and level 10 every second, each castle in its own tick', () => {
  const plans = (level: number, p: number): number[] =>
    Array.from({ length: 256 }, (_, t) => t).filter((t) => dueSteps(t, p, level).plan);
  assert.deepEqual(plans(1, 0), [1, 129]);
  assert.equal(plans(10, 2).length, 16);
  assert.equal(plans(10, 2)[0], 5);
  assert.equal(plans(0, 0).length, 0);
  assert.equal(dueSteps(80, 0, 10).repair, true);
});
