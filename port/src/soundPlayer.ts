// Plays the user's own sound files on the browser page (P8.4b): effects through Web Audio, music as a stream.
// mountSounds() adds its own panel and listens to the page's folder and EXE pickers itself, so the page only
// reports what happens in the match. Without files, or before the first click, everything stays silent.

import { mediaUrl } from './hostedBundle.js';
import { cprRecords, relativeKey } from './assetFolder.js';
import { VIEW_CENTRE } from './castles.js';
import type { FiredShot, Game } from './play.js';
import {
  MENU_TRACK, SOUND, VOLUME_STEPS, effectGain, lossCue, readSoundTables, shotCues, soundFiles, streamGain, trackFile,
  type Cue, type SoundTables,
} from './sounds.js';
import { settings, masterGain } from './settings.js';
import { mountSpeech, type PageSpeech } from './speechPlayer.js';

export interface PageSounds {
  /** Follows a match: every shot of it is heard, and the level's track plays. The speech is that of castle `side`. */
  matchStarted(game: Game, level: number | undefined, side?: number): void;
  /** The round ended: the menu music plays again. */
  matchOver(): void;
  /** Leaves the match (another level is loaded). */
  matchLeft(): void;
  /** Music, effects and speech are quiet while a film runs (P8.4g). */
  film(running: boolean): void;
  /** Plays a shot fired outside a match. */
  shot(shot: FiredShot): void;
  /** The game's input error sound. */
  error(): void;
  /** The sound of a new message, and the clock in the last seconds of a turn. */
  message(): void;
  clock(): void;
  readonly speech: PageSpeech;
  /** What was started so far, newest last (for the headless check). */
  readonly played: readonly { index: number; at: number; seconds: number }[];
  /** File name of the running track, or null. */
  track(): string | null;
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
  /** Sounds of shots that still play or wait, with the number of their shot. */
  const waiting = new Map<AudioBufferSourceNode, { id: number | undefined; flight: boolean }>();
  let scene = 0; // counts matches: cues of an older one that are not decoded yet are dropped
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
    const master = masterGain(settings.current.volume);
    if (effects) effects.gain.value = master * effectGain(effectStep);
    stream.volume = master * streamGain(musicStep, effectStep);
    updateStream();
  }

  let filming = false;

  function updateStream(): void {
    const name = filming ? null : trackFile(track, Number(musicSlider.value) > 0);
    const file = (name && musicFiles.get(name.toLowerCase())) || null;
    if (file !== streamFile) {
      if (stream.src.startsWith('blob:')) URL.revokeObjectURL(stream.src);
      streamFile = file;
      if (file) stream.src = mediaUrl(file);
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
    scene += 1;
    for (const source of waiting.keys()) source.stop();
    waiting.clear();
  }

  async function shot(fired: FiredShot): Promise<void> {
    if (context === null || tables === null) return;
    const { id, stage } = fired;
    // The flight sound was started for the expected path; a ball that hits a building comes down sooner.
    if (stage === 'impact') {
      for (const [source, of] of waiting) if (of.flight && of.id === id) source.stop();
    }
    await playCues(shotCues(fired, tables, () => Math.floor(Math.random() * 4)), id);
  }

  async function playCues(cues: readonly Cue[], id?: number): Promise<void> {
    if (context === null) return;
    const mine = scene;
    const heard = context.currentTime;
    await Promise.all(cues.map(async (cue) => {
      const sound = await buffer(cue.index);
      if (sound === null || mine !== scene) return;
      // A sound that took longer to decode than its flight lasts is not worth starting.
      const zero = Math.max(heard, context!.currentTime - cue.at);
      if (cue.until !== undefined && heard + cue.until <= zero + cue.at) return;
      const source = start(cue, sound, zero);
      waiting.set(source, { id, flight: cue.until !== undefined });
      source.addEventListener('ended', () => waiting.delete(source));
    }));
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
      // Picked alone, the Sound folder is the root; the bundle and the game folder have it as a folder.
      const key = relativeKey(f.webkitRelativePath).toLowerCase().replace(/^sound\//, '');
      if (/^(atmos\/)?[^/]+\.mp3$/.test(key)) musicFiles.set(key, f);
    }
    showStatus();
    updateStream();
  });
  // The sliders here and those of the options (P8.5i) are the same values.
  effectSlider.addEventListener('input', () => settings.update({ effects: Number(effectSlider.value) }));
  musicSlider.addEventListener('input', () => settings.update({ music: Number(musicSlider.value) }));
  settings.follow((s) => {
    effectSlider.value = String(s.effects);
    musicSlider.value = String(s.music);
    setVolumes();
  });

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
    matchStarted(game, level, side) {
      silenceShots();
      track = level ?? MENU_TRACK;
      updateStream();
      game.onShot = (fired) => void shot(fired);
      speech.matchStarted(game, side);
      const hear = game.onEvent;
      let tick = -1;
      let heard: number[] = []; // buildings that fall in the same tick sound once
      game.onEvent = (e) => {
        hear?.(e);
        if (e.kind !== 'removal' || e.what.kind !== 'cell') return;
        const { sim } = game.match;
        const cue = lossCue(e.what.type, sim.castles[e.what.owner]!.start.col + VIEW_CENTRE);
        if (sim.clock !== tick) [tick, heard] = [sim.clock, []];
        if (heard.includes(cue.index)) return;
        heard.push(cue.index);
        void playCues([cue]);
      };
    },
    matchOver() {
      track = MENU_TRACK;
      updateStream();
    },
    matchLeft() {
      silenceShots();
      speech.matchLeft();
      track = MENU_TRACK;
      updateStream();
    },
    film(running) {
      filming = running;
      if (running) {
        silenceShots();
        speech.matchLeft();
      }
      updateStream();
    },
    shot: (fired) => void shot(fired),
    error: () => play(SOUND.error),
    message: () => play(SOUND.message),
    clock: () => play(SOUND.clock),
    played,
    speech,
    track: () => (stream.paused ? null : streamFile?.name ?? null),
  };
}
