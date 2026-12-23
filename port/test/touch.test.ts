import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ELEVATION_MAX, POWER_MAX, POWER_MIN } from '../src/aim.js';
import { AIM_KEYS, HOLD_DELAY, HOLD_FAST, HOLD_INTERVAL, HOLD_SLOW_STEPS, HoldRepeat, clickFires, stepAim } from '../src/touch.js';

/** Fake clock: runs due timers in order. */
class Clock {
  now = 0;
  private next = 1;
  private readonly due = new Map<number, { at: number; run: () => void }>();
  set(run: () => void, ms: number): number {
    this.due.set(this.next, { at: this.now + ms, run });
    return this.next++;
  }
  clear(id: number): void { this.due.delete(id); }
  get pending(): number { return this.due.size; }
  advance(ms: number): void {
    const end = this.now + ms;
    for (;;) {
      const first = [...this.due].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!first) break;
      this.due.delete(first[0]);
      this.now = first[1].at;
      first[1].run();
    }
    this.now = end;
  }
}

test('aim steps change one value, wrap the heading and clamp the rest', () => {
  const aim = { heading: 0, elevation: 300, power: 20 };
  assert.deepEqual(stepAim(aim, 'left'), { ...aim, heading: 4032 });
  assert.deepEqual(stepAim(aim, 'right'), { ...aim, heading: 64 });
  assert.deepEqual(stepAim(aim, 'up'), { ...aim, elevation: 316 });
  assert.deepEqual(stepAim(aim, 'down'), { ...aim, elevation: 284 });
  assert.deepEqual(stepAim(aim, 'stronger'), { ...aim, power: 21 });
  assert.deepEqual(stepAim(aim, 'weaker'), { ...aim, power: 19 });
  assert.equal(stepAim({ ...aim, elevation: ELEVATION_MAX }, 'up').elevation, ELEVATION_MAX);
  assert.equal(stepAim({ ...aim, elevation: 0 }, 'down').elevation, 0);
  assert.equal(stepAim({ ...aim, power: POWER_MAX }, 'stronger').power, POWER_MAX);
  assert.equal(stepAim({ ...aim, power: POWER_MIN }, 'weaker').power, POWER_MIN);
  assert.equal(new Set(Object.values(AIM_KEYS)).size, 6, 'every step has a key');
});

test('a held button steps at once, repeats after the delay and stops on release', () => {
  const clock = new Clock();
  const hold = new HoldRepeat(clock);
  let n = 0;
  hold.start(() => { n += 1; });
  assert.equal(n, 1);
  clock.advance(HOLD_DELAY - 1);
  assert.equal(n, 1, 'a tap is one step');
  clock.advance(1 + 3 * HOLD_INTERVAL);
  assert.equal(n, 5);
  clock.advance((HOLD_SLOW_STEPS - 4) * HOLD_INTERVAL);
  assert.equal(n, 1 + HOLD_SLOW_STEPS);
  clock.advance(10 * HOLD_FAST);
  assert.equal(n, 11 + HOLD_SLOW_STEPS, 'then it speeds up');
  hold.stop();
  clock.advance(1000);
  assert.equal(n, 11 + HOLD_SLOW_STEPS);
  assert.equal(clock.pending, 0);
});

test('a second start replaces the first, and a step may stop the repeat itself', () => {
  const clock = new Clock();
  const hold = new HoldRepeat(clock);
  let a = 0;
  let b = 0;
  hold.start(() => { a += 1; });
  hold.start(() => { b += 1; if (b === 3) hold.stop(); });
  clock.advance(5000);
  assert.equal(a, 1);
  assert.equal(b, 3);
  assert.equal(clock.pending, 0);
});

test('only a mouse click on the level fires', () => {
  assert.equal(clickFires('mouse'), true);
  assert.equal(clickFires(''), true, 'unknown device: as before');
  assert.equal(clickFires('touch'), false);
  assert.equal(clickFires('pen'), false);
});
