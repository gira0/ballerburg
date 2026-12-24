// The player's options (P8.5i): volumes, speech comments, picture detail and keys, kept in this browser.
// The three volumes have the original's 8 steps (notes/P5.4-options.md), and picture detail its three words
// (TextureDetail, notes/P5.7-options-settings.md). The original has no key settings: choosing keys is the port's own.

import { VOLUME_STEPS } from './sounds.js';
import { MAX_COMMENT_LEVEL } from './speech.js';

export type Detail = 'low' | 'medium' | 'high';
export const DETAILS: readonly Detail[] = ['low', 'medium', 'high'];

/** What a key can do. The six aim names are those of touch.ts's AimStep. */
export const ACTIONS = {
  fire: { label: 'Fire', key: ' ' },
  left: { label: 'Turn weapon left', key: 'ArrowLeft' },
  right: { label: 'Turn weapon right', key: 'ArrowRight' },
  up: { label: 'Aim higher', key: 'ArrowUp' },
  down: { label: 'Aim lower', key: 'ArrowDown' },
  weaker: { label: 'Less power', key: '[' },
  stronger: { label: 'More power', key: ']' },
  turnLeft: { label: 'Turn view left', key: 'q' },
  turnRight: { label: 'Turn view right', key: 'e' },
  forward: { label: 'Move view forward', key: 'w' },
  back: { label: 'Move view back', key: 's' },
  moveLeft: { label: 'Move view left', key: 'a' },
  moveRight: { label: 'Move view right', key: 'd' },
  zoomIn: { label: 'Zoom in', key: '+' },
  zoomOut: { label: 'Zoom out', key: '-' },
  turnPiece: { label: 'Turn the piece to build', key: 'r' },
} as const;

export type Action = keyof typeof ACTIONS;
export type Keys = Readonly<Record<Action, string>>;

export interface Settings {
  /** Slider steps 0..VOLUME_STEPS. */
  readonly effects: number;
  readonly music: number;
  readonly speech: number;
  /** How much the advisors comment, 0..MAX_COMMENT_LEVEL. */
  readonly comments: number;
  readonly detail: Detail;
  readonly keys: Keys;
}

const DEFAULT_KEYS = Object.fromEntries(Object.entries(ACTIONS).map(([action, a]) => [action, a.key])) as Keys;

/** Placeholder volumes: the game keeps its own in settings.dat. */
export const DEFAULTS: Settings = { effects: 4, music: 4, speech: 4, comments: MAX_COMMENT_LEVEL, detail: 'high', keys: DEFAULT_KEYS };

/** Keys that keep their meaning: Escape cancels, Enter also fires, Tab moves between controls. */
const RESERVED = new Set(['Escape', 'Enter', 'Tab', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock', 'Dead', 'Unidentified']);

/** Letters count the same with and without Shift. */
export const normalKey = (key: string): string => (key.length === 1 ? key.toLowerCase() : key);

export const canBind = (key: string): boolean => key !== '' && !RESERVED.has(key);

/** What the key does, or undefined. */
export function actionFor(keys: Keys, key: string): Action | undefined {
  if (key === 'Enter') return 'fire';
  const wanted = normalKey(key);
  return (Object.keys(ACTIONS) as Action[]).find((action) => keys[action] === wanted);
}

/** Gives `action` the key. The action that had it gets the old key of this one, so no key does two things. */
export function bindKey(keys: Keys, action: Action, key: string): Keys {
  if (!canBind(key)) return keys;
  const wanted = normalKey(key);
  const next: Record<Action, string> = { ...keys };
  for (const other of Object.keys(ACTIONS) as Action[]) if (next[other] === wanted) next[other] = keys[action];
  next[action] = wanted;
  return next;
}

const KEY_NAMES: Readonly<Record<string, string>> = {
  ' ': 'Space', ArrowLeft: '\u2190', ArrowRight: '\u2192', ArrowUp: '\u2191', ArrowDown: '\u2193',
};

export const keyName = (key: string): string => KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key);

/** Reads stored options. Whatever is missing or not usable takes its default. */
export function parseSettings(text: string | null | undefined): Settings {
  let stored: Record<string, unknown> = {};
  try {
    const value: unknown = JSON.parse(text ?? '{}');
    if (typeof value === 'object' && value !== null) stored = value as Record<string, unknown>;
  } catch { /* not JSON: the defaults */ }
  const step = (name: 'effects' | 'music' | 'speech' | 'comments', max: number): number => {
    const v = stored[name];
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : DEFAULTS[name];
  };
  let keys = DEFAULT_KEYS;
  const picked = typeof stored.keys === 'object' && stored.keys !== null ? stored.keys as Record<string, unknown> : {};
  for (const action of Object.keys(ACTIONS) as Action[]) {
    const key = picked[action];
    if (typeof key === 'string') keys = bindKey(keys, action, key);
  }
  return {
    effects: step('effects', VOLUME_STEPS),
    music: step('music', VOLUME_STEPS),
    speech: step('speech', VOLUME_STEPS),
    comments: step('comments', MAX_COMMENT_LEVEL),
    detail: DETAILS.find((d) => d === stored.detail) ?? DEFAULTS.detail,
    keys,
  };
}

export const STORAGE_KEY = 'ballerburg.options';

export type TextStore = Pick<Storage, 'getItem' | 'setItem'>;

export class SettingsStore {
  current: Settings;
  private readonly listeners: ((s: Settings) => void)[] = [];

  /** Without a store (or with one that refuses) the options last as long as the page. */
  constructor(private readonly store?: TextStore) {
    this.current = parseSettings(this.read());
  }

  private read(): string | null {
    try { return this.store?.getItem(STORAGE_KEY) ?? null; } catch { return null; }
  }

  update(patch: Partial<Settings>): void {
    this.current = parseSettings(JSON.stringify({ ...this.current, ...patch }));
    try { this.store?.setItem(STORAGE_KEY, JSON.stringify(this.current)); } catch { /* storage full or refused */ }
    this.tell();
  }

  /** Takes what another tab of this browser stored. */
  reload(): void {
    this.current = parseSettings(this.read());
    this.tell();
  }

  /** Calls `listener` now and after every change. */
  follow(listener: (s: Settings) => void): void {
    this.listeners.push(listener);
    listener(this.current);
  }

  private tell(): void {
    for (const listener of this.listeners) listener(this.current);
  }
}

function browserStore(): TextStore | undefined {
  try { return typeof localStorage === 'undefined' ? undefined : localStorage; } catch { return undefined; }
}

/** The options of this page. */
export const settings = new SettingsStore(browserStore());

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === null || e.key === STORAGE_KEY) settings.reload();
  });
}
