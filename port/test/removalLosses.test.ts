import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import { NO_GATES, applyIncome } from '../src/income.js';
import { footprintTiles, removeCell, type Castle, type RemovalEvent } from '../src/removal.js';
import { WALL_SHAPES, WALL_SHAPE_TABLE_VA, reshapeWalls } from '../src/walls.js';
import { buildCastle, world, type GoldenCastle } from './goldenCastle.js';

// dist/test/ -> repository root
const root = fileURLToPath(new URL('../../../', import.meta.url));

/** Gold, unassigned gold, pots 1..4, uses pots, people, room for people, people lost. */
type GoldenWealth = [number, number, number, number, number, number, number, number, number, number];
type GoldenCell = GoldenCastle['cells'][number];
interface Golden {
  op: ['cell', owner: number, cell: number, keepNoRuin: number] | ['reshape', number, b: number, c: number, once: number];
  attacker: number;
  clock: number;
  statuePlayer: number;
  levelWord: number;
  figures: number;
  castles: (GoldenCastle & { wealth: GoldenWealth; demolished: number[] })[];
  want: {
    events: string[];
    castles: { left: number; changed: GoldenCell[]; wealth: GoldenWealth }[];
    figures: number;
    split: number[];
  };
}
const golden: Golden[] = JSON.parse(readFileSync(`${root}tools_src/golden/removal_losses.json`, 'utf8'));

function build(g: Golden['castles'][number]): Castle {
  const castle = buildCastle(g);
  const [gold, unassigned, p1, p2, p3, p4, usesPots, people, peopleRoom, peopleLost] = g.wealth;
  Object.assign(castle.wealth, {
    gold, account: 0, unassigned, pots: [p1, p2, p3, p4], usesPots: usesPots !== 0, people, peopleRoom, peopleLost,
  });
  for (const i of g.demolished) castle.cells[i]!.demolished = true;
  return castle;
}

function state(castle: Castle, before: GoldenCell[]): Golden['want']['castles'][number] {
  const old = new Set(before.map(String));
  const cells = castle.cellOrder.map((i): GoldenCell => {
    const { type, b, c, flags, durability } = castle.cells[i]!;
    return [i, type, b, c, flags, durability];
  });
  const w = castle.wealth;
  return {
    left: cells.length,
    changed: cells.filter((r) => !old.has(String(r))),
    wealth: [w.gold, w.unassigned, ...w.pots, Number(w.usesPots), w.people, w.peopleRoom, w.peopleLost],
  };
}

const eventText = (e: RemovalEvent): string[] => {
  if (e.kind === 'cell') return [`c${e.owner}:${e.cell}`];
  return e.kind === 'people' ? [`p${e.owner}:${e.lost}`] : [];
};

test('wall shapes, gold and people equal the emulated original code', () => {
  assert.equal(golden.length, 240);
  golden.forEach((g, n) => {
    const w = world({
      castles: g.castles.map(build), statuePlayer: g.statuePlayer, clock: g.clock, attacker: g.attacker,
      figures: g.figures, rng: new Lcg(g.clock),
      ...(g.levelWord >> 14 === 1 && { sharedLossPlayer: g.levelWord & 0x3fff }),
    });
    const [op, owner, x, y] = g.op;
    let events: RemovalEvent[] = [];
    if (op === 'cell') events = removeCell(w, owner, x, y === 0);
    else reshapeWalls(w.castles[owner]!, x, y, g.op[4] === 0);
    // The port reports a cell after its losses, the original function calls run in the other order.
    const got = {
      events: events.flatMap(eventText).sort(),
      castles: w.castles.map((c, i) => state(c, g.castles[i]!.cells)),
      figures: w.figures,
      split: events.flatMap((e) => (e.kind === 'gold' && e.reshare ? [e.owner] : [])),
    };
    assert.deepEqual(got, { ...g.want, events: [...g.want.events].sort() }, `vector ${n}: ${g.op.join(' ')}`);
  });
});

/** Castle 0 with the given (type, b, c) cells, indexed in order. */
function castleOf(...cells: [type: number, b: number, c: number][]): Castle {
  return buildCastle({
    cells: cells.map(([type, b, c], i) => [i, type, b, c, 0, 20]), weapons: [], ruins: [],
    liveBuildings: cells.length, liveWeapons: 0, transporter: 0,
  });
}

test('a wall row closes its ends when the middle piece goes', () => {
  const castle = castleOf([0, 4, 5], [0, 4, 6], [0, 4, 7]);
  for (const c of [5, 6, 7]) reshapeWalls(castle, 4, c);
  const look = (i: number): number[] => [castle.cells[i]!.type, castle.cells[i]!.flags >> 12];
  assert.deepEqual([0, 1, 2].map(look), [[4, 3], [2, 1], [4, 1]]);
  removeCell(world({ castles: [castle] }), 0, 1);
  assert.deepEqual([0, 2].map(look), [[5, 0], [5, 0]]);
});

test('one of two Schatzkammern takes half of the gold above 2000, the last one all of it', () => {
  const castle = castleOf([0x18, 0, 0], [0x18, 5, 5]);
  castle.wealth.gold = 5000;
  const w = world({ castles: [castle] });
  removeCell(w, 0, 0);
  assert.equal(castle.wealth.gold, 3500);
  removeCell(w, 0, 1);
  assert.equal(castle.wealth.gold, 2000);
});

test('one of three farms takes a third of the people', () => {
  const castle = castleOf([0x12, 0, 0], [0x12, 5, 5], [0x12, 10, 10]);
  castle.wealth.people = 30;
  removeCell(world({ castles: [castle] }), 0, 1);
  const { people, peopleRoom, peopleLost } = castle.wealth;
  assert.deepEqual([people, peopleRoom, peopleLost], [20, 20, 10]);
  assert.ok(footprintTiles(0x12, 5, 5).every((t) => castle.cellGrid[t] === 0xff));
});

test('the income split keeps gold plus unassigned gold, so running it once after a removal is enough', () => {
  for (const base of [0, 1999, 2500, 13337, 40000]) {
    const after = applyIncome({ base, cash: 0, pots: [0, 0, 0, 0] }, 1, NO_GATES);
    assert.equal(after.base + after.cash, base);
  }
});

const exe = `${root}extracted/exe/Ballerburg.exe`;
test('wall shape table matches the local EXE', { skip: !existsSync(exe) && 'no game media' }, () => {
  const at = WALL_SHAPE_TABLE_VA - 0x400000;
  assert.deepEqual([...readFileSync(exe).subarray(at, at + 32)], WALL_SHAPES.flat());
});
