// Draws the advisor who speaks in the compass of the battle screen (P8.4j; notes/P8.4j-talking-heads.md): the compass disc
// once more with the clip on it, on top of everything else of the compass, as 0x465ae0 paints it. The clips are the
// player's own .sks files, the mask and the tables come from their game files. Without any of them nothing is drawn.

import { relativeKey } from '../assetFolder.js';
import type { GameFiles } from '../render/gameFiles.js';
import { decodeImage } from '../render/texFile.js';
import { HeadShow, clipNumber, headPath, maskFrame, parseSks, readHeadRecord, type HeadRecord } from '../talkingHead.js';
import * as L from './hudLayout.js';

const WIDTH = 1024, SIZE = 128;
const MASK = 'Images\\MenuItems\\1024TalkBlende.tga';
/** Where the clip lies in the 1024x768 screen's disc (0x465cd7: 845,46 on the disc at 841,43). */
const OFFSET: L.At = [845 - L.COMPASS.disc.at[0], 46 - L.COMPASS.disc.at[1]];

interface Decoded { frameMs: number; frames: number; pictures: HTMLCanvasElement[] }

export interface HeadView {
  /** A line begins (its record number) or is cut off (null). */
  line(record: number | null): void;
  /** Puts the head into a compass; `disc` is the address of the compass picture. */
  attach(compass: HTMLElement, disc: string): void;
}

export function mountHeads(input: HTMLInputElement, exeInput: HTMLInputElement, files: GameFiles): HeadView {
  let picked = new Map<string, File>();
  let exe: Uint8Array | null = null;
  let mask: Promise<Uint8Array | null> | null = null;
  const clips = new Map<string, Decoded | null>(); // null: still loading, or not readable
  const show = new HeadShow(() => Math.floor(Math.random() * 0x8000));
  const canvas = document.createElement('canvas');
  const [, , , width, height] = L.COMPASS.disc.part;
  canvas.width = width;
  canvas.height = height;
  canvas.dataset.hud = 'head';
  canvas.hidden = true;
  canvas.style.cssText = `position:absolute;left:${L.COMPASS.disc.at[0]}px;top:${L.COMPASS.disc.at[1]}px;z-index:1`;
  const disc = new Image();
  let running = false;

  async function loadMask(): Promise<Uint8Array | null> {
    mask ??= files.record(MASK).then((bytes) => {
      const image = decodeImage(0, bytes);
      return image.width === SIZE && image.height === SIZE ? image.rgba : null;
    }, () => null);
    const loaded = await mask;
    if (!loaded) mask = null; // the folder may be picked later
    return loaded;
  }

  async function load(path: string): Promise<void> {
    const file = picked.get(path);
    if (!file || clips.has(path)) return;
    clips.set(path, null);
    const [alpha, bytes] = await Promise.all([loadMask(), file.arrayBuffer()]);
    const clip = parseSks(new Uint8Array(bytes));
    if (!alpha || !clip || clip.width !== SIZE || clip.height !== SIZE) {
      clips.delete(path);
      return;
    }
    const pictures = await Promise.all(clip.frames.map(async (jpeg) => {
      const bitmap = await createImageBitmap(new Blob([jpeg.slice()], { type: 'image/jpeg' }));
      const picture = document.createElement('canvas');
      picture.width = picture.height = SIZE;
      const to = picture.getContext('2d', { willReadFrequently: true })!;
      to.drawImage(bitmap, 0, 0);
      bitmap.close();
      const data = to.getImageData(0, 0, SIZE, SIZE);
      maskFrame(data.data, alpha);
      to.putImageData(data, 0, 0);
      return picture;
    }));
    clips.set(path, { frameMs: clip.frameMs, frames: pictures.length, pictures });
  }

  /** The clips this line can take, so that the next one is there when the running one ends. */
  function preload(line: HeadRecord): void {
    const numbers = new Set([0, 1, 2].map((i) => clipNumber(line.second, () => i)));
    for (const n of numbers) {
      load(headPath(line.family, WIDTH, n)).catch((e: Error) => console.warn(`talking head: ${e.message}`));
    }
  }

  function draw(): void {
    const now = show.at(performance.now(), (path) => clips.get(path) ?? undefined, WIDTH);
    const picture = now && clips.get(now.path)?.pictures[now.frame];
    canvas.hidden = !picture || !disc.complete;
    if (picture && disc.complete) {
      const to = canvas.getContext('2d')!;
      to.clearRect(0, 0, width, height);
      to.drawImage(disc, 0, 0, width, height, 0, 0, width, height);
      to.drawImage(picture, OFFSET[0], OFFSET[1]);
    }
    running = show.speaking;
    if (running) requestAnimationFrame(draw);
  }

  input.addEventListener('change', () => {
    picked = new Map();
    clips.clear();
    for (const file of input.files ?? []) {
      const key = /(?:^|\/)(\d{4}\/[a-z]{3}_\d{4}\.sks)$/.exec(relativeKey(file.webkitRelativePath).toLowerCase());
      if (key) picked.set(key[1]!, file);
    }
  });
  exeInput.addEventListener('change', async () => {
    const file = exeInput.files?.[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    exe = bytes[0] === 0x4d && bytes[1] === 0x5a ? bytes : exe;
  });

  return {
    line(record) {
      const line = record === null || !exe ? null : readHeadRecord(exe, record);
      if (!line || picked.size === 0) {
        show.stop();
        canvas.hidden = true;
        return;
      }
      preload(line);
      show.start(line, performance.now());
      if (!running) {
        running = true;
        requestAnimationFrame(draw);
      }
    },
    attach(compass, url) {
      if (disc.getAttribute('src') !== url) disc.src = url;
      compass.append(canvas);
    },
  };
}
