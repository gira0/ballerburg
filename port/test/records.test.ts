// What is kept after a round, against the original function 0x4290b0 (tools_src/records_vectors.py), and the storage
// around it (P8.5fh).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  RECORDS_KEY, categoriesOf, keepRecords, keepRound, loadRecords, medalOf, newRecords, type Records, type Round, type RoundSide,
} from '../src/campaign/records.js';
import { STORAGE_KEY, loadProfiles, type Profile } from '../src/campaign/profiles.js';

interface Case extends Omit<Round, 'sides'> {
  sides: (RoundSide | null)[];
  profile: string;
  mask: number;
  best: number[];
  medals: number;
  mission: [number, number, string];
  stats: number[];
  m: number;
  out: {
    mask: number;
    best: number[];
    medals: number;
    mission: [number, number, string];
    lists: [number, [string, number][]][][];
    band: number;
  };
}

const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/records.json', import.meta.url), 'utf8')) as { rounds: Case[] };

test('every round equals the original', () => {
  assert.ok(golden.rounds.length > 0);
  for (const [n, c] of golden.rounds.entries()) {
    const records: Records = newRecords();
    records.missions[c.m] = { units: c.mission[0], points: c.mission[1], name: c.mission[2] };
    records.lists = [0, 1].map((tab) => Array.from({ length: 9 }, (_, f) => ({
      value: c.stats[2 * f + tab]!, holders: [0, 1, 2, 3].map((p) => ({ name: `o${p}`, team: 9 })),
    }))) as Records['lists'];
    const profile: Profile = { name: c.profile, mask: c.mask, medals: c.medals, best: { ...c.best } };
    const kept = keepRound(records, profile, { ...c, sides: c.sides.map((s) => s ?? undefined) });
    const mission = kept.records.missions[c.m]!;
    assert.deepEqual({
      mask: kept.profile!.mask,
      best: c.best.map((_, m) => kept.profile!.best[m]),
      medals: kept.profile!.medals,
      mission: [mission.units, mission.points, mission.name],
      lists: kept.records.lists.map((list) => list.map((e) => [e.value, e.holders.map((h) => [h.name, h.team])])),
      band: Math.max(0, ...kept.gained.map((g) => g.band)),
    }, c.out, `round ${n}`);
  }
});

test('each category has a mode that can give it', () => {
  const all = [1, 2, 3, 4, 5, 6, 7, 8].flatMap(categoriesOf);
  assert.deepEqual([...new Set(all)].sort((a, b) => a - b), Array.from({ length: 15 }, (_, i) => i));
  assert.deepEqual(categoriesOf(6), []);
});

const memory = (): { getItem(k: string): string | null; setItem(k: string, v: string): void } => {
  const values = new Map<string, string>();
  return { getItem: (k) => values.get(k) ?? null, setItem: (k, v) => { values.set(k, v); } };
};

test('old saves load and damaged records give the start values', () => {
  const store = memory();
  store.setItem(STORAGE_KEY, JSON.stringify({ list: [{ name: 'Old', mask: 1, best: { 0: 100 } }], active: 0 }));
  assert.equal(loadProfiles(store).list[0]!.medals, undefined);
  assert.equal(medalOf(loadProfiles(store).list[0]!.medals ?? 0, 0), 0);
  for (const raw of ['not json', '{"lists":[[{"value":"x"}]]}', 'null']) {
    store.setItem(RECORDS_KEY, raw);
    assert.deepEqual(loadRecords(store), newRecords());
  }
});

/** A finished match of a level against one computer, with only what the records read. */
function finished(chapter: number, level: number): Parameters<typeof keepRecords>[1] {
  const castle = (team: number, cpu: number) => ({
    team, level: cpu, cells: [{ type: 29, durability: 138 }], weapons: [], finished: Array<number>(64).fill(1),
    wealth: { gold: 400, people: 100, peopleLost: 0 },
  });
  const tally = (time: number) => ({
    shots: 20, hits: 16, damage: 900, airDamage: 0, ammunition: 100, research: 0, income: 100, time,
    samples: [{ strength: 800, buildings: 0, weapons: 0, research: 0, magic: 0 }],
  });
  return {
    over: true, clock: 100 * 16,
    inputs: { rules: { action: false, goals: { chapter, level, records: [] } } },
    castles: [castle(0, 0), castle(1, 5)],
    tally: { pace: 0, winners: 0, castles: [tally(100), tally(90)] },
    magic: { players: [{ magicSpent: 0, losses: 0 }, { magicSpent: 0, losses: 0 }] },
  } as unknown as Parameters<typeof keepRecords>[1];
}

test('a won mission is kept once, with the player\'s name', () => {
  const store = memory();
  store.setItem(STORAGE_KEY, JSON.stringify({ list: [{ name: 'Kim', mask: 0, best: {} }], active: 0 }));
  const gained = keepRecords(store, finished(1, 1), 0, () => 'CPU');
  // 80 percent hits are gold.
  assert.deepEqual(gained.find((g) => g.category === 8), { category: 8, band: 3 });
  const records = loadRecords(store);
  assert.equal(records.missions[0]!.name, 'Kim');
  assert.equal(records.missions[0]!.units, 100);
  assert.ok(records.missions[0]!.points > 0);
  assert.deepEqual(records.lists[0][2], { value: 80, holders: [{ name: 'Kim', team: 0 }, { name: 'CPU', team: 1 }, { name: '', team: 0 }, { name: '', team: 0 }] });
  assert.equal(loadProfiles(store).list[0]!.best[0], 100);
  assert.deepEqual(keepRecords(store, finished(1, 1), 0, () => 'CPU'), []);
  assert.deepEqual(loadRecords(store), records);
});

test('a HotSeat round goes to the multiplayer list and to the player on turn', () => {
  const store = memory();
  const people = ['Kim', 'Ada', 'Bo'].map((name) => ({ name, mask: 0, best: {} }));
  store.setItem(STORAGE_KEY, JSON.stringify({ list: people, active: 0 }));
  const sim = finished(5, 9);
  Object.assign(sim.castles[1]!, { level: 0 });
  Object.assign(sim.castles[0]!, { lost: true, cells: [] });
  sim.tally.winners = 1;
  // Castle 1 belongs to profile 2; the profile selected in the menu does not play.
  assert.ok(keepRecords(store, sim, 1, (i) => ['Ada', 'Bo'][i]!, 2).length > 0);
  const [single, multi] = loadRecords(store).lists;
  assert.ok(single.every((e) => e.holders.length === 0));
  assert.deepEqual(multi[2]!.holders.slice(0, 2), [{ name: 'Bo', team: 1 }, { name: 'Ada', team: 0 }]);
  assert.deepEqual(loadProfiles(store).list.map((p) => (p.medals ?? 0) > 0), [false, false, true]);
});

test('a locked mission keeps nothing', () => {
  const store = memory();
  store.setItem(STORAGE_KEY, JSON.stringify({ list: [{ name: 'Kim', mask: 0, best: {} }], active: 0 }));
  assert.deepEqual(keepRecords(store, finished(1, 3), 0, () => 'CPU'), []);
  assert.equal(store.getItem(RECORDS_KEY), null);
});
