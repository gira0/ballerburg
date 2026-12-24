// What one player does in a networked match (P8.6aa): the page's buttons and the scripted tests use the same calls.
// Nothing here changes the match; every action is an order sent to the relay, which every peer runs at one tick.

import { clampAim, type Aim } from '../aim.js';
import { freePlace } from '../castleLayout.js';
import { headingStep } from '../cpuAim.js';
import { weaponAim } from '../play.js';
import { fireRefusal, price, spendable, type Refusal } from '../sim/orders.js';
import type { NetClient } from './client.js';
import type { LanSim } from './lanSim.js';

interface Aimed { heading: number; elevation: number; power: number }

export class LanPlayer {
  /** Weapons that fire once our aim order has arrived and they point there. */
  readonly waiting = new Map<number, Aimed>();

  constructor(readonly client: NetClient<LanSim>) {}

  private get castle() {
    return this.client.sim?.sim.castles[this.client.seat];
  }

  /** Orders the weapon to turn; it fires when it points there. Returns why that cannot be done now. */
  fire(slot: number, aim: Aim): Refusal | undefined {
    const lan = this.client.sim, castle = this.castle;
    const w = castle?.weapons[slot];
    if (!lan || !castle || !w) return 'missing';
    if (lan.sim.over) return 'over';
    if (castle.lost) return 'lost';
    if (this.waiting.has(slot)) return 'turning';
    const blocked = fireRefusal(lan.sim, this.client.seat, slot);
    if (blocked === 'reloading' || blocked === 'gold') return blocked;
    const real = weaponAim(lan.game, slot, clampAim(aim), this.client.seat);
    const aimed = {
      heading: headingStep(real.heading, castle.start.type), elevation: real.elevation / 11, power: real.power,
    };
    this.client.order({ k: 'aim', slot, ...aimed });
    this.waiting.set(slot, aimed);
    return undefined;
  }

  /** Buys a building or weapon on the free place nearest to the palace. */
  buy(type: number): Refusal | undefined {
    const castle = this.castle;
    if (!castle) return 'missing';
    if (price(type) === undefined) return 'unknown type';
    const place = freePlace(castle, type);
    if (!place) return 'no place';
    if (spendable(castle) < price(type)!) return 'gold';
    this.client.order({ k: 'build', type, b: place[0], c: place[1] });
    return undefined;
  }

  repair(cell: number): void {
    this.client.order({ k: 'repair', cell });
  }

  /** Call after every step(). */
  update(): void {
    const lan = this.client.sim;
    if (!lan) return;
    for (const [slot, want] of this.waiting) {
      const w = this.castle?.weapons[slot];
      if (!w || lan.sim.over || this.castle!.lost) {
        this.waiting.delete(slot);
        continue;
      }
      // Until the aim order has run, the weapon may still point somewhere else and must not fire.
      if (w.wantHeading !== want.heading || w.wantElevation !== want.elevation || w.power !== want.power) continue;
      const refusal = fireRefusal(lan.sim, this.client.seat, slot);
      if (refusal === 'turning') continue;
      this.waiting.delete(slot);
      if (refusal === undefined) this.client.order({ k: 'fire', slot });
    }
  }
}
