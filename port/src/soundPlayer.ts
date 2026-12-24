// Plays the user's own sound files on the browser page (P8.4b): effects through Web Audio, music as a stream.
// mountSounds() adds its own panel and listens to the page's folder and EXE pickers itself, so the page only
// reports what happens in the match. Without files, or before the first click, everything stays silent.

import { cprRecords, relativeKey } from './assetFolder.js';
import { isOver, type FiredShot, type Game } from './play.js';
import {
  MENU_TRACK, SOUND, VOLUME_STEPS, effectGain, readSoundTables, shotCues, shotTimes, soundFiles, streamGain,
  trackFile, type Cue, type SoundTables,
} from './sounds.js';
import { mountSpeech, type PageSpeech } from './speechPlayer.js';
import type { SpeechEvent } from './speech.js';

/** Placeholder: slider positions at the start (the game keeps its own in the options file). */
const START_VOLUME = 4;

export interface PageSounds {
  /** Follows a match: every shot of it is heard, and the level's track plays until the round ends. */
  matchStarted(game: Game, level: number | undefined): void;
  /** Leaves the match (another level is loaded). */
  matchLeft(): void;
  /** Plays shots fired outside a match. */
  shots(shots: readonly FiredShot[]): void;
  /** The game's input error sound. */
  error(): void;
  /** What was started so far, newest last (for the headless check). */
  readonly played: readonly { index: number; at: number; seconds: number }[];
  /** File name of the running track, or null. */
  track(): string | null;
  /** The comments on the shots of a match (P8.4c). */
  readonly speech: PageSpeech;
}

export function mountSounds(
  panel: HTMLElement, folderInput: HTMLInputElement, exeInput: HTMLInputElement,
): PageSounds {
  let context: AudioContext | null = null;
  let effects: GainNode | null = null;
  let tables: SoundTables | null = null;
  let effectFiles = new Map<number, File>();
  let buffers = new Map<number, Promise<AudioBuffer | null>>();
  let musicFiles = new Map<string, File>();
  let waiting: AudioBufferSourceNode[] = [];
  let turn = 0; // a newer turn drops the cues of an older one that are not decoded yet
  let track = MENU_TRACK;
  const played: { index: number; at: number; seconds: number }[] = [];
  const stream = new Audio();
  stream.loop = true;
  let streamFile: File | null = null;

  panel.innerHTML = `
    <div>Music: choose the <code>Sound</code> folder of your game disc (optional):
      <input type="file" data-sound="folder" webkitdirectory></div>
    <div><label>Effects <input type="range" data-sound="effects" min="0" max="${VOLUME_STEPS}" step="1"></label>
      <label>Music <input type="range" data-sound="music" min="0" max="${VOLUME_STEPS}" step="1"></label>
      (music at 0 plays the level's atmosphere)</div>
    <div data-sound="status"></div>`;
  const part = <T extends HTMLElement>(name: string): T => panel.querySelector<T>(`[data-sound="${name}"]`)!;
  const effectSlider = part<HTMLInputElement>('effects');
  const musicSlider = part<HTMLInputElement>('music');
  const musicInput = part<HTMLInputElement>('folder');
  const speech = mountSpeech(panel, musicInput, exeInput);
  effectSlider.value = musicSlider.value = String(START_VOLUME);

  function showStatus(): void {
    part('status').textContent = [
      effectFiles.size > 0 ? `${effectFiles.size} sound effects found.` : 'No sound effects yet: choose the cpr folder above.',
      tables ? '' : 'Shots are silent until you choose Ballerburg.exe.',
      musicFiles.size > 0 ? `${musicFiles.size} music and atmosphere files found.` : '',
    ].join(' ').trim();
  }

  // Browsers allow sound only after the user did something on the page.
  function unlock(): void {
    if (context === null) {
      context = new AudioContext();
      effects = context.createGain();
      effects.connect(context.destination);
      setVolumes();
    }
    if (context.state === 'suspended') void context.resume();
    updateStream();
  }

  function setVolumes(): void {
    const effectStep = Number(effectSlider.value);
    const musicStep = Number(musicSlider.value);
    if (effects) effects.gain.value = effectGain(effectStep);
    stream.volume = streamGain(musicStep, effectStep);
    updateStream();
  }

  function updateStream(): void {
    const name = trackFile(track, Number(musicSlider.value) > 0);
    const file = (name && musicFiles.get(name.toLowerCase())) || null;
    if (file !== streamFile) {
      if (stream.src) URL.revokeObjectURL(stream.src);
      streamFile = file;
      if (file) stream.src = URL.createObjectURL(file);
      else {
        stream.pause();
        stream.removeAttribute('src');
      }
    }
    if (file && context && stream.paused) {
      stream.play().catch((e: Error) => {
        // AbortError: a newer track replaced this one while it was loading.
        if (e.name !== 'AbortError') console.warn(`music ${file.name}: ${e.message}`);
      });
    }
  }

  function buffer(index: number): Promise<AudioBuffer | null> {
    let loaded = buffers.get(index);
    if (loaded === undefined) {
      const file = effectFiles.get(index);
      const ctx = context;
      loaded = file && ctx
        ? file.arrayBuffer().then((b) => ctx.decodeAudioData(b)).catch((e: Error) => {
          console.warn(`sound ${file.name}: ${e.message}`);
          return null;
        })
        : Promise.resolve(null);
      buffers.set(index, loaded);
    }
    return loaded;
  }

  function start(cue: Cue, sound: AudioBuffer, zero: number): AudioBufferSourceNode {
    const source = context!.createBufferSource();
    source.buffer = sound;
    const pan = context!.createStereoPanner();
    pan.pan.value = cue.pan;
    source.connect(pan).connect(effects!);
    source.start(zero + cue.at);
    if (cue.until !== undefined) source.stop(zero + cue.until);
    played.push({ index: cue.index, at: cue.at, seconds: sound.duration });
    if (played.length > 200) played.shift();
    return source;
  }

  function play(index: number): void {
    if (context === null) return;
    void buffer(index).then((sound) => {
      if (sound) start({ index, at: 0, pan: 0 }, sound, context!.currentTime);
    });
  }

  function silenceShots(): void {
    turn += 1;
    for (const source of waiting) source.stop();
    waiting = [];
    speech.cancelPending();
  }

  /** `lines[i]` are the comments on shot i. */
  async function shots(fired: readonly FiredShot[], lines: readonly SpeechEvent[][] = []): Promise<void> {
    silenceShots();
    if (context === null || tables === null) return;
    const mine = turn;
    const cues = shotCues(fired, tables, () => Math.floor(Math.random() * 4));
    const sounds = await Promise.all(cues.map((c) => buffer(c.index)));
    if (mine !== turn) return;
    const zero = context.currentTime;
    cues.forEach((cue, i) => {
      const sound = sounds[i];
      if (sound) waiting.push(start(cue, sound, zero));
    });
    shotTimes(fired).forEach((time, i) => speech.later(lines[i] ?? [], time.until));
  }

  folderInput.addEventListener('change', async () => {
    const files = new Map([...folderInput.files ?? []].map((f) => [relativeKey(f.webkitRelativePath), f]));
    if (files.size === 0) return;
    let found = new Map<number, File>();
    for (const [key, file] of files) {
      if (key !== 'manifest.json' && !key.endsWith('/manifest.json')) continue;
      let records;
      try { records = cprRecords(JSON.parse(await file.text())); } catch { continue; } // not JSON: not a manifest
      const base = key.slice(0, key.length - 'manifest.json'.length);
      const here = new Map<number, File>();
      for (const [index, path] of soundFiles(records ?? [])) {
        const sound = files.get(base + path);
        if (sound) here.set(index, sound);
      }
      if (here.size > found.size) found = here;
    }
    effectFiles = found;
    buffers = new Map();
    showStatus();
  });

  exeInput.addEventListener('change', async () => {
    const file = exeInput.files?.[0];
    if (!file) return;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return; // the page itself reports the wrong file
    tables = readSoundTables(bytes);
    showStatus();
  });

  musicInput.addEventListener('change', () => {
    musicFiles = new Map();
    for (const f of musicInput.files ?? []) {
      const key = relativeKey(f.webkitRelativePath).toLowerCase();
      if (/^(atmos\/)?[^/]+\.mp3$/.test(key)) musicFiles.set(key, f);
    }
    showStatus();
    updateStream();
  });
  effectSlider.addEventListener('input', setVolumes);
  musicSlider.addEventListener('input', setVolumes);

  // Buttons and menus sound like the game's (notes/P5.6c-sound-index-writers.md section 1). Disabled ones are silent.
  const control = (e: Event): HTMLButtonElement | HTMLSelectElement | null => {
    const el = (e.target as Element | null)?.closest?.<HTMLButtonElement | HTMLSelectElement>('button, select');
    return el && !el.disabled ? el : null;
  };
  let hovered: Element | null = null;
  document.addEventListener('mouseover', (e) => {
    const el = control(e);
    if (el && el !== hovered) play(SOUND.hover);
    hovered = el;
  });
  document.addEventListener('mousedown', (e) => {
    unlock();
    if (control(e)?.tagName === 'SELECT') play(SOUND.popupOpen);
  });
  document.addEventListener('keydown', unlock);
  // Capture: heard before the click handler disables the button.
  document.addEventListener('click', (e) => {
    const el = control(e);
    if (el?.tagName !== 'BUTTON') return;
    unlock();
    play(el.id === 'start' || el.id === 'restart' ? SOUND.start : SOUND.click);
  }, true);
  document.addEventListener('change', (e) => { if (control(e)?.tagName === 'SELECT') play(SOUND.popupChoose); });

  showStatus();

  return {
    matchStarted(game, level) {
      silenceShots();
      speech.matchStarted();
      track = level ?? MENU_TRACK;
      updateStream();
      let fired: FiredShot[] = [];
      let lines: SpeechEvent[][] = [];
      game.onShot = (shot) => {
        fired.push(shot);
        lines.push(speech.linesFor(game, shot));
        if (fired.length > 1) return;
        // The CPU answers inside the same call: collect the whole turn, then play it in order.
        queueMicrotask(() => {
          const all = fired;
          const said = lines;
          fired = [];
          lines = [];
          void shots(all, said);
          if (isOver(game)) {
            track = MENU_TRACK;
            updateStream();
          }
        });
      };
    },
    matchLeft() {
      silenceShots();
      speech.matchLeft();
      track = MENU_TRACK;
      updateStream();
    },
    shots: (fired) => void shots(fired),
    error: () => play(SOUND.error),
    played,
    speech,
    track: () => (stream.paused ? null : streamFile?.name ?? null),
  };
}
