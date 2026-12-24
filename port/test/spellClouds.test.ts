// Clouds of spells over a castle (P8.4fn). tools_src/golden/spell_clouds.json holds what the original code does with made-up
// castles (tools_src/spell_cloud_vectors.py).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import { Particles, type Particle } from '../src/render/particles.js';
import { CLOUDS, SpellClouds, cloudParticle, cloudsOf, type Cloud } from '../src/render/spellClouds.js';
import type { SpellRecord } from '../src/sim/magic.js';
import { STATE } from '../src/sim/queue.js';
import type { Sim, SimEvent } from '../src/sim/state.js';
import { SPELL, spellInfo } from '../src/spells.js';

interface GoldenParticle {
  at: number[]; half: number[]; colour: number[]; kind: number; left: number; speed: number[]; push: number[]; grow: number[]; fade: number[]; drift: number;
}
interface Golden {
  seed: number;
  castles: [number, number, number][];
  clouds: Record<Cloud, { particles: GoldenParticle[]; later: GoldenParticle[] }[]>;
  starts: { spell: number; teams: number[]; timers: Partial<Record<Cloud, number[]>>; drawn: Partial<Record<Cloud, number[]>> }[];
  all: GoldenParticle[];
}
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/spell_clouds.json', import.meta.url), 'utf8')) as Golden;
const castles = golden.castles.map(([col, row, ground], type) => ({ start: { col, row, type }, ground }));
const randOf = (): (() => number) => { const rng = new Lcg(golden.seed); return () => rng.next(); };

function same(got: readonly Particle[], want: readonly GoldenParticle[], what: string): void {
  assert.equal(got.length, want.length, what);
  got.forEach((p, i) => {
    const w = want[i]!;
    [p.x, p.y, p.z, p.w, p.h, p.vx, p.vy, p.vz, p.ax, p.ay, p.az, p.grow, p.growH ?? p.grow].forEach((v, k) => {
      const wanted = [...w.at, ...w.half, ...w.speed, ...w.push, ...w.grow][k]!;
      assert.ok(Math.abs(v - wanted) < 1e-3, `${what} ${i}, number ${k}: ${v} is not ${wanted}`);
    });
    assert.deepEqual([p.r, p.g, p.b, p.a, p.kind, p.left, p.drift], [...w.colour, w.kind, w.left, w.drift], `${what} ${i}`);
  });
}

test('the clouds are those of the original at every facing, and change the same way', () => {
  for (const cloud of CLOUDS) {
    golden.clouds[cloud].forEach(({ particles, later }, facing) => {
      const p = new Particles(), rand = randOf(), what = `${cloud}, facing ${facing}`;
      for (let i = 0; i < particles.length; i++) p.add(cloudParticle(cloud, castles[facing]!, rand));
      same(p.list, particles, what);
      for (let i = 0; i < 20; i++) p.tick([30, -50]);
      same(p.list, later, `${what}, later`);
    });
  }
});

/** The part of a match that the clouds read. Castle 0 casts at castle 1 and starts at tick 5. */
function matchWith(spell: number, teams: readonly number[]) {
  const players = teams.map((team, i) => ({ team, queen: i % 2 === 0 ? 1 : 0, inPlay: true }));
  const record = { state: STATE.spell, type: spell, start: 5, end: 5000, spell: { caster: 0, target: 1 } } as unknown as SpellRecord;
  const sim = { castles, clock: 0, actions: [record], magic: { players }, statuePlayer: -1 };
  return { record, sim: sim as unknown as Sim & { clock: number; statuePlayer: number } };
}

test('every spell raises its cloud over the castles of the original, for as many ticks', () => {
  for (const { spell, teams, timers, drawn } of golden.starts) {
    const { record, sim } = matchWith(spell, teams), what = `spell ${spell}, teams ${teams.join('')}`;
    const raised = cloudsOf(sim.magic.players, record);
    assert.deepEqual(raised && raised.castles.length > 0 ? { [raised.cloud]: castles.map((_, i) => (raised.castles.includes(i) ? raised.ticks : 0)) } : {}, timers, what);
    const clouds = new SpellClouds(sim), rand = randOf();
    let ticks = 0;
    for (sim.clock = 1; sim.clock < 2000; sim.clock++) {
      const now = clouds.tick(rand).length;
      if (now > 0) assert.ok(sim.clock > 5, `${what}: not before the spell starts`);
      ticks += now;
    }
    assert.equal(ticks, Object.values(drawn).flat().reduce((a, b) => a + b, 0), what);
  }
});

test('all clouds at once draw their random numbers in the order of the original', () => {
  const rand = randOf(), p = new Particles();
  for (const castle of castles) for (const cloud of CLOUDS) p.add(cloudParticle(cloud, castle, rand));
  same(p.list, golden.all, 'all');
});

test('a view that joins later shows the rest of a cloud, and a fallen Statue clouds the castle of the last shooter', () => {
  const { sim } = matchWith(SPELL.PLAGUE, [0, 1, 2, 3]);
  sim.clock = 46;
  const late = new SpellClouds(sim);
  let ticks = 0;
  for (; sim.clock < 300; sim.clock++) ticks += late.tick(randOf()).length;
  assert.equal(ticks, spellInfo(SPELL.PLAGUE).ticks - 1 - 40);

  const fell = (type: number, kind: string): SimEvent => ({ kind: 'removal', by: 2, what: { kind, owner: 1, type } }) as unknown as SimEvent;
  sim.statuePlayer = 2;
  late.event(fell(28, 'cell')); // torn down without force: no ruin, no wrath
  late.event(fell(27, 'ruin'));
  assert.equal(late.tick(randOf()).length, 0);
  late.event(fell(28, 'ruin'));
  assert.deepEqual([1, 2, 3, 4].map(() => late.tick(randOf()).map((p) => p.kind)), [[4], [4], [4], []]);
  sim.statuePlayer = -1;
  late.event(fell(28, 'ruin'));
  assert.equal(late.tick(randOf()).length, 0);
});
