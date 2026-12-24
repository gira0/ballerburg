// The talking head's clip reader and its choice of clip (P8.4j). The file and the EXE are made up here.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TICK_SECONDS } from '../src/sounds.js';
import {
  HeadShow, clipNumber, headPath, maskFrame, parseSks, readHeadRecord, tutorialRecord,
} from '../src/talkingHead.js';

function sks(frames: number[][]): Uint8Array {
  const head = 0x20 + 8 * frames.length + 8;
  const bytes = new Uint8Array(head + frames.reduce((n, f) => n + f.length, 0));
  const view = new DataView(bytes.buffer);
  bytes.set([...'SK10'].map((c) => c.charCodeAt(0)));
  [128, 128, 15, frames.length].forEach((v, i) => view.setUint32(4 + 4 * i, v, true));
  let at = head;
  frames.forEach((f, i) => {
    view.setUint32(0x20 + 8 * i, at, true);
    view.setUint32(0x24 + 8 * i, f.length, true);
    bytes.set(f, at);
    at += f.length;
  });
  return bytes;
}

test('the clip reader returns the pictures and the rounded time of one', () => {
  const clip = parseSks(sks([[1, 2, 3], [4, 5]]))!;
  assert.deepEqual([clip.width, clip.height, clip.frameMs], [128, 128, 66]);
  assert.deepEqual(clip.frames.map((f) => [...f]), [[1, 2, 3], [4, 5]]);
  assert.equal(parseSks(sks([[1, 2, 3]]).subarray(0, 0x30)), null); // cut off
  assert.equal(parseSks(new Uint8Array(64)), null);
});

test('a picture gets red and blue swapped and the alpha of the mask', () => {
  const frame = new Uint8ClampedArray([1, 2, 3, 255]);
  maskFrame(frame, new Uint8Array([9, 9, 9, 40]));
  assert.deepEqual([...frame], [3, 2, 1, 40]);
});

test('records, families and clip numbers', () => {
  const exe = new Uint8Array(0x130000);
  const view = new DataView(exe.buffer);
  exe.set([...'DIK'].map((c) => c.charCodeAt(0)), 0x1000);
  view.setUint32(0x11bd88 + 4, 0x401000, true); // family 1
  const at = 0x11a9d0 + 8 * 140;
  [160, 1, 1].forEach((v, i) => view.setInt16(at + 2 * i, v, true));
  assert.deepEqual(readHeadRecord(exe, 140), { ticks: 160, family: 'DIK', second: true });
  assert.equal(readHeadRecord(exe, 141), null); // family 0 has no name here
  assert.equal(readHeadRecord(exe, 0x277), null);
  assert.deepEqual([0, 1, 2, 3].map((r) => clipNumber(false, () => r)), [1, 2, 3, 1]);
  assert.deepEqual([0, 1, 2].map((r) => clipNumber(true, () => r)), [6, 7, 6]);
  assert.equal(headPath('DIK', 1024, 2), '1024/dik_0002.sks');
});

test('tutorial hints have the records before the other lines', () => {
  assert.equal(tutorialRecord('speech/a01a.mp3'), 0);
  assert.equal(tutorialRecord('speech/C11d.mp3'), 131);
  assert.equal(tutorialRecord('speech/kugelschlepper/h2011.mp3'), undefined);
});

test('clips follow each other until the time of the line is over', () => {
  let next = 0;
  const show = new HeadShow(() => next++);
  const shape = () => ({ frameMs: 66, frames: 15 });
  const ms = 32 * TICK_SECONDS * 1000; // about two clips
  show.start({ ticks: 32, family: 'DIK', second: false }, 0);
  assert.deepEqual(show.at(0, shape, 1024), { path: '1024/dik_0001.sks', frame: 0 });
  assert.deepEqual(show.at(989, shape, 1024), { path: '1024/dik_0001.sks', frame: 14 });
  assert.deepEqual(show.at(990, shape, 1024), { path: '1024/dik_0002.sks', frame: 0 });
  assert.equal(show.at(ms - 1, shape, 1024)!.path, '1024/dik_0003.sks');
  assert.equal(show.at(ms, shape, 1024), null);
  assert.equal(show.speaking, false);
  show.start({ ticks: 32, family: 'ZAU', second: true }, 0);
  assert.equal(show.at(0, () => undefined, 1024), null); // a missing file shows nothing
  assert.equal(show.speaking, true);
  show.stop();
  assert.equal(show.at(0, shape, 1024), null);
});
