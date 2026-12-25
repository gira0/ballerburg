// What one player does in a networked match (P8.6aa, P8.6ai): the page's buttons and the scripted tests use the same calls.
// Nothing here changes the match; every action is an order sent to the relay, which every peer runs at one tick. So that
// the player hears at once why an order cannot be done, it is first tried out in a copy of the match, after the orders
// that are still on their way.

import { clampAim, type Aim } from '../aim.js';
import { headingStep } from '../cpuAim.js';
import { Helm } from '../flightControls.js';
import { buy, reasonText, weaponAim, type OrderResult, type RemoteOrders } from '../play.js';
import { fireRefusal, giveOrder, type Order, type Refusal } from '../sim/orders.js';
import type { Sim, SimCastle } from '../sim/state.js';
import type { AimStep } from '../touch.js';
import type { NetClient } from './client.js';
import type { LanSim } from './lanSim.js';
import { copySim } from './snapshot.js';

interface Aimed { heading: number; elevation: number; power: number }

export class LanPlayer implements RemoteOrders {
  /** Weapons that fire once our aim order has arrived and they point there. */
  readonly waiting = new Map<number, Aimed>();
  /** Orders that have not reached the match yet, oldest first. */
  private readonly sent: Order[] = [];
  private followed: LanSim | undefined;
  private helm = new Helm();

  constructor(readonly client: NetClient<LanSim>) {}

  /** The running match. The first look at a new one makes it this player's. */
  private get lan(): LanSim | undefined {
    const lan = this.client.sim;
    if (lan !== this.followed) {
      this.followed = lan;
      this.forget();
      if (lan) {
        lan.game.me = this.client.seat;
        lan.game.remote = this;
        lan.onOrder = (seat) => { if (seat === this.client.seat) this.sent.shift(); };
      }
    }
    return lan;
  }

  /** Orders on their way are lost with the connection. */
  forget(): void {
    this.sent.length = 0;
    this.waiting.clear();
    this.followed?.game.waiting.clear();
    this.helm = new Helm();
  }

  private send(o: Order): void {
    this.sent.push(o);
    this.client.order(o);
  }

  /** The match as it will be once our orders have arrived, as far as that can be known. */
  private coming(lan: LanSim): Sim {
    const sim = copySim(lan.sim);
    for (const o of this.sent) giveOrder(sim, this.client.seat, o);
    return sim;
  }

  castle(): SimCastle {
    const lan = this.lan!;
    return (this.sent.length === 0 ? lan.sim : this.coming(lan)).castles[this.client.seat]!;
  }

  name(side: number): string { return this.lan!.name(side); }

  order(o: Order): Refusal | undefined {
    const lan = this.lan;
    if (!lan) return 'missing';
    const refusal = giveOrder(this.coming(lan), this.client.seat, o);
    if (refusal === undefined) this.send(o);
    return refusal;
  }

  /** Orders the weapon to turn; it fires when it points there. Returns why that cannot be done now. */
  fire(slot: number, aim: Aim): Refusal | undefined {
    const { lan } = this;
    const castle = lan?.sim.castles[this.client.seat];
    const w = castle?.weapons[slot];
    if (!lan || !castle || !w) return 'missing';
    if (lan.sim.over) return 'over';
    if (castle.lost) return 'lost';
    if (this.waiting.has(slot)) return 'turning';
    if (w.flight) return this.order({ k: 'fire', slot });
    const blocked = fireRefusal(lan.sim, this.client.seat, slot);
    if (blocked !== undefined && blocked !== 'turning' && blocked !== 'power') return blocked;
    const real = weaponAim(lan.game, slot, clampAim(aim), this.client.seat);
    const aimed = {
      heading: headingStep(real.heading, castle.start.type), elevation: real.elevation / 11, power: real.power,
    };
    this.send({ k: 'aim', slot, ...aimed });
    this.waiting.set(slot, aimed);
    lan.game.waiting.add(slot);
    return undefined;
  }

  /** Turns a zeppelin, starts or stops it (flightControls.ts), or sends it to a world point. */
  steer(slot: number, to: AimStep | readonly [number, number]): Refusal | undefined {
    const castle = this.lan?.sim.castles[this.client.seat];
    const flight = castle?.weapons[slot]?.flight;
    if (!flight) return 'missing';
    if (!flight.loaded) return 'no bomb';
    const order = this.helm.order(castle!, slot, to);
    return order && this.order(order);
  }

  /** Buys a building or weapon on the free place nearest to the palace. */
  buy(type: number): OrderResult {
    const { lan } = this;
    return lan ? buy(lan.game, type) : { ok: false, reason: reasonText('missing') };
  }

  repair(cell: number): Refusal | undefined { return this.order({ k: 'repair', cell }); }

  /** Call after every step(). */
  update(): void {
    const { lan } = this;
    if (!lan) return;
    const { seat } = this.client, castle = lan.sim.castles[seat]!;
    this.helm.settle(castle);
    for (const [slot, want] of this.waiting) {
      const w = castle.weapons[slot];
      if (w && !lan.sim.over && !castle.lost) {
        // Until the aim order has run, the weapon may still point somewhere else and must not fire.
        if (w.wantHeading !== want.heading || w.wantElevation !== want.elevation || w.power !== want.power) continue;
        const refusal = fireRefusal(lan.sim, seat, slot);
        if (refusal === 'turning') continue;
        if (refusal === undefined) this.send({ k: 'fire', slot });
        else lan.game.lines.push(`Your weapon did not fire: ${reasonText(refusal)}`);
      }
      this.waiting.delete(slot);
      lan.game.waiting.delete(slot);
    }
  }
}
