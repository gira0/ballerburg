// Direction of a vector as the game computes it: FUN_004a02d0 (P8.3md). Checked by port/test/cpuAim.test.ts.
import { SINE, cdiv } from './shotPhysics.js';

/** Tangents of 0..45 degrees in 1/4096 turns, built like the game's table at 0x239ad40. */
const TANGENT: readonly number[] = Array.from({ length: 512 }, (_, i) => cdiv(SINE[i]! * 4096, SINE[i + 1024]!));

function arcTangent(ratio: number): number {
  let i = 255;
  for (let s = 128; s > 0; s >>= 1) i += ratio <= TANGENT[i]! ? -s : s;
  return i;
}

/** Angle of (dx, dz) in 1/4096 turns: 0 points to +x, 1024 to -z. Heading = direction + 1024. */
export function direction(dx: number, dz: number): number {
  if (dx === 0 && dz === 0) return 0;
  const x = Math.abs(dx), z = Math.abs(dz);
  let a: number;
  if (dx > 0) {
    if (dz <= 0) a = z < x ? arcTangent(cdiv(z * 4096, x)) : 0x400 - arcTangent(cdiv(x * 4096, z));
    else a = z < x ? -arcTangent(cdiv(z * 4096, x)) : arcTangent(cdiv(x * 4096, z)) - 0x400;
  } else if (dz > 0) {
    a = x <= z ? -arcTangent(cdiv(x * 4096, z)) - 0x400 : arcTangent(cdiv(z * 4096, x)) - 0x800;
  } else {
    a = z < x ? -arcTangent(cdiv(z * 4096, x)) - 0x800 : arcTangent(cdiv(x * 4096, z)) + 0x400;
  }
  return a & 0xfff;
}
