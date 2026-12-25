// HotSeat with the options of own rules (P8.5ha): the link carries them and reads back the same, two persons only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHotSeat, hotSeatQuery, type HotSeatChoice } from '../src/campaign/hotSeat.js';
import { HOTSEAT_PLAYERS, hotSeatRules, ownMode, parseOwn, presetRules, ownQuery, toggled, stepped } from '../src/campaign/ownRules.js';

const rules = (preset: 0 | 1) => hotSeatRules(presetRules(preset, HOTSEAT_PLAYERS), [0, undefined]);

test('the options of HotSeat are two persons in two teams with the same money', () => {
  const r = rules(0);
  assert.deepEqual(r.players.map((p) => [p.level, p.team, p.money]), [[0, 0, 2], [0, 1, 2]]);
  assert.equal(r.players[0]!.queen, 0);
  assert.equal('queen' in r.players[1]!, false, 'a random realm has no queen key');
  assert.equal(ownMode(r), 2);
  assert.equal(ownMode(rules(1)), 3);
});

test('a HotSeat link with own rules reads back the same rules and mode', () => {
  const own = stepped(toggled(rules(1), 'magic'), 'gold', 1);
  const choice: HotSeatChoice = { kind: 'hotseat', mode: 3, players: [1, 4], queens: [0, undefined], own, map: 5 };
  const back = parseHotSeat(new URLSearchParams(hotSeatQuery(choice)));
  assert.deepEqual(back?.own, own);
  assert.deepEqual([back?.mode, back?.players, back?.map], [3, [1, 4], 5]);
});

test('a HotSeat link whose mode does not match its rules is refused', () => {
  const choice: HotSeatChoice = { kind: 'hotseat', mode: 2, players: [0, 1], queens: [undefined, undefined], own: rules(1) };
  assert.equal(parseHotSeat(new URLSearchParams(hotSeatQuery({ ...choice, mode: 2 }))) === undefined, true);
});

test('own rules with a computer castle are not HotSeat rules, and two persons in one team are refused', () => {
  const r = rules(0);
  const sameTeam = { ...r, players: r.players.map((p) => ({ ...p, team: 0 })) };
  assert.equal(parseOwn(...(Object.values(ownQuery(sameTeam)) as [string, string])), undefined);
  const computer = { ...r, players: [r.players[0]!, { ...r.players[1]!, level: 3 }] };
  assert.notEqual(parseOwn(...(Object.values(ownQuery(computer)) as [string, string])), undefined, 'a match against a computer still reads');
});
