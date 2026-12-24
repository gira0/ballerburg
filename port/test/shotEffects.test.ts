// Shots, impacts and particles of the 3D view (P8.4fg, P8.4fl). tools_src/golden/shot_effects.json holds inputs and results
// of the original functions (tools_src/shot_effect_vectors.py); everything else here is made up.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Lcg } from '../src/computerOpponent.js';
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import { OrbitCamera } from '../src/render/camera.js';
import type { PlacedModel } from '../src/render/castleModels.js';
import { buildingSmoke, smokes, weaponSmoke } from '../src/render/castleSmoke.js';
import { Craters, craterAlpha, craterCorners } from '../src/render/craters.js';
import { CORNER, craterRuns, spriteRuns } from '../src/render/effectMesh.js';
import { parseModel } from '../src/render/models.js';
import { Flames, Particles, type NewParticle, type Particle, type Sprite } from '../src/render/particles.js';
import { EffectFormatError, loadRecordedEffects, parseFrame, playedSprites } from '../src/render/recordedEffects.js';
import { ballModel, fireFlames, fireSmoke, impactOf, trailParticles, type Struck } from '../src/render/shotEffects.js';
import { starLight, starSky, starsAt } from '../src/render/stars.js';
import type { Vec3 } from '../src/shotPhysics.js';

interface GoldenParticle {
  at: Vec3; half: [number, number]; colour: [number, number, number, number]; kind: number; left: number;
  speed: Vec3; push: Vec3; grow: [number, number]; fade: [number, number, number, number]; drift: number;
}
interface Golden {
  seed: number;
  impacts: Record<Struck, { effects: { effect: number; kind: number; size: number; colour: number[] }[]; models: { model: number; ticks: number; size: number; growth: number }[] }[]>;
  trails: { before: Vec3; now: Vec3; wind: [number, number]; particles: GoldenParticle[]; after3: GoldenParticle[]; after12: GoldenParticle[] }[];
  drift: { wind: [number, number]; before: GoldenParticle; after: GoldenParticle }[];
  fires: GoldenParticle[][];
}
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/shot_effects.json', import.meta.url), 'utf8')) as Golden;
const flat = { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) };
const randOf = (seed: number) => { const rng = new Lcg(seed); return () => rng.next(); };

const near = (got: readonly number[], want: readonly number[], what: string): void => {
  got.forEach((v, i) => assert.ok(Math.abs(v - want[i]!) < 1e-4, `${what}: ${got.join(' ')} is not ${want.join(' ')}`));
};
function same(got: readonly Particle[], want: readonly GoldenParticle[], what: string): void {
  assert.equal(got.length, want.length, what);
  got.forEach((p, i) => {
    const w = want[i]!;
    near([p.x, p.y, p.z, p.w, p.h], [...w.at, ...w.half], `${what} ${i}: place`);
    assert.deepEqual([p.r, p.g, p.b, p.a, p.kind, p.left], [...w.colour, w.kind, w.left], `${what} ${i}`);
    near([p.vx, p.vy, p.vz, p.ax, p.ay, p.az, p.grow, p.grow], [...w.speed, ...w.push, ...w.grow], `${what} ${i}: speed`);
  });
}

test('every impact sets off the effects of the original', () => {
  for (const struck of ['ground', 'castle', 'liquid', 'lava'] as const) {
    golden.impacts[struck].forEach((want, type) => {
      const { effects, flash } = impactOf(type, struck);
      assert.deepEqual(effects.map((e) => ({ effect: e.effect + 1, kind: e.kind, size: e.size, colour: [...e.colour] })), want.effects, `${struck} ${type}`);
      assert.equal(flash, want.models.length > 0, `${struck} ${type}: flash`);
    });
  }
});

test('balls leave the smoke and fire of the original, and it moves the same way', () => {
  golden.trails.forEach(({ before, now, wind, particles, after3, after12 }, type) => {
    const p = new Particles();
    for (const n of trailParticles(type, before, now, randOf(golden.seed))) p.add(n);
    // Hit types without a weapon get smoke with an opacity of 0 in the game, and none here.
    if (p.list.length === 0) return assert.ok(particles.every((w) => w.colour[3] === 0), `type ${type}`);
    same(p.list, particles, `type ${type}`);
    for (let i = 0; i < 3; i++) p.tick(wind);
    same(p.list, after3, `type ${type} after 3`);
    for (let i = 0; i < 9; i++) p.tick(wind);
    same(p.list, after12, `type ${type} after 12`);
  });
});

test('wind drifts the smoke that takes it', () => {
  golden.drift.forEach(({ wind, before: b, after }, drift) => {
    const p = new Particles();
    p.add({ x: b.at[0], y: b.at[1], z: b.at[2], w: b.half[0], h: b.half[1], r: b.colour[0], g: b.colour[1], b: b.colour[2], a: b.colour[3],
      kind: b.kind, left: b.left, grow: b.grow[0], da: b.fade[3], drift: drift as 0 | 1 | 2 });
    for (let i = 0; i < 5; i++) p.tick(wind);
    same(p.list, [after], `drift ${drift}`);
  });
});

test('a fire has the flames of the original; they run through their pictures and go out', () => {
  golden.fires.forEach((want, kind) => {
    const fire = { x: 700, z: -900, kind, left: 600 };
    const flames = new Flames<typeof fire>();
    for (const f of fireFlames(fire, () => -512, randOf(golden.seed))) flames.add(f);
    assert.equal(flames.list.length, 20);
    flames.list.forEach((f, i) => {
      const w = want[i]!;
      near([f.x, f.y, f.z, f.w, f.h], [...w.at, ...w.half], `flame ${i}`);
      assert.deepEqual([f.kind - 50, f.left], [w.kind, w.left]);
    });
    const first = flames.list[0]!.kind;
    for (let i = 0; i < 8; i++) flames.tick();
    assert.equal(flames.list[0]!.kind, first);
    flames.putOut((f) => f === fire);
    assert.equal(flames.list.length, 0);
  });
  const rand = randOf(1), fire = { x: 0, z: 0, left: 600 };
  const puffs = Array.from({ length: 400 }, () => fireSmoke(fire, () => 0, rand)).filter((p) => p).length;
  assert.ok(puffs > 150 && puffs < 250, `${puffs} puffs in 400 ticks`);
});

test('arrows and rockets look where they fly, stones do not turn', () => {
  const speed: Vec3 = [300, -400, 0];
  const m = ballModel(9, [512, -1024, 0], speed)!.at;
  near([m[2]!, m[6]!, m[10]!], [0.6, -0.8, 0], 'the z axis');
  near([m[3]!, m[7]!, m[11]!], [10, -20, 0], 'the place');
  // Turned, not mirrored.
  const [a, b, c, , d, e, f, , g, h, i] = m as [number, number, number, number, number, number, number, number, number, number, number];
  near([a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g)], [1], 'determinant');
  near(ballModel(0, [0, 0, 0], speed)!.at, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0], 'a stone');
  assert.equal(ballModel(7, [0, 0, 0], speed), undefined);
});

const frame = (count: number, ...rows: string[]): string => `ATTRIBUTES\n position spriteScaleX\nNUMBER_OF_PARTICLES: ${count}\nBEGIN DATA\n${rows.join('\n')}\n`;

test('a recorded effect plays frame by frame', async () => {
  assert.throws(() => parseFrame(frame(2, '1 2 3 4 5 1')), EffectFormatError);
  assert.throws(() => parseFrame(frame(1, '1 2 x 4 5 1')), EffectFormatError);
  const texts: Record<string, string> = {
    'particles\\0002\\0001.pda': frame(1, '1 2 3 4 5 0.5 7 '), 'particles\\0002\\0003.pda': frame(1, '0 1 0 1 1 1'),
    'particles\\0002\\0000.pda': 'never read', 'particles\\other.txt': 'never read',
  };
  const effects = await loadRecordedEffects(Object.keys(texts), async (name) => new TextEncoder().encode(texts[name]));
  assert.deepEqual(effects.map((e) => e.length), [0, 3], 'frame 2 is empty');
  const playing = { effect: 1, kind: 20, size: 2, colour: [1, 2, 3], x: 10, y: 20, z: 30, turn: Math.PI / 2, since: 100 } as const;
  const [s] = [...playedSprites(playing, effects, 100)];
  near([s!.x, s!.y, s!.z, s!.w, s!.h, s!.a, s!.kind], [10 - 6, 20 - 4, 30 + 2, 8, 10, 127, 27], 'first frame');
  assert.equal([...playedSprites(playing, effects, 101)].length, 0);
  assert.equal([...playedSprites(playing, effects, 102)].length, 1);
});

test('building sites give off dust, damaged buildings smoke the more the less is left', () => {
  const barn = { type: 18, x: 0, y: 0, z: 0, size: 2, underConstruction: false, share: 256, damaged: false };
  const puffs = (b: typeof barn): NewParticle[] => Array.from({ length: 96 }, (_, clock) => buildingSmoke(b, clock, randOf(clock))).flat();
  assert.equal(puffs(barn).length, 0);
  assert.equal(puffs({ ...barn, underConstruction: true }).length, 96);
  assert.equal(puffs({ ...barn, damaged: true, share: 0x80 }).length, 0);
  assert.equal(puffs({ ...barn, damaged: true, share: 0x60 }).length, 96 / 12);
  assert.equal(puffs({ ...barn, damaged: true, share: 3 }).length, 48);
  assert.equal(puffs({ ...barn, type: 16 }).length, 32, 'the crater of the volcano');
});

test('guns puff once and then smoke thinly from the muzzle', () => {
  // Turned a quarter about the upright axis: the barrel looks along +x.
  const barrel: PlacedModel = { model: 'objects\\objects\\kanone_rohr.7do', at: [0, 0, 1, 5, 0, 1, 0, 0, -1, 0, 0, 0], layer: 'solid' };
  const shot = weaponSmoke(0x2e, 1, [barrel], randOf(1));
  assert.equal(shot.length, 4);
  assert.ok(shot.every((p) => Math.abs(p.x - 6.52) < 1e-9 && p.z === 0 && Math.abs(p.vz!) < 1e-9));
  near(shot.map((p) => p.vx!), [0, 0.05, 0.1, 0.15], 'each faster than the last');
  assert.equal(smokes(0x2e, 2), false);
  const ticks = Array.from({ length: 300 }, (_, t) => t).filter((t) => t > 2 && smokes(0x2e, t));
  assert.ok(ticks.length > 100 && ticks.length < 200, `${ticks.length} ticks with thin smoke`);
  assert.ok(ticks.every((t) => weaponSmoke(0x2e, t, [barrel], randOf(t)).length === 1));
  assert.equal(smokes(0x22, 5), false, 'a catapult has no smoke');
  assert.ok(Array.from({ length: 60 }, (_, t) => t).some((t) => smokes(0x33, t)) && !smokes(0x33, 1));
  const organ = Array.from({ length: 5 }, (_, i): PlacedModel => ({ ...barrel, model: 'objects\\objects\\hoellenorgel_kanone.7do', at: [1, 0, 0, i, 0, 1, 0, 0, 0, 0, 1, 0] }));
  const second = weaponSmoke(0x32, 9, organ, randOf(1)).filter((p) => p.left === 30);
  assert.ok(second.length === 4 && second.every((p) => p.x === 1), 'the second barrel fires after nine ticks');
});

test('a crater covers its square of the ground once, and fades', () => {
  const corners = craterCorners(flat, 1300, -700, 1024)!;
  let area = 0;
  for (let i = 0; i < corners.length; i += 15) {
    const [x0, , z0, , , x1, , z1, , , x2, , z2] = corners.subarray(i, i + 15) as unknown as number[];
    area += Math.abs((x1! - x0!) * (z2! - z0!) - (x2! - x0!) * (z1! - z0!)) / 2;
  }
  assert.ok(Math.abs(area - 1600) < 0.1, `${area} of 1600`);
  for (let i = 0; i < corners.length; i += 5) {
    near([corners[i]!, corners[i + 2]!], [(1300 - 1024) / 51.2 + 40 * corners[i + 3]!, (-700 - 1024) / 51.2 + 40 * corners[i + 4]!], 'picture and place');
  }
  assert.equal(craterCorners(flat, 32000, 0, 1024), undefined, 'over the edge of the map');
  const craters = new Craters(flat);
  craters.add(0, 0, 640, 100);
  const [c] = craters.list;
  assert.deepEqual([craterAlpha(c!, 1060), craterAlpha(c!, 1315)], [1, 0]);
  craters.tick(1314);
  assert.equal(craters.list.length, 1);
  craters.tick(1315);
  assert.equal(craters.list.length, 0);
  const light = new Uint8Array(4 * 128 * 128).fill(128);
  const [run] = craterRuns([c!], 100, light);
  assert.ok(run!.corners.length % (3 * CORNER) === 0 && Math.abs(run!.corners[5]! - 128 / 255) < 1e-9);
});

test('stars come out at dusk and go at dawn', () => {
  assert.deepEqual([0x40, 0x8f, 0x90, 0x9c, 0xa8, 0xd8, 0xe4, 0xf0].map(starLight), [0, 0, 0, 128, 255, 255, 128, 0]);
  const sky = starSky();
  assert.equal(sky.length, 1024);
  assert.ok(sky.slice(1).every((s) => Math.abs(Math.hypot(s.x, s.y, s.z) - 3000) < 1e-6));
  assert.equal(starsAt(sky, 0x40).length, 0);
  assert.deepEqual([starsAt(sky, 0x9c)[0]!.r, starsAt(sky, 0x9c)[1]!.r], [255, 128], 'the moon does not fade');
});

test('sprites are drawn from far to near, one run per picture in a row', () => {
  const camera = new OrbitCamera(() => 0);
  camera.lookAt(0, 0, 200);
  const at = (z: number, kind: number): Sprite => ({ x: 0, y: 0, z, w: 1, h: 1, r: 255, g: 255, b: 255, a: 255, kind });
  const runs = spriteRuns([at(0, 1), at(100, 2), at(50, 2), at(-50, 2)], camera); // the camera looks along +z
  assert.deepEqual(runs.map((r) => [r.picture, r.corners.length / CORNER / 6]), [[2, 2], [1, 1], [2, 1]]);
});

/** A chunk model whose faces stand in a tree: a node with one triangle and a child with a second one. */
function treeModel(): Uint8Array {
  const chunk = (tag: number, body: Uint8Array): Uint8Array => {
    const out = new Uint8Array(8 + body.length), v = new DataView(out.buffer);
    v.setUint32(0, tag, true);
    v.setUint32(4, 4 + body.length, true);
    out.set(body, 8);
    return out;
  };
  const node = (child: boolean, corners: number[]): Uint8Array => {
    const faceSize = 8 + 16 + 24, out = new Uint8Array(0x2c + 1 + faceSize), v = new DataView(out.buffer);
    v.setUint32(4, child ? 1 : 0, true);
    v.setUint32(0x28, 1, true);
    out.set([faceSize, 4, 2, 0, 3], 0x2c); // a face with texture corners, slot 0, three corners; no next one
    corners.forEach((k, i) => {
      v.setUint32(0x2d + 8 + 4 * i, k, true);
      v.setFloat32(0x2d + 24 + 8 * i, k / 4, true);
    });
    return out;
  };
  const x = [0, 1, 2, 3], positions = new Uint8Array(Float32Array.of(...x, ...x.map((v) => v * 10), ...x.map((v) => v * v)).buffer);
  const end = new Uint8Array(4);
  new DataView(end.buffer).setUint32(0, 0x81111111, true);
  const parts = [chunk(0x80000001, new Uint8Array(4)), chunk(0x80000002, positions), chunk(0x80000009, new Uint8Array(Uint32Array.of(123).buffer)),
    chunk(0x80000006, Uint8Array.from([...node(true, [0, 1, 2]), ...node(false, [3, 2, 1])])), end];
  return Uint8Array.from(parts.flatMap((p) => [...p]));
}

test('a model with a tree of faces reads as triangles', () => {
  const [part, ...more] = parseModel(treeModel());
  assert.equal(more.length, 0);
  assert.equal(part!.texture, 123);
  assert.deepEqual([...part!.positions], [0, 0, 0, 1, 10, 1, 2, 20, 4, 3, 30, 9, 2, 20, 4, 1, 10, 1]);
  assert.deepEqual([...part!.uvs].filter((_, i) => i % 2 === 0), [0, 0.25, 0.5, 0.75, 0.5, 0.25]);
  assert.throws(() => parseModel(treeModel().subarray(0, 100)));
});
