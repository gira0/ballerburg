import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MISSIONS } from '../src/campaign/missions.js';
import { chapterEndClip, findClip, missionClip } from '../src/videos.js';

test('ten missions start with a weapon clip, one each', () => {
  const clips = MISSIONS.flatMap((m) => { const c = missionClip(m); return c ? [`${m.chapter}_${m.level} ${c}`] : []; });
  assert.deepEqual(clips, [
    '1_2 LangerFritz', '1_6 Trebuchet', '2_1 AtlantischeBallista', '2_2 Feuerballista', '2_3 Zeppelin',
    '2_5 HeisseGina', '3_1 Doppelkanone', '3_2 DickeLuise', '4_1 Hoellenorgel', '4_2 Raketenwerfer2',
  ]);
});

test('only the last mission of a campaign ends with its clip', () => {
  const ends = MISSIONS.flatMap((m) => { const c = chapterEndClip(m); return c ? [`${m.chapter}_${m.level} ${c}`] : []; });
  assert.deepEqual(ends, ['1_8 Kampagne1', '2_8 Kampagne2', '3_8 Kampagne3', '4_8 Kampagne4']);
});

test('a clip is found by name, and left out when it is missing', () => {
  const files = [{ name: 'intro.WEBM' }, { name: 'Trebuchet.webm' }];
  assert.equal(findClip(files, 'Intro'), files[0]);
  assert.equal(findClip(files, 'Zeppelin'), undefined);
});
