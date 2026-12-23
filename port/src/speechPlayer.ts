// Plays the user's own speech clips on the browser page (P8.4c). mountSpeech() adds its controls below the sound
// panel and reads the clips from the Sound folder and the tables from the EXE that the page's pickers already get.
// soundPlayer.ts reports each shot of a match with the time of its impact. Without the files everything is silent.

import { relativeKey } from './assetFolder.js';
import type { FiredShot, Game } from './play.js';
import { TICK_SECONDS, VOLUME_STEPS, effectGain } from './sounds.js';
import {
  MAX_COMMENT_LEVEL, SpeechGate, readSpeechTables, shotSpeech, type SpeechEvent, type SpeechTables,
} from './speech.js';

/** Placeholder: slider position at the start, as for the other volumes. */
const START_VOLUME = 4;

export interface PageSpeech {
  matchStarted(): void;
  matchLeft(): void;
  /** The lines for one shot. Call it right after the shot, while the castle is as the shot left it. */
  linesFor(game: Game, shot: FiredShot): SpeechEvent[];
  /** Asks for the lines `seconds` from now, at the impact. */
  later(lines: readonly SpeechEvent[], seconds: number): void;
  /** Drops the lines whose impact has not come yet. A line that is being said goes on. */
  cancelPending(): void;
  /** The clips started so far, newest last (for the headless check). */
  readonly spoken: readonly string[];
}

export function mountSpeech(
  panel: HTMLElement, soundFolder: HTMLInputElement, exeInput: HTMLInputElement,
): PageSpeech {
  let clips = new Map<string, File>();
  let tables: SpeechTables | null = null;
  let gate: SpeechGate | null = null;
  let begun: number | null = null; // performance.now() at the start of the match, null outside a match
  let timers: number[] = [];
  const spoken: string[] = [];
  const voice = new Audio();
  voice.addEventListener('ended', release);

  const box = document.createElement('div');
  box.innerHTML = `
    <label>Speech <input type="range" data-speech="volume" min="0" max="${VOLUME_STEPS}" step="1" value="${START_VOLUME}"></label>
    <label>Comments <input type="range" data-speech="level" min="0" max="${MAX_COMMENT_LEVEL}" step="1" value="${MAX_COMMENT_LEVEL}"></label>
    <span data-speech="status"></span>`;
  panel.append(box);
  const part = <T extends HTMLElement>(name: string): T => box.querySelector<T>(`[data-speech="${name}"]`)!;
  const volume = part<HTMLInputElement>('volume');
  const level = part<HTMLInputElement>('level');

  function release(): void {
    if (voice.src) URL.revokeObjectURL(voice.src);
    voice.removeAttribute('src');
  }

  function stop(): void {
    voice.pause();
    release();
  }

  const setVolume = (): void => { voice.volume = effectGain(Number(volume.value)); };
  volume.addEventListener('input', setVolume);
  setVolume();

  function newGate(): void {
    gate = tables && new SpeechGate(tables, () => Math.floor(Math.random() * 0x8000));
  }

  function say(lines: readonly SpeechEvent[]): void {
    // Speech volume 0 stops the request before it counts (0x42bcf0).
    if (gate === null || begun === null || clips.size === 0 || Number(volume.value) === 0) return;
    const now = Math.floor((performance.now() - begun) / 1000 / TICK_SECONDS);
    for (const event of lines) {
      const path = gate.request(event, now, Number(level.value));
      const file = path === null ? undefined : clips.get(path);
      if (path === null || file === undefined) continue;
      release();
      voice.src = URL.createObjectURL(file);
      spoken.push(path);
      if (spoken.length > 200) spoken.shift();
      voice.play().catch((e: Error) => {
        // AbortError: the match was left while the clip was loading.
        if (e.name !== 'AbortError') console.warn(`speech ${file.name}: ${e.message}`);
      });
    }
  }

  function cancelPending(): void {
    timers.forEach((t) => window.clearTimeout(t));
    timers = [];
  }

  soundFolder.addEventListener('change', () => {
    clips = new Map();
    for (const f of soundFolder.files ?? []) {
      const key = relativeKey(f.webkitRelativePath).toLowerCase();
      if (/^speech\/.+\.mp3$/.test(key)) clips.set(key, f);
    }
    part('status').textContent = clips.size > 0 ? `${clips.size} speech clips found.` : 'No speech clips in that folder.';
  });

  exeInput.addEventListener('change', async () => {
    const file = exeInput.files?.[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return; // the page itself reports the wrong file
    tables = readSpeechTables(bytes);
    newGate();
  });

  return {
    matchStarted() {
      cancelPending();
      stop();
      begun = performance.now();
      newGate();
    },
    matchLeft() {
      cancelPending();
      stop();
      begun = null;
    },
    linesFor(game, shot) {
      const { report, struck } = shot;
      if (report === null || struck === undefined) return [];
      const left = game.match.sides[report.target]!.cells.filter((c) => c.alive && c.type === struck.type).length;
      return shotSpeech(shot, left);
    },
    later(lines, seconds) {
      if (lines.length > 0) timers.push(window.setTimeout(() => say(lines), seconds * 1000));
    },
    cancelPending,
    spoken,
  };
}
