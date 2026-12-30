// Plays the user's own speech clips on the browser page (P8.4c, P8.4da). mountSpeech() adds its controls below the sound
// panel and reads the clips from the Sound folder and the tables from the EXE that the page's pickers already get.
// It follows the match's events and ticks (speechMatch.ts). Without the files everything is silent.

import { mediaUrl } from './hostedBundle.js';
import { relativeKey } from './assetFolder.js';
import { TUTORIAL_CHAPTER } from './campaign/goals.js';
import { type Game } from './play.js';
import { settings, masterGain } from './settings.js';
import { VOLUME_STEPS, effectGain } from './sounds.js';
import { tutorialRecord } from './talkingHead.js';
import { MatchSpeech } from './speechMatch.js';
import { turnsEnabled } from './turns.js';
import {
  ACTION_COMMENT_LEVEL, MAX_COMMENT_LEVEL, SpeechGate, readSpeechTables, type SpeechEvent, type SpeechTables,
} from './speech.js';

export interface PageSpeech {
  /** Follows the match through its `onEvent` and `onTick`. */
  matchStarted(game: Game, side?: number): void;
  matchLeft(): void;
  /** Says a clip of the Sound folder at once, in place of a running line (the hints of the tutorials). */
  say(path: string): void;
  /** Told of each line that begins (its record number) and of a cut off one (null): the talking head (P8.4j). */
  onLine?: (record: number | null) => void;
  /** The clips started so far, newest last (for the headless check). */
  readonly spoken: readonly string[];
}

export function mountSpeech(
  panel: HTMLElement, soundFolder: HTMLInputElement, exeInput: HTMLInputElement,
): PageSpeech {
  let clips = new Map<string, File>();
  let tables: SpeechTables | null = null;
  let gate: SpeechGate | null = null;
  let followed: Game | null = null; // the running match
  const spoken: string[] = [];
  const voice = new Audio();
  voice.addEventListener('ended', release);

  const box = document.createElement('div');
  box.innerHTML = `
    <label>Speech <input type="range" data-speech="volume" min="0" max="${VOLUME_STEPS}" step="1"></label>
    <label>Comments <input type="range" data-speech="level" min="0" max="${MAX_COMMENT_LEVEL}" step="1"></label>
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
    page.onLine?.(null);
  }

  volume.addEventListener('input', () => settings.update({ speech: Number(volume.value) }));
  level.addEventListener('input', () => settings.update({ comments: Number(level.value) }));
  settings.follow((s) => {
    volume.value = String(s.speech);
    level.value = String(s.comments);
    voice.volume = masterGain(s.volume) * effectGain(s.speech);
  });

  function newGate(): void {
    gate = tables && new SpeechGate(tables, () => Math.floor(Math.random() * 0x8000));
  }

  /** `now` is the match's tick, `top` the highest comment level of its mode. */
  function say(lines: readonly SpeechEvent[], now: number, top: number): void {
    // Speech volume 0 stops the request before it counts (0x42bcf0).
    if (gate === null || clips.size === 0 || Number(volume.value) === 0) return;
    for (const event of lines) {
      const path = gate.request(event, now, Math.min(top, Number(level.value)));
      if (path !== null) play(path, gate.said);
    }
  }

  function play(path: string, record: number | undefined): void {
    const file = clips.get(path);
    if (file === undefined) return;
    release();
    page.onLine?.(record ?? null);
    voice.src = mediaUrl(file);
    spoken.push(path);
    if (spoken.length > 200) spoken.shift();
    voice.play().catch((e: Error) => {
      // AbortError: the match was left while the clip was loading.
      if (e.name !== 'AbortError') console.warn(`speech ${file.name}: ${e.message}`);
    });
  }

  soundFolder.addEventListener('change', () => {
    clips = new Map();
    for (const f of soundFolder.files ?? []) {
      // Picked alone, the Sound folder is the root; the bundle and the game folder have it as a folder.
      const key = relativeKey(f.webkitRelativePath).toLowerCase().replace(/^sound\//, '');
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

  const page: PageSpeech = {
    matchStarted(game, side = game.me) {
      stop();
      newGate();
      followed = game;
      // Nobody comments on a HotSeat match (0x42bcc5) or a tutorial (0x42bcdd), whose own hints come through say().
      const { chapter, level: number } = game.match;
      if (chapter === TUTORIAL_CHAPTER || turnsEnabled(chapter, number)) return;
      const top = game.match.sim.inputs.rules.action ? ACTION_COMMENT_LEVEL : MAX_COMMENT_LEVEL;
      const sight = () => game.weaponView?.() ?? true;
      const match = new MatchSpeech(side, () => Math.floor(Math.random() * 100), sight);
      say(match.start(game.match.sim), game.match.sim.clock, top);
      game.onNightShot = () => {
        if (followed === game) say(match.nightShot(game.match.sim), game.match.sim.clock, top);
      };
      game.onEvent = (e) => match.event(e, game.match.sim);
      // A match that was left may still be run by the page: it has nothing to say.
      game.onTick = () => {
        const lines = match.tick(game.match.sim);
        if (followed === game) say(lines, game.match.sim.clock, top);
      };
    },
    matchLeft() {
      stop();
      followed = null;
    },
    say: (path) => play(path, tutorialRecord(path)),
    spoken,
  };
  return page;
}
