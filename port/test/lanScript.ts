// Scripted players of a networked match, for the tests (P8.6aa, P8.6ac).
import { LanPlayer } from '../src/net/lanPlayer.js';
import type { LanSim } from '../src/net/lanSim.js';
import { aimAt, weaponsOf } from '../src/play.js';
import { random, type Player } from './netWorld.js';

/**
 * Builds, repairs, tears down and fires: now and then a shot aimed at another castle, else one at random, so that
 * the match lasts. Also sends orders the core must refuse.
 */
export function matchScript(seed: number): (p: Player<LanSim>) => void {
  const rng = random(seed);
  const pilots = new Map<Player<LanSim>, LanPlayer>();
  return (p) => {
    let pilot = pilots.get(p);
    if (pilot?.client !== p.client) pilots.set(p, (pilot = new LanPlayer(p.client)));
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
