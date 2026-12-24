// Small stand-in match for the network tests (P8.6a). It is not game logic: it only has to be deterministic
// and to change its hash when an order is lost, repeated, reordered or applied at another tick. Replace it
// with the real-time match core (P8.3p) through the LockstepSim interface (follow-up P8.6aa).
import type { LockstepSim } from './client.js';

export type TestOrder = { k: 'aim'; angle: number } | { k: 'fire'; power: number } | { k: 'build' };

interface Player {
  alive: boolean;
  gold: number;
  hp: number;
  angle: number;
}

interface Shot {
  owner: number;
  left: number;
  power: number;
}

export class TestSim implements LockstepSim {
  private t = 0;
  private rng: number;
  private readonly players: Player[];
  private shots: Shot[] = [];

  constructor(seed: number, seats: number, state?: string) {
    this.rng = seed >>> 0;
    this.players = Array.from({ length: seats }, () => ({ alive: true, gold: 100, hp: 1000, angle: 0 }));
    if (state !== undefined) Object.assign(this, JSON.parse(state));
  }

  save(): string {
    const { t, rng, players, shots } = this;
    return JSON.stringify({ t, rng, players, shots });
  }

  private draw(): number {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0;
    return this.rng >>> 16;
  }

  applyOrder(seat: number, order: unknown): void {
    const p = this.players[seat];
    if (!p?.alive || typeof order !== 'object' || order === null) return;
    const o = order as Partial<{ k: string; angle: number; power: number }>;
    if (o.k === 'aim' && Number.isInteger(o.angle)) {
      p.angle = (o.angle! & 0xfff) ^ (this.t & 0xfff);
    } else if (o.k === 'fire' && Number.isInteger(o.power) && p.gold >= 10) {
      p.gold -= 10;
      this.shots.push({ owner: seat, left: 20 + (this.draw() % 40), power: o.power! & 0xff });
    } else if (o.k === 'build' && p.gold >= 50) {
      p.gold -= 50;
      p.hp += 25 + (this.draw() % 8);
    }
  }

  dropSeat(seat: number): void {
    const p = this.players[seat];
    if (p) p.alive = false;
  }

  tick(): void {
    this.t += 1;
    this.draw();
    if (this.t % 32 === 0) for (const p of this.players) if (p.alive) p.gold += 20;
    for (const s of this.shots) {
      s.left -= 1;
      if (s.left > 0) continue;
      const aim = this.players[s.owner]!.angle;
      const target = this.players[(s.owner + 1 + (aim % (this.players.length - 1))) % this.players.length]!;
      target.hp -= (s.power + (this.draw() % 16)) >> 3;
    }
    this.shots = this.shots.filter((s) => s.left > 0);
  }

  hash(): number {
    let h = 0x811c9dc5;
    const mix = (v: number): void => {
      h = Math.imul(h ^ (v | 0), 0x01000193) >>> 0;
    };
    mix(this.t);
    mix(this.rng);
    for (const p of this.players) [p.alive ? 1 : 0, p.gold, p.hp, p.angle].forEach(mix);
    for (const s of this.shots) [s.owner, s.left, s.power].forEach(mix);
    return h;
  }
}
