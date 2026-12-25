// The support and options pages, the sound options, the turn clock and the target on the second map (P8.4fp), against the
// original's code run in an emulator (tools_src/hud_pages_vectors.py).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { clockBeeps, cutToWidth, SOUND_ROWS, SOUND_STEP_MS, soundBar, soundStep, supportOpen, supportRows, turnSeconds } from '../src/ui/hudPages.js';
import { LEFT, MAPS, TARGET_ARROWS } from '../src/ui/hudLayout.js';
import { TEAM_COLOURS } from '../src/ui/hudGauges.js';
import { mapTurn, targetMark } from '../src/ui/hudMaps.js';
import { MessageLog } from '../src/ui/messages.js';
import type { CastleStart } from '../src/castles.js';
import type { SimCastle } from '../src/sim/state.js';

const PALACE_GROUP = 16, TREASURY_GROUP = 10;

interface Golden {
  support: { me: number; palaces: boolean[]; treasury: boolean; gold: number; purse: number; crests: number[]; left: boolean;
    rows: [number, number][]; texts: [number, number, number, number][] }[];
  lock: [number, number, number, number, number][];
  sound: { states: { values: number[]; bars: number[][]; off: number[] }[] };
  held: [number, number[], number[][]][];
  message: [number, number[]][];
  clock: { level: number; turn: number; limit: number; superweapons: number[]; seen: [number, [number, number][], number[]][] }[];
  home: [number, number, number];
  target: { start: [number, number, number]; weapon: number; at: [number, number]; down: boolean; marks: (string | number)[][] }[];
}
const golden = JSON.parse(readFileSync(new URL('../../../tools_src/golden/hud_pages.json', import.meta.url), 'utf8')) as Golden;

const castle = (palace: boolean, treasury: boolean) => {
  const finished = new Uint8Array(18);
  finished[PALACE_GROUP] = Number(palace);
  finished[TREASURY_GROUP] = Number(treasury);
  return { finished, building: new Uint8Array(18), gift: undefined };
};
const start = ([type, col, row]: readonly number[]): CastleStart => ({ type, col, row }) as CastleStart;

test('the support page lists the castles that stand, in their colours, and is off without gold or Schatzkammer', () => {
  for (const { me, palaces, treasury, gold, purse, crests, left, rows, texts } of golden.support) {
    const castles = palaces.map((palace, side) => castle(palace, side === me && treasury));
    const shown = supportRows(castles, me, { ...castles[me]!, wealth: { gold, account: purse } });
    assert.deepEqual(shown.map(({ side, on }) => [side, Number(on)]), rows);
    assert.equal(left, shown.length === 0);
    // The painter runs with the list closed.
    assert.deepEqual(texts.map(([x, y, colour]) => [x, y, colour]), left ? [] : shown.map(({ side }, i) => [
      LEFT.closed + 1 + LEFT.menuText[0], LEFT.y + LEFT.menuText[1] - i * LEFT.pitch, 0xff000000 + TEAM_COLOURS[crests[side]!]!]));
  }
});

test('the support button of the right edge', () => {
  for (const [treasury, busy, chapter, locked] of golden.lock) {
    const own = { ...castle(true, treasury === 1), gift: (busy ? {} : undefined) as SimCastle['gift'] };
    assert.equal(supportOpen(own, chapter), locked === 0, `${treasury} ${busy} ${chapter}`);
  }
});

test('a name is cut to the entry', () => {
  const length = (text: string): number => 10 * text.length;
  assert.equal(cutToWidth('an Burg', 70, length), 'an Burg');
  assert.equal(cutToWidth('an Burg', 69, length), 'an Bur');
});

/** The original's bytes in the order of the rows: it stores music first, and the volumes 16 a step. */
const inRows = ([music, effects, speech, comments]: readonly number[]): number[] => [effects! >> 4, music! >> 4, speech! >> 4, comments!];

test('the sound options show and change the values like the original', () => {
  for (const { values, bars, off } of golden.sound.states) {
    inRows(values).forEach((value, i) => {
      const { most } = SOUND_ROWS[i]!;
      assert.equal(soundBar(value, most), bars[i]![2]);
      assert.deepEqual([value === 0, value === most].map(Number), off.slice(2 * i, 2 * i + 2));
    });
  }
  for (const [button, values, seen] of golden.held) {
    const row = button >> 1, by = button & 1 ? 1 : -1, now = inRows(values);
    let last = 0;
    for (const [ms, ...after] of seen) {
      if (ms! - last >= SOUND_STEP_MS) {
        now[row] = soundStep(now[row]!, by, SOUND_ROWS[row]!.most);
        last = ms!;
      }
      assert.deepEqual(now, inRows(after), `button ${button} at ${ms}`);
    }
  }
});

test('every message is heard, except before the first tick', () => {
  for (const [clock, sounds] of golden.message) {
    const log = new MessageLog();
    let heard = 0;
    log.onMessage = () => { heard += 1; };
    log.add('abc', clock);
    assert.equal(heard, sounds.length);
  }
});

test('the turn clock counts down and beeps in its last ten seconds', () => {
  for (const { level, turn, limit, superweapons, seen } of golden.clock) {
    let last = limit;
    for (const [second, numbers, sounds] of seen) {
      if (level <= 8) {
        assert.deepEqual([numbers, sounds], [[], []]);
        continue;
      }
      const left = turnSeconds(turn, limit, 16 * second + 5);
      assert.equal(left, numbers[0]![0]);
      assert.equal(clockBeeps(last, left), sounds.length > 0);
      assert.equal(numbers.length, superweapons.some(Boolean) ? 2 : 1);
      last = left;
    }
  }
});

test('the weapon view marks the last target on the second map', () => {
  const home = start(golden.home), [mapX, mapY] = MAPS.enemy;
  for (const { start: at, weapon, at: target, down, marks } of golden.target) {
    if (!down) {
      assert.deepEqual(marks, []);
      continue;
    }
    const other = start(at);
    const mark = targetMark(mapTurn(home, other), other, weapon, target);
    const x = mapX + mark.x, y = mapY + mark.y;
    if (mark.kind === 'disc') assert.deepEqual(marks, [['disc', x, y, mark.radius]]);
    else if (mark.kind === 'point') assert.deepEqual(marks, [['point', x - 1, y - 1, 3, 3]]);
    else {
      const [, sx, sy, w, h] = TARGET_ARROWS[mark.way]!;
      assert.deepEqual(marks, [['arrow', x - (w >> 1), y - (h >> 1), w, h, sx, sy]]);
    }
  }
});
