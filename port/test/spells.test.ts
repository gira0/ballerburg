import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { world } from './goldenCastle.js';
import { COUNTER_GROUP, GRID_COLS, emptyCastle, footprintTiles, type Castle } from '../src/removal.js';
import {
  Queen, READY, SPELL, SPELLS, SPELL_COST_TABLE_VA, SPELL_DURATION_TABLE_VA, SPELL_RECOVERY_TABLE_VA,
  blockedByRain, castRefusal, castSpell, endSpell, magicianSecond, newMagician, newWeather, runSpell,
  sandGold, shieldStop, shotClass, spellInfo, startSpell, tickSpell,
  type ActiveSpell, type SpellEvent, type SpellId, type SpellPlayer, type SpellWorld,
} from '../src/spells.js';

// dist/test/ -> repository root
const exe = fileURLToPath(new URL('../../../extracted/exe/Ballerburg.exe', import.meta.url));

function addCell(castle: Castle, index: number, type: number, b: number, c: number, durability: number): void {
  castle.cells[index] = { type, b, c, flags: 0, durability };
  castle.cellOrder.push(index);
  for (const t of footprintTiles(type, b, c)) castle.cellGrid[t] = index;
  castle.finished[COUNTER_GROUP[type]!]! += 1;
  if (type <= 0x1d && type !== 0x10 && type !== 0x11) castle.liveBuildings += 1;
}

function addWeapon(castle: Castle, slot: number, type: number, b: number, c: number): void {
  castle.weapons[slot] = { type, b, c };
  for (const t of footprintTiles(type, b, c)) castle.weaponGrid[t] = slot;
  castle.liveWeapons += 1;
}

function player(team: number, queen: number): SpellPlayer {
  return {
    team, queen, inPlay: true, cpu: false, cash: 5000, account: 5000, pots: [2000, 2000, 2000, 2000], magicSpent: 0,
    people: 100, losses: 0, incomeRate: 6, baseIncomeRate: 6, shield: 0, sand: 0, ice: 0, activeSpells: 0,
    magician: { ...newMagician(), known: 0xffff }, origin: { x: 2, z: 3, y: -500, facing: 0 },
  };
}

/** Player 0 casts with queen `queen`; player 1 is an enemy serving another queen. Both have a tower and 10 houses. */
function setup(queen: number = Queen.FOREST): SpellWorld {
  const castles = [emptyCastle(), emptyCastle()];
  for (const castle of castles) {
    addCell(castle, 0, 0x1b, 0, 0, 96);
    castle.finished[COUNTER_GROUP[0x12]!] = 10;
  }
  return {
    world: world({ castles, statuePlayer: -1, clock: 1000 }),
    players: [player(0, queen), player(1, (queen + 1) % 4)],
    weather: newWeather(2),
  };
}

const roll = (byte = 0, word = 0) => ({ word, bytes: new Array<number>(24).fill(byte) });

/** Cast, then run the clock to the end; returns the spell and the events by clock offset from the start. */
function run(w: SpellWorld, id: SpellId, r = roll(), at?: (elapsed: number) => void): {
  spell: ActiveSpell; events: [number, SpellEvent][];
} {
  const spell = castSpell(w, 0, id, 1, r);
  const events: [number, SpellEvent][] = [];
  for (w.world.clock = spell.start; w.world.clock <= spell.end; w.world.clock++) {
    const step = runSpell(w, spell);
    for (const e of step.events) events.push([w.world.clock - spell.start, e]);
    at?.(w.world.clock - spell.start);
    assert.equal(step.done, w.world.clock === spell.end);
  }
  return { spell, events };
}

test('13 spells with their costs, times and targets', () => {
  assert.equal(SPELLS.length, 13);
  assert.deepEqual(SPELLS.map((s) => s.cost), [300, 300, 300, 300, 400, 500, 400, 500, 500, 700, 700, 700, 700]);
  assert.deepEqual(SPELLS.map((s) => s.ticks / 16), [40, 40, 20, 40, 2, 6, 40, 4, 6, 90, 90, 90, 90]);
  assert.deepEqual(SPELLS.map((s) => s.recovery), [100, 100, 60, 90, 120, 150, 90, 150, 120, 200, 200, 200, 200]);
});

test('tables match the local EXE', { skip: !existsSync(exe) && 'no game media' }, () => {
  const bytes = readFileSync(exe);
  const at = (va: number): number => bytes[va - 0x400000]!;
  for (const s of SPELLS) {
    assert.equal(bytes.readInt16LE(SPELL_COST_TABLE_VA - 0x400000 + 2 * s.id), s.cost, s.name);
    assert.equal(16 * at(SPELL_DURATION_TABLE_VA + s.id), s.ticks, s.name);
    assert.equal(at(SPELL_RECOVERY_TABLE_VA + s.id), s.recovery, s.name);
  }
  for (let w = 0x22; w <= 0x35; w++) {
    assert.equal(at(0x535274 + w - 0x22), shotClass(w), `class of 0x${w.toString(16)}`);
    const gun = at(0x53520a + w) === 0 && at(0x5351da + w) !== 0;
    assert.equal(blockedByRain({ ...newWeather(), rain: 1 }, w), gun, `rain 0x${w.toString(16)}`);
  }
});

test('casting: gates, payment, rest', () => {
  const w = setup();
  assert.equal(castRefusal(w, 0, SPELL.MAGIC_SAND, 1), 'wrong queen');
  assert.equal(castRefusal(w, 0, SPELL.LIGHTNING, 0), 'bad target');
  const spell = castSpell(w, 0, SPELL.RAIN, 0, roll());
  assert.equal(spell.start, 1064);
  assert.equal(spell.end, 1064 + 320);
  assert.equal(w.players[0]!.account, 4700);
  assert.equal(castRefusal(w, 0, SPELL.RAIN, 0), 'resting');
  for (let i = 0; i < 60; i++) magicianSecond(w, 0);
  assert.equal(castRefusal(w, 0, SPELL.RAIN, 0), 'resting');
  magicianSecond(w, 0);
  assert.equal(w.players[0]!.magician.rest, READY);
  assert.equal(castRefusal(w, 0, SPELL.RAIN, 0), undefined);
  startSpell(w, spell);
  assert.deepEqual([w.players[0]!.cash, w.players[0]!.account, w.players[0]!.magicSpent], [4700, 5000, 300]);
  w.world.castles[0]!.finished[COUNTER_GROUP[0x1b]!] = 0;
  assert.equal(castRefusal(w, 0, SPELL.RAIN, 0), 'no tower');
});

test('a computer player pays from its pots', () => {
  const w = setup();
  w.players[0]!.cpu = true;
  run(w, SPELL.EARTHQUAKE);
  assert.deepEqual(w.players[0]!.pots, [1750, 1750, 2000, 2000]);
  assert.deepEqual([w.players[0]!.cash, w.players[0]!.account], [4500, 5000]);
});

test('research takes its seconds and teaches the spell', () => {
  const w = setup();
  const m = w.players[0]!.magician;
  Object.assign(m, newMagician(), { spell: SPELL.FOG, research: 30 });
  assert.equal(castRefusal(w, 0, SPELL.RAIN, 0), 'researching');
  for (let i = 0; i < 30; i++) magicianSecond(w, 0);
  for (let i = 0; i < 200; i++) magicianSecond(w, 0);
  assert.equal(castRefusal(w, 0, SPELL.FOG, 0), undefined);
});

for (const [id, value] of [[SPELL.SHIELD, 1], [SPELL.METAL_SHIELD, 2]] as const) {
  test(`${spellInfo(id).name}: the shield stands from start to end`, () => {
    const w = setup();
    run(w, id, roll(), (t) => {
      if (t < spellInfo(id).ticks) assert.equal(w.players[0]!.shield, value);
    });
    assert.equal(w.players[0]!.shield, 0);
    assert.equal(w.players[0]!.activeSpells, 0);
  });
}

test('shields stop one class of shot on their sphere', () => {
  assert.deepEqual(shieldStop(1, 0x22, [0, 0, 0], [3000, 0, 0]), [6000, 0, 0]);
  assert.equal(shieldStop(1, 0x2e, [0, 0, 0], [3000, 0, 0]), undefined);
  assert.notEqual(shieldStop(2, 0x2e, [0, 0, 0], [3000, 0, 0]), undefined);
  assert.equal(shieldStop(3, 0x27, [0, 0, 0], [3000, 0, 0]), undefined);
  assert.equal(shieldStop(1, 0x22, [0, 0, 0], [6000, 0, 0]), undefined);
});

test('Regen: fires go out and guns stop 0x40 ticks after the start', () => {
  const w = setup();
  const { events } = run(w, SPELL.RAIN, roll(), (t) => {
    if (t < 320) assert.equal(blockedByRain(w.weather, 0x2e), t >= 0x40);
  });
  assert.deepEqual(events, [[0x40, { kind: 'extinguish' }]]);
  assert.equal(w.weather.rain, 0);
});

test('Nebel: fog from start to end', () => {
  const w = setup();
  run(w, SPELL.FOG, roll(), (t) => {
    if (t < 640) assert.deepEqual([w.weather.fogCount, w.weather.fog], [1, true]);
  });
  assert.deepEqual([w.weather.fogCount, w.weather.fog], [0, false]);
});

test('Blitz: nothing until the end, then 37 damage under one weapon', () => {
  const w = setup();
  const castle = w.world.castles[1]!;
  addCell(castle, 1, 0, 4, 4, 40);
  addWeapon(castle, 0, 0x2b, 4, 4);
  const { events } = run(w, SPELL.LIGHTNING, roll(), (t) => {
    if (t < 32) assert.equal(castle.cells[1]!.durability, 40);
  });
  assert.equal(castle.cells[1]!.durability, 3);
  assert.equal(castle.weapons[0], undefined);
  assert.deepEqual(events.map(([t, e]) => [t, e.kind]), [[32, 'bolt'], [32, 'weapon']]);
});

test('Blitz removes a weak cell and everything on it', () => {
  const w = setup();
  addCell(w.world.castles[1]!, 1, 0, 4, 4, 20);
  addWeapon(w.world.castles[1]!, 0, 0x2b, 4, 4);
  run(w, SPELL.LIGHTNING);
  assert.equal(w.world.castles[1]!.cells[1], undefined);
  assert.equal(w.world.castles[1]!.weapons[0], undefined);
});

test('Gewitter: up to five bolts of 10 damage at the order\'s ticks', () => {
  const w = setup();
  const castle = w.world.castles[1]!;
  const r = roll();
  r.bytes.splice(0, 5, 5, 6, 7, 0x40 + 8, 0); // the fifth time is 0, which no tick reaches
  const seen: [number, number][] = [];
  run(w, SPELL.THUNDERSTORM, r, (t) => seen.push([t, castle.cells[0]!.durability]));
  const changes = seen.filter(([, d], i) => d !== (seen[i - 1]?.[1] ?? 96));
  assert.deepEqual(changes, [[5, 86], [6, 76], [7, 66], [8, 56]]);
});

test('Sturm: wind from the order, renewed every 64 ticks, calm 2 s before the end', () => {
  const w = setup();
  const winds = new Map<number, [number, number]>();
  run(w, SPELL.STORM, roll(0), (t) => {
    winds.set(t, [...w.weather.wind]);
    if (t < 608) assert.equal(w.weather.sky, 7);
  });
  assert.deepEqual(winds.get(0), [175, 0]);
  assert.deepEqual(winds.get(63), [175, 0]);
  assert.notDeepEqual(winds.get(127), [175, 0]);
  assert.deepEqual(winds.get(608), [0, 0]);
  assert.deepEqual([w.weather.storms, w.weather.sky], [0, 2]);
});

test('Erdbeben: walls and towers lose 6 to 30 at the end, other buildings none', () => {
  const w = setup();
  const castle = w.world.castles[1]!;
  addCell(castle, 1, 0, 4, 4, 40);
  addCell(castle, 2, 0x0c, 6, 6, 8);
  run(w, SPELL.EARTHQUAKE, roll(10, 0), (t) => {
    if (t < 64) assert.equal(castle.cells[1]!.durability, 40);
  });
  assert.equal(castle.cells[1]!.durability, 40 - 10 - 6);
  assert.equal(castle.cells[2], undefined); // 8 - (20 % 25) - 6 < 1
  assert.equal(castle.cells[0]!.durability, 96);
});

test('Pesthauch: a quarter of the people leave, one at a time', () => {
  const w = setup();
  const target = w.players[1]!;
  run(w, SPELL.PLAGUE, roll(), (t) => {
    if (t === 0) assert.equal(target.people, 100);
    if (t === 48) assert.ok(target.people < 100 && target.people > 75);
  });
  assert.equal(target.people, 75);
  assert.equal(target.losses, 25);
});

test('Königlicher Schild: both shields in turn, Forest castles earn 2 more', () => {
  const w = setup(Queen.FOREST);
  const me = w.players[0]!;
  run(w, SPELL.ROYAL_SHIELD, roll(), (t) => {
    if (t > 0 && t < 1440) {
      assert.equal(me.shield, Math.floor(t / 160) % 2 === 0 ? 1 : 2);
      assert.equal(me.incomeRate, 8);
      assert.equal(w.players[1]!.incomeRate, 6);
    }
  });
  assert.deepEqual([me.shield, me.incomeRate], [0, 6]);
});

test('Magischer Sand: damage to a hostile castle pays the desert side', () => {
  const w = setup(Queen.DESERT);
  const [me, enemy] = [w.players[0]!, w.players[1]!];
  const spell = castSpell(w, 0, SPELL.MAGIC_SAND, 0, roll());
  assert.equal(sandGold(me, enemy, 500, 0x12, 12), 0);
  startSpell(w, spell);
  assert.equal(enemy.sand, 1);
  assert.equal(me.sand, 0);
  assert.equal(sandGold(me, enemy, 500, 0x12, 12), Math.trunc(Math.trunc((500 * 12) / 12) / 4));
  tickSpell(w, spell);
  endSpell(w, spell);
  assert.equal(enemy.sand, 0);
});

test('Eishauch: after 0x50 ticks 12 impacts and half income until the end', () => {
  const w = setup(Queen.ICE);
  const enemy = w.players[1]!;
  const { events } = run(w, SPELL.ICE_BREATH, roll(8), (t) => {
    if (t < 1440) assert.equal(enemy.incomeRate, t < 0x50 ? 6 : 3);
    if (t < 1440) assert.equal(enemy.ice, 1);
  });
  assert.equal(events.length, 12);
  assert.deepEqual(events[0], [0x50, {
    kind: 'impact', owner: 0, victim: 1, shotType: 0x15, x: 2 * 1024 + 256, y: -500, z: -3 * 1024 - 256,
  }]);
  assert.deepEqual([enemy.incomeRate, enemy.ice], [6, 0]);
});

test('Höllenquellen: nine craters ordered for one enemy, gone without ruins at the end', () => {
  const w = setup(Queen.VOLCANO);
  const castle = w.world.castles[1]!;
  const craters = () => castle.cells.filter((c) => c?.type === 0x10).length;
  const r = roll();
  r.bytes = r.bytes.map((_, i) => (i % 2 === 0 ? 1 : 1 + (i >> 1)));
  const { events } = run(w, SPELL.HELL_SPRINGS, r, (t) => {
    if (t === 0) {
      assert.equal(castle.cellGrid.filter((i) => i === 0xfe).length, 9);
      // The match builds them on the next tick; here they stand at once.
      for (const [i, tile] of [...castle.cellGrid.entries()].filter(([, v]) => v === 0xfe).map(([k]) => k).entries()) {
        addCell(castle, 1 + i, 0x10, Math.floor(tile / GRID_COLS), tile % GRID_COLS, 8);
      }
    }
    if (t < 1440) assert.equal(craters(), 9);
  });
  assert.equal(events.filter(([t, e]) => t === 0 && e.kind === 'crater').length, 9);
  assert.equal(craters(), 0);
  assert.equal(castle.ruinOrder.length, 0);
  assert.equal(castle.cellGrid.filter((i) => i !== 0xff).length, footprintTiles(0x1b, 0, 0).length);
  assert.equal(w.world.castles[0]!.cellOrder.length, 1);
  assert.equal(castle.cellGrid[GRID_COLS * 31 + 23], 0xff);
});

test('a spell before its start does nothing', () => {
  const w = setup();
  const spell = castSpell(w, 0, SPELL.RAIN, 0, roll());
  assert.deepEqual(runSpell(w, spell), { events: [], done: false });
});
