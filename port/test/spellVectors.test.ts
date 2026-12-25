import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import { GRID_COLS } from '../src/removal.js';
import { readShotTables } from '../src/shotPhysics.js';
import { newMagician, newWeather, startSpell, type SpellId, type SpellPlayer } from '../src/spells.js';
import { giveOrder } from '../src/sim/orders.js';
import { tickSim } from '../src/sim/sim.js';
import { isBall, type Sim, type SimCastle } from '../src/sim/state.js';
import { digest, replayHits, scene, standing, type Cells, type Hits, type Layout } from './castleScene.js';

// All 13 spells from the order to the end: the original queue 0x4079a0 and frame pass 0x414010 run in an emulator on two to four
// castles (tools_src/spell_vectors.py) against tickSim, with the same orders.
const root = fileURLToPath(new URL('../../../', import.meta.url)); // dist/test/ -> repository root
type Changes = [tick: number, value: number][];
interface Golden extends Layout {
  /** Spell, then gold, reserved gold, gold spent on magic and the four pots of a computer castle after the start. */
  pots: number[][];
  craters: Hits[];
  matches: {
    setup: { seed: number; teams: number[]; queens: number[]; people: number; wind?: [number, number, number] };
    terrain: number; cells: Cells;
    orders: [tick: number, kind: string, owner: number, ...args: number[]][];
    /** Gold, reserved gold and people of each castle, then the random numbers: the ticks on which they change. */
    money: Changes[];
    states: string[]; left: number[];
  }[];
}
const golden = JSON.parse(readFileSync(`${root}tools_src/golden/spells.json`, 'utf8')) as Golden;
const exe = `${root}extracted/exe/Ballerburg.exe`;

const FIELDS: Record<string, readonly string[]> = {
  fire: ['slot'], aim: ['slot', 'heading', 'elevation', 'power'], build: ['type', 'b', 'c', 'turn'], repair: ['cell'],
  demolish: ['cell'], dismiss: ['slot'], research: ['id'], tax: ['tax'], cast: ['spell', 'target'],
};
const NORMAL_SKY = 2;
/** How often the effects that need two things at once came up in all matches. */
const seen = { shield: 0, rainOnFire: 0, stormBalls: 0, towerLost: 0 };

/** Gives an order as the tool gave it to the original. */
function give(sim: Sim, kind: string, owner: number, args: number[]): unknown {
  const { magician } = sim.magic.players[owner]!;
  if (kind === 'rested') {
    magician.rest = 0xff;
  } else if (kind === 'learn') {
    magician.known &= ~(1 << (args[0]! - 0x6e));
    Object.assign(magician, { spell: args[0], research: 30 });
  } else {
    return giveOrder(sim, owner, { k: kind, ...Object.fromEntries(FIELDS[kind]!.map((name, i) => [name, args[i]])) });
  }
  return undefined;
}

const castleState = (c: SimCastle): unknown => [
  c.cellOrder.map((i) => {
    const cell = c.cells[i]!;
    return [i, cell.b * GRID_COLS + cell.c, cell.type, cell.flags >> 14 & 3, cell.construction?.ticksLeft ?? 0, cell.durability];
  }),
  c.weaponOrder.map((i) => {
    const w = c.weapons[i]!;
    return [i, w.b * GRID_COLS + w.c, w.type, w.state, w.countdown, w.heading, w.elevation, w.power];
  }),
  [...c.finished], [...c.building], [c.liveBuildings, c.liveWeapons, c.research, c.researching],
];
const stateOf = (sim: Sim, tick: number): unknown => {
  const { players, weather: w } = sim.magic;
  return [
    ...sim.castles.map(castleState),
    sim.actions.filter((a) => isBall(a) && a.start <= tick).map((a) => isBall(a) && a.ball.pos),
    sim.fires.map((f) => [f.kind, f.left, f.x, f.z]),
    ...players.map((p, i) => [
      p.magician.rest, p.magician.research, p.magician.spell, p.magician.known, p.activeSpells, p.shield, p.sand, p.ice,
      sim.castles[i]!.income, p.magicSpent,
    ]),
    [w.rain, w.fogCount, w.fog ? 1 : 0, w.storms, w.sky, ...w.wind],
  ];
};
const moneyOf = (sim: Sim): number[] => [
  ...sim.castles.flatMap(({ wealth }) => [wealth.gold, wealth.account, wealth.people]), sim.rng.word,
];

for (const [n, g] of golden.matches.entries()) {
  const { teams, queens, people, seed, wind } = g.setup;
  test(`match ${n}, ${teams.length} castles: every tick with spells equals the original`, { skip: !existsSync(exe) }, () => {
    const layout = { ...golden, castles: golden.castles.slice(0, teams.length) };
    const sim = scene(layout, readShotTables(readFileSync(exe)), g.terrain, g.cells, wind);
    sim.rng = new Lcg(seed);
    sim.clock = 0;
    Object.assign(sim.magic.weather, newWeather(NORMAL_SKY));
    // The emulator has the same range table entry for every weapon.
    for (let type = 0x22; type < 0x36; type++) sim.ranges.set(type, { power: 99, drift: 0 });
    for (const [i, castle] of sim.castles.entries()) {
      const income = 40 + 21 * i;
      Object.assign(castle, { income, tax: 30, weaponCap: 12, team: teams[i] });
      Object.assign(castle.wealth, { gold: 60000, people, peopleRoom: 50 });
      Object.assign(sim.magic.players[i]!, { queen: queens[i], baseIncomeRate: income });
      sim.magic.players[i]!.origin.y = castle.ground;
      sim.magic.players[i]!.magician.known = 0x37f | (1 << (12 + queens[i]!));
      for (const w of castle.weapons) if (w) Object.assign(w, { heading: 0, wantHeading: 0, elevation: 5, wantElevation: 5, power: 0 });
    }
    const money = g.money.map((changes) => ({ value: NaN, todo: [...changes] }));
    const orders = [...g.orders];
    for (const [tick, want] of g.states.entries()) {
      if (orders[0]?.[0] === tick) {
        const [, kind, owner, ...args] = orders.shift()!;
        const refused = kind === 'repair' && args[1] === 0 ? 'gold' : undefined;
        assert.equal(give(sim, kind, owner, args), refused, `match ${n}, tick ${tick}: ${kind} ${owner} ${args.join()}`);
      }
      const fires = sim.fires.length;
      const before = sim.events.length;
      tickSim(sim);
      for (const e of sim.events.slice(before)) {
        if (e.kind === 'landed' && e.end === 'shield') seen.shield += 1;
        if (e.kind === 'extinguish' && sim.fires.length < fires) seen.rainOnFire += 1;
        if (e.kind === 'removal' && e.what.kind === 'cell' && e.what.type === 0x1b && sim.magic.players[e.what.owner]!.activeSpells > 0) seen.towerLost += 1;
        if (e.kind === 'ball' && sim.magic.weather.storms > 0) seen.stormBalls += 1;
      }
      const state = stateOf(sim, tick);
      const shown = process.env.SPELL_STATE ? JSON.stringify(state) : 'the state';
      for (const [k, value] of moneyOf(sim).entries()) {
        const row = money[k]!;
        if (row.todo[0]?.[0] === tick) row.value = row.todo.shift()![1];
        const name = k === 3 * teams.length ? 'random numbers' : `${['gold', 'reserved', 'people'][k % 3]} ${Math.floor(k / 3)}`;
        assert.equal(value, row.value, `match ${n}, tick ${tick}: ${name}${process.env.SPELL_STATE ? `: ${shown}` : ''}`);
      }
      assert.equal(digest(state).slice(0, 8), want, `match ${n}, tick ${tick}: ${shown}`);
    }
    assert.equal(orders.length, 0);
    assert.deepEqual(standing(layout, sim), g.left);
  });
}

test('the matches hold shots at shields, rain on fires, shots in a storm and casters without a tower', { skip: !existsSync(exe) }, () => {
  for (const [what, times] of Object.entries(seen)) assert.ok(times > 0, what);
});

test('a shot stops at a lava crater and damages it, as in the original', { skip: !existsSync(exe) }, () => {
  for (const shots of golden.craters) replayHits(golden, readShotTables(readFileSync(exe)), shots);
});

test('a computer castle pays every spell from the same pots as the original', () => {
  for (const [id, ...want] of golden.pots) {
    const side = (): SpellPlayer => ({
      team: 0, queen: 0, inPlay: true, cpu: true, cash: 5000, account: 5000, pots: [5000, 5000, 5000, 5000], magicSpent: 0, people: 10,
      losses: 0, incomeRate: 0, baseIncomeRate: 0, shield: 0, sand: 0, ice: 0, activeSpells: 0, magician: newMagician(),
      origin: { x: 0, z: 0, y: 0, facing: 0 },
    });
    // Nobody is hostile here: the queen spells only pay.
    const players = [side(), side()];
    startSpell({ world: { castles: [], clock: 0 } as never, players, weather: newWeather() }, {
      id: id as SpellId, caster: 0, target: 1, start: 0, end: 1, word: 0, bytes: new Uint8Array(24), struck: [], plague: { acc: 0, interval: 0 },
    });
    const { cash, account, magicSpent, pots } = players[0]!;
    assert.deepEqual([cash, account, magicSpent, ...pots], want, `spell ${id}`);
  }
});
