// Level data for the networked match tests: flat ground and made-up shot values, no game bytes (P8.6aa).
import { FLAG_COUNT, HEIGHT_COUNT } from '../src/collision.js';
import type { LanData } from '../src/net/lanSim.js';
import { placeholderPlan } from '../src/play.js';
import { box } from './boxFaces.js';

export function testData(): LanData {
  return {
    level: 'Level00',
    terrain: { heights: new Int16Array(HEIGHT_COUNT), flags: new Uint8Array(FLAG_COUNT) },
    shots: {
      speed: () => 60, drag: () => ({ num: 0, den: 1 }), muzzle: () => 130, elevation: () => 418, faces: () => box(200, 1000),
    },
    castles: ([[56, 56], [72, 72], [56, 72], [72, 56]] as const).map(placeholderPlan),
  };
}
