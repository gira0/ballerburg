// The real match core over the relay and lockstep clients (P8.6aa): 2 to 4 scripted players on a virtual network.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { LayoutDoc } from '../src/castleLayout.js';
import { LanPlayer } from '../src/net/lanPlayer.js';
import { LanSim, lanCastles, lanDigest } from '../src/net/lanSim.js';
import { aimAt, weaponsOf } from '../src/play.js';
import { box } from './boxFaces.js';
import { testData } from './lanData.js';
import { World, random, type Player } from './netWorld.js';

const data = testData();
const world = (): World<LanSim> => new World((seed, seats) => new LanSim(data, seed, seats));
const TICKS = 10_000;

/**
 * Builds, repairs, tears down and fires: now and then a shot aimed at another castle, else one at random, so that
 * the match lasts. Also sends orders the core must refuse.
 */
function script(seed: number): (p: Player<LanSim>) => void {
  const rng = random(seed);
  const pilots = new Map<Player<LanSim>, LanPlayer>();
  return (p) => {
    let pilot = pilots.get(p);
    if (!pilot) pilots.set(p, (pilot = new LanPlayer(p.client)));
    pilot.update();
    if (rng() > 0.03) return;
    const lan = p.client.sim!, seat = p.client.seat;
    const castle = lan.sim.castles[seat]!;
    if (lan.sim.over || castle.lost) return;
    const r = rng();
    const weapons = weaponsOf(lan.game, seat);
    if (r < 0.6 && weapons.length > 0) {
      const { slot } = weapons[Math.floor(rng() * weapons.length)]!;
      const other = lan.sim.castles[(seat + 1) % lan.sim.castles.length]!;
      const palace = other.cells.find((c) => c?.type === 0x1d);
      const aim = rng() < 0.1 && palace
        ? aimAt(lan.game, slot, [palace.x / 1024 + 64 | 0, palace.z / 1024 + 64 | 0], seat)
        : { heading: Math.floor(rng() * 4096), elevation: 418, power: 1 + Math.floor(rng() * 60) };
      pilot.fire(slot, aim);
    } else if (r < 0.7) pilot.buy(rng() < 0.8 ? 0x12 : 0x2f);
    else if (r < 0.8) {
      const damaged = castle.cells.findIndex((c) => c && c.durability > 0);
      pilot.repair(damaged);
    } else if (r < 0.85) p.client.order({ k: 'demolish', cell: castle.cellOrder[0] ?? 0 });
    else p.client.order([null, 'fire', { k: 'fire', slot: 1.5 }, { k: 'build', type: 0x12, b: -1, c: 99 }, { k: 'x' }][Math.floor(rng() * 5)]);
  };
}

for (const seats of [2, 3, 4]) {
  test(`${seats} players of the real match keep the same hash for 10,000 ticks`, { timeout: 120_000 }, () => {
    const w = world();
    for (let i = 0; i < seats; i++) w.add(seats);
    const counts = { launch: 0, built: 0, hit: 0 };
    const act = script(10 + seats);
    let read = 0;
    w.run(() => w.players.every((p) => p.client.ticks >= TICKS), (p) => {
      act(p);
      if (p !== w.players[0]) return;
      for (const e of p.client.sim!.events.splice(0)) {
        read += 1;
        if (e.kind === 'launch') counts.launch += 1;
        if (e.kind === 'built') counts.built += 1;
        if (e.kind === 'landed' && e.hit) counts.hit += 1;
      }
    });
    const first = w.players[0]!.hashes.slice(0, TICKS / 32 | 0);
    assert.equal(first.length, 312);
    for (const p of w.players) {
      assert.deepEqual(p.hashes.slice(0, first.length), first);
      assert.equal(p.client.desync, undefined);
    }
    assert.ok(new Set(first).size > 300, 'the state changes');
    // The run is a real one: shots flew and struck, things were built, and it was not over at the end.
    assert.ok(read > 0 && counts.launch > 20 && counts.built > 5 && counts.hit > 0, JSON.stringify(counts));
    assert.equal(w.players[0]!.client.sim!.sim.over, false);
  });
}

test('a player who drops has lost, at the same tick for the others, and the last castle wins', () => {
  const w = world();
  for (let i = 0; i < 3; i++) w.add(3);
  const act = script(5);
  w.run(() => w.players.every((p) => p.client.ticks >= 500), act);
  w.players[1]!.close();
  w.run(() => w.players[0]!.client.ticks >= 1500 && w.players[2]!.client.ticks >= 1500, act);
  const rest = [w.players[0]!, w.players[2]!];
  const lost = w.players[1]!.client.seat;
  for (const p of rest) assert.equal(p.client.sim!.sim.castles[lost]!.lost, true);
  assert.equal(rest[0]!.client.sim!.sim.over, false);
  w.players[2]!.close();
  w.run(() => w.players[0]!.client.sim!.sim.over, act);
  assert.equal(w.players[0]!.client.sim!.sim.castles[w.players[0]!.client.seat]!.lost, false);
});

test('players whose level or level data differ are refused', () => {
  const w = world();
  const digest = lanDigest(data);
  const first = w.add(2, undefined, data.level, digest);
  const higher = testData();
  higher.terrain.heights[100] = 1;
  const moved = testData();
  const otherShots = { ...data, shots: { ...data.shots, speed: (t: number) => (t === 0x2e ? 61 : 60) } };
  (moved.castles as unknown[])[1] = moved.castles[2];
  const otherFaces = { ...data, shots: { ...data.shots, faces: () => box(201, 1000) } };
  const bad = [higher, moved, otherShots, otherFaces].map((d) => {
    assert.notEqual(lanDigest(d), digest);
    return w.add(2, undefined, d.level, lanDigest(d));
  });
  const elsewhere = w.add(2, undefined, 'Level01', digest);
  const none = w.add(2);
  w.run(() => [...bad, elsewhere, none].every((p) => p.client.refused !== undefined));
  for (const p of bad) assert.equal(p.client.refused, 'level data differs');
  assert.equal(elsewhere.client.refused, 'the room plays Level00');
  assert.equal(first.client.sim, undefined);
  assert.equal(first.client.taken, 1);
  first.client.list();
  w.run(() => first.client.rooms !== undefined);
  assert.deepEqual(first.client.rooms, [{ room: 'room', level: 'Level00', seats: 2, taken: 1, running: false }]);
  const second = w.add(2, undefined, data.level, lanDigest(testData()));
  w.run(() => first.client.ticks > 0 && second.client.ticks > 0);
});

test('castles of a level: the human slot of the record first, none when the level has too few', () => {
  const castle = (player: number) => ({ player, plateau: player, col: player, row: 1, type: 0 });
  const plateaus = Object.fromEntries([0, 1, 2].map((i) => [i, [[0x1d, i, i]]]));
  const doc = { sizes: [], plateaus, levels: [{ level: 7, record: null, human: 2, castles: [0, 1, 2].map(castle) }] };
  const castles = lanCastles(doc as unknown as LayoutDoc, 7, 3)!;
  assert.deepEqual(castles.map((c) => c.start.col), [2, 0, 1]);
  assert.equal(lanCastles(doc as unknown as LayoutDoc, 7, 4), undefined);
  assert.equal(lanCastles(doc as unknown as LayoutDoc, 8, 2), undefined);
});

test('the page listeners (sounds, speech, 3D picture) hear every peer\'s match and change nothing in it (P8.6af)', () => {
  const heard = new LanSim(data, 7, 2), silent = new LanSim(data, 7, 2);
  const counts = { launch: 0, impact: 0, event: 0, tick: 0 };
  heard.game.onShot = (shot) => { counts[shot.stage === 'launch' ? 'launch' : 'impact'] += 1; };
  heard.game.onEvent = () => { counts.event += 1; };
  heard.game.onTick = () => { counts.tick += 1; };
  const { slot } = weaponsOf(heard.game, 1)[0]!;
  let events = 0;
  for (let t = 0; t < 3000; t++) {
    for (const lan of [heard, silent]) {
      if (t % 200 === 0) lan.applyOrder(1, { k: 'fire', slot });
      lan.tick();
    }
    events += heard.events.splice(0).length;
  }
  assert.equal(heard.hash(), silent.hash());
  assert.equal(counts.tick, 3000);
  assert.equal(counts.event, events);
  assert.ok(counts.launch > 0 && counts.impact > 0, JSON.stringify(counts));
  assert.equal(heard.game.fired[1], counts.launch);
});
