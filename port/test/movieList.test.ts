import assert from 'node:assert/strict';
import { test } from 'node:test';
import { missionIndex } from '../src/campaign/missions.js';
import { MOVIES, listedMovies } from '../src/movieList.js';

const bit = (chapter: number, level: number): number => 2 ** missionIndex({ chapter, level });

test('the list holds the Intro and the 14 unlockable clips, and no Superwaffe', () => {
  assert.equal(MOVIES.length, 15);
  assert.equal(new Set(MOVIES.map((m) => m.clip)).size, 15);
  assert.ok(!MOVIES.some((m) => m.clip === 'Superwaffe'));
});

test('a new profile lists only the Intro', () => {
  assert.deepEqual(listedMovies(0).map((m) => m.clip), ['Intro']);
});

test('winning a mission lists its weapon clip; winning level 8 lists the campaign film', () => {
  assert.deepEqual(listedMovies(bit(1, 2)).map((m) => m.clip), ['Intro', 'LangerFritz']);
  assert.deepEqual(listedMovies(bit(1, 8)).map((m) => m.clip), ['Intro', 'Kampagne1']);
  assert.ok(!listedMovies(bit(1, 1)).some((m) => m.clip === 'LangerFritz'));
});

test('every unlockable clip is listed with all missions won', () => {
  let mask = 0;
  for (let c = 1; c <= 4; c++) for (let l = 1; l <= 8; l++) mask |= bit(c, l);
  assert.equal(listedMovies(mask).length, 15);
});
