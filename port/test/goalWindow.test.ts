import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalWindowText } from '../src/campaign/page.js';

test('a mission shows the briefing of the game, anything else its lines apart', () => {
  const word = (index: number): string => `phrase ${index}`;
  assert.equal(goalWindowText({ kind: 'mission', mission: { chapter: 1, level: 1 } }, ['x'], word), 'phrase 530');
  assert.equal(goalWindowText({ kind: 'mission', mission: { chapter: 4, level: 8 } }, ['x'], word), 'phrase 561');
  assert.equal(goalWindowText({ kind: 'mission', mission: { chapter: 1, level: 1 } }, ['To win', 'x'], () => ''), 'To win @nx');
  assert.equal(goalWindowText(undefined, ['To win', 'x'], word), 'To win @nx');
});
