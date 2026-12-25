import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { applyIncome } from '../src/income.js';
import type { CpuCastle } from '../src/cpuPlannerState.js';
import { incomeGates } from '../src/cpuPlanner.js';
import {
  NO_TARGET, LIST_LENGTH, assignTargets, chooseOpponent, compassTo, forgetTarget, isCellRef, isTarget, rateTarget, walkTargets,
  type AimingWeapon, type TargetCastle, type TargetEntry, type TargetMemory, type TargetRules, type TargetWorld,
} from '../src/cpuTargets.js';
import {
  COUNTER_GROUP, RUIN_BASE, emptyCastle, footprintTiles, isUnderConstruction, type Castle,
} from '../src/removal.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

type Op = 'choose' | 'walk' | 'rate' | 'assign' | 'gone' | 'split';
interface GoldenCastle {
  cells: [index: number, type: number, b: number, c: number, flags: number, durability: number][];
  palace: number;
  weapons: [slot: number, type: number, b: number, c: number][];
  ruins: [index: number, type: number, b: number, c: number][];
  reserved: number[];
  rotation: number;
  origin: [number, number];
  box: [number, number, number, number];
}
type Row = [ref: number, score: number, count: number];
interface Vector {
  op: Op;
  p: number;
  q: number;
  cell: number;
  castles: number[];
  tick: number;
  chapter: number;
  freeMode: number;
  input: number[][];
  state: number[][];
  rules: number[];
  extra: {
    human: number; attack: number; enemies: number; chooseMinutes: number; goals: number[]; teams: number[];
    defeated: number[]; samples: number[]; unassigned: number[];
  };
  list: Row[];
  cursor: number;
  aims?: [target: number, last: number][];
  want: {
    opponent?: number; enemies?: number; list?: Row[]; cursor?: number; aims?: (readonly [number, number, number?, number?])[];
    unassigned?: number; cash?: number; weapons?: number; economy?: number; walls?: number; research?: number;
  };
}
interface Golden { fields: Record<'input' | 'state' | 'rules', string[]>; castles: GoldenCastle[]; vectors: Vector[] }
const golden: Golden = JSON.parse(readFileSync(`${root}tools_src/golden/cpu_targets.json`, 'utf8'));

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
  }
  for (const [i, type, b, c] of g.weapons) {
    castle.weapons[i] = { type, b, c };
    if (type !== 0x35) castle.liveWeapons++;
    if (type < 0x34) for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = i;
  }
  for (const [i, type, b, c] of g.ruins) for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = RUIN_BASE + i;
  return castle;
}

function buildCpu(v: Vector, q: number): CpuCastle {
  const g = golden.castles[v.castles[q]!]!;
  const s = named(golden.fields.state, v.state[q]!);
  return {
    ...(named(golden.fields.input, v.input[q]!) as unknown as CpuCastle),
    castle: buildCastle(g),
    cash: s.cash!,
    pots: { weapons: s.weapons!, economy: s.economy!, walls: s.walls!, research: s.research! },
    economyStage: s.economyStage!,
    palaceCell: g.cells[g.palace]![0], rotation: g.rotation, origin: g.origin, box: g.box,
  };
}

const memory = (rows: Row[], cursor: number): TargetMemory => ({
  list: Array.from({ length: LIST_LENGTH }, (_, i): TargetEntry => {
    const [ref, score, count] = rows[i] ?? [NO_TARGET, 0, 0];
    return { ref, score, count };
  }),
  cursor,
});

function rows({ list }: TargetMemory): Row[] {
  const out = list.map(({ ref, score, count }): Row => [ref, score, count]);
  while (out.length > 0 && out.at(-1)!.join() === `${NO_TARGET},0,0`) out.pop();
  return out;
}

function replay(v: Vector): Vector['want'] {
  const { p, q, op } = v;
  const castles = v.castles.map((_, i): TargetCastle => {
    const weapons: AimingWeapon[] = [];
    const list = golden.castles[v.castles[i]!]!.weapons;
    for (const [slot, type] of list) {
      const [target, lastTarget] = i === p && v.aims ? v.aims[slot]! : [NO_TARGET, NO_TARGET];
      weapons[slot] = { type, target, lastTarget };
    }
    const targets = i === p ? memory(v.list, v.cursor) : memory([], 0xff);
    return { ...buildCpu(v, i), targets, weapons, weaponOrder: list.map(([slot]) => slot), oldWeapons: Array.from({ length: 13 }, () => ({ type: 0, next: 0xff })) };
  });
  const w: TargetWorld = { castles, tick: v.tick, night: false, fires: [], weaponsDecide: false, rand: () => 0 };
  const cpuRules = named(golden.fields.rules, v.rules);
  const { human, attack, enemies, chooseMinutes, goals, teams, defeated, samples, unassigned } = v.extra;
  const rules: TargetRules = {
    attack, enemies, chooseMinutes, repairMinutes: cpuRules.repairMinutes!,
    ...(v.chapter <= 4 && { mission: { human, keep: goals[human]! } }),
    action: v.chapter >= 7 && v.freeMode === 0,
  };
  const me = castles[p]!;
  const { targets, weapons, weaponOrder } = me;
  switch (op) {
    case 'choose':
      chooseOpponent(w, p, rules, castles.map((_, i) => ({ strength: samples[i]!, team: teams[i]!, defeated: defeated[i] !== 0 })));
      return { opponent: me.opponent, enemies: me.enemies };
    case 'split': {
      const { weapons: a, walls, research, economy } = me.pots;
      const gates = incomeGates(me, cpuRules as unknown as Parameters<typeof incomeGates>[1]);
      const next = applyIncome({ base: unassigned[p]!, cash: me.cash, pots: [a, walls, research, economy] }, me.personality, gates);
      return {
        unassigned: next.base, cash: next.cash, weapons: next.pots[0], walls: next.pots[1], research: next.pots[2],
        economy: next.pots[3],
      };
    }
    case 'walk': walkTargets(w, p, rules); break;
    case 'rate': rateTarget(w, p, q, v.cell, rules); break;
    case 'gone': forgetTarget(castles.map((c) => c.targets), q, v.cell, castles[q]!.castle.cellOrder[0]!); break;
    case 'assign': assignTargets(w, p, rules); break;
  }
  return {
    list: rows(targets),
    cursor: targets.cursor,
    ...(op === 'assign' && { aims: weaponOrder.map((slot): [number, number] => [slot, weapons[slot]!.target]) }),
  };
}

/** The original also stores the target's world position; the port reads it from the cell. */
const withoutPoints = (want: Vector['want']): Vector['want'] =>
  (want.aims ? { ...want, aims: want.aims.map(([slot, ref]): [number, number] => [slot, ref]) } : want);

for (const op of ['choose', 'walk', 'rate', 'assign', 'gone', 'split'] as const) {
  test(`target choice equals the original: ${op}`, () => {
    const vectors = golden.vectors.filter((v) => v.op === op);
    assert.ok(vectors.length >= 40);
    let bad = 0;
    let first: unknown;
    for (const v of vectors) {
      try {
        assert.deepEqual(replay(v), withoutPoints(v.want));
      } catch (e) {
        bad += 1;
        first ??= e;
      }
    }
    if (bad > 0) console.log(`${op}: ${bad} of ${vectors.length} differ`);
    if (first !== undefined) throw first;
  });
}

test('some weapons get a cell, some a zeppelin and some nothing', () => {
  const refs = golden.vectors.flatMap((v) => (v.op === 'assign' ? v.want.aims!.map(([, ref]) => ref) : []));
  assert.ok(refs.some((ref) => !isTarget(ref)));
  assert.ok(refs.some((ref) => isTarget(ref) && isCellRef(ref)));
  assert.ok(refs.some((ref) => isTarget(ref) && !isCellRef(ref)));
});

test('directions between castles', () => {
  const at = (x: number, z: number): [number, number, number, number] => [x - 0x1000, x + 0x1000, z - 0xc00, z + 0xc00];
  const places = [[0, 9000], [9000, 9000], [9000, 0], [9000, -9000], [0, -9000], [-9000, -9000], [-9000, 0], [-9000, 9000]] as const;
  assert.deepEqual(places.map(([x, z]) => compassTo(at(x, z), at(0, 0))), [0, 1, 2, 3, 4, 5, 6, 7]);
});
