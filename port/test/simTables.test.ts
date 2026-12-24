import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { directDamage } from '../src/damage.js';
import { BLAST_DAMAGE, BLAST_RADIUS, BUILDING_REACH, BUILDING_TOP } from '../src/sim/impacts.js';
import { RESEARCH_TIME } from '../src/sim/research.js';
import {
  BALLS, BALL_DELAY, BLOCK_TOP, ELEVATION_RANGE, FIRST_WEAPON, LAST_WEAPON, MUZZLE, RELOAD, SHOT_COST,
  SHOT_GOLD_SHARE, SPREAD, WEAPON_COST,
} from '../src/sim/tables.js';
import { WIND_HOLD, WIND_SPEED } from '../src/sim/wind.js';

const exe = `${fileURLToPath(new URL('../../../', import.meta.url))}extracted/exe/Ballerburg.exe`;

test('the weapon tables equal the EXE', { skip: !existsSync(exe) }, () => {
  const file = readFileSync(exe);
  const view = new DataView(file.buffer, file.byteOffset, file.length);
  const pe = view.getUint32(0x3c, true);
  const sections = pe + 24 + view.getUint16(pe + 20, true);
  const at = (va: number): number => {
    for (let s = sections; ; s += 40) {
      const start = 0x400000 + view.getUint32(s + 12, true);
      if (va >= start && va < start + view.getUint32(s + 16, true)) return va - start + view.getUint32(s + 20, true);
    }
  };
  const byte = (va: number): number => view.getUint8(at(va));
  const word = (va: number): number => view.getInt16(at(va), true);
  const long = (va: number): number => view.getInt32(at(va), true);
  const weapons = Array.from({ length: LAST_WEAPON - FIRST_WEAPON + 1 }, (_, i) => FIRST_WEAPON + i);
  assert.deepEqual([...SHOT_COST], weapons.map((t) => word(0x534fc4 + 2 * t)), 'gold per shot');
  assert.deepEqual([...WEAPON_COST], weapons.map((t) => word(0x534f88 + 2 * t)), 'gold per weapon');
  assert.deepEqual([...RELOAD], weapons.map((t) => byte(0x535192 + t)), 'reload');
  assert.deepEqual([...BALL_DELAY], weapons.map((t) => byte(0x5351b6 + t)), 'delay');
  assert.deepEqual([...BALLS], weapons.map((t) => byte(0x5351ee + t)), 'balls');
  assert.deepEqual([...SPREAD], weapons.map((t) => byte(0x5352b2 + t)), 'spread');
  assert.deepEqual(ELEVATION_RANGE.map((r) => [...r]), weapons.map((t) => [byte(0x535268 + 2 * t), byte(0x535269 + 2 * t)]));
  assert.deepEqual(MUZZLE.map((r) => [...r]), weapons.map((t) => [word(0x534eb0 + 4 * t), word(0x534eb2 + 4 * t)]));
  assert.deepEqual([...BLOCK_TOP], BLOCK_TOP.map((_, t) => word(0x534f18 + 2 * t)));
  assert.deepEqual([...RESEARCH_TIME], RESEARCH_TIME.map((_, i) => word(0x535090 + 2 * (0x5a + i))), 'research time');
  assert.deepEqual([...SHOT_GOLD_SHARE], SHOT_GOLD_SHARE.map((_, k) => byte(0x5354d7 + 20 * k)));
  for (let hit = 0; hit < 25; hit++) assert.equal(directDamage(hit), byte(0x5356f7 + 10 * hit), `damage of hit type ${hit}`);
  assert.deepEqual([...BLAST_RADIUS], BLAST_RADIUS.map((_, t) => word(0x5356f0 + 10 * t)), 'reach of a blast');
  assert.deepEqual([...BLAST_DAMAGE], BLAST_DAMAGE.map((_, t) => byte(0x5356f8 + 10 * t)), 'damage of a blast');
  assert.equal(BLAST_RADIUS.length, 25);
  assert.deepEqual([...BUILDING_TOP], BUILDING_TOP.map((_, t) => word(0x518238 + 18 * t)), 'height of a building');
  for (const [t, reach] of BUILDING_REACH.entries()) {
    for (let k = 1; k <= 8; k++) assert.equal(word(0x518238 + 18 * t + 2 * k), reach, `half width of type ${t}`);
  }
  assert.deepEqual([...WIND_SPEED], WIND_SPEED.map((_, k) => long(0x534ed8 + 4 * k)), 'wind strength');
  assert.deepEqual([...WIND_HOLD], WIND_HOLD.map((_, k) => long(0x534ec0 + 4 * k)), 'wind change');
});
