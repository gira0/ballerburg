// The player's options (P8.5i): volumes, speech comments, picture detail and keys, kept in this browser.
// The three volumes have the original's 8 steps (notes/P5.4-options.md), and picture detail its three words
// (TextureDetail, notes/P5.7-options-settings.md). The default keys are the original's (P8.5m, notes/P8.5m-original-keys.md);
// the original has no key settings, so choosing other keys is the port's own.

import { VOLUME_STEPS } from './sounds.js';
import { MAX_COMMENT_LEVEL } from './speech.js';

export type Detail = 'low' | 'medium' | 'high';
export const DETAILS: readonly Detail[] = ['low', 'medium', 'high'];

/**
 * What a key can do. The six aim names are those of touch.ts's AimStep. The keys are the original's table (0x47eef0),
 * except the view keys on letters, [ ] and turnPiece, which are the port's own.
 */
export const ACTIONS = {
  fire: { label: 'Fire', key: ' ' },
  left: { label: 'Turn weapon or view left', key: 'ArrowLeft' },
  right: { label: 'Turn weapon or view right', key: 'ArrowRight' },
  up: { label: 'More powder (mortars: higher), tilt view', key: 'ArrowUp' },
  down: { label: 'Less powder (mortars: lower), tilt view', key: 'ArrowDown' },
  weaker: { label: 'Less power', key: '[' },
  stronger: { label: 'More power', key: ']' },
  reset: { label: "Last shot's aim; zoom in", key: 'Home' },
  impact: { label: 'Show the last hit; zoom out', key: 'End' },
  castleView: { label: 'My castle', key: 'F1' },
  weaponView: { label: 'Weapon view, previous weapon', key: 'F2' },
  prevWeapon: { label: 'Previous weapon', key: 'PageUp' },
  nextWeapon: { label: 'Next weapon', key: 'PageDown' },
  weapon1: { label: 'Weapon 1', key: '1' },
  weapon2: { label: 'Weapon 2', key: '2' },
  weapon3: { label: 'Weapon 3', key: '3' },
  weapon4: { label: 'Weapon 4', key: '4' },
  weapon5: { label: 'Weapon 5', key: '5' },
  weapon6: { label: 'Weapon 6', key: '6' },
  weapon7: { label: 'Weapon 7', key: '7' },
  weapon8: { label: 'Weapon 8', key: '8' },
  buildMenu: { label: 'Build buildings', key: 'F3' },
  weaponMenu: { label: 'Build weapons', key: 'F4' },
  autoRepair: { label: 'Automatic repair', key: 'F5' },
  research: { label: 'Research', key: 'F6' },
  magic: { label: 'Magic', key: 'F7' },
  mission: { label: 'Mission', key: 'F8' },
  support: { label: 'Send gold', key: 'F9' },
  options: { label: 'Options', key: 'F10' },
  repair: { label: 'Repair; turns a piece being placed', key: 'r' },
  pause: { label: 'Pause', key: 'p' },
  messages: { label: 'Message log', key: 'i' },
  turnLeft: { label: 'Turn view left', key: 'q' },
  turnRight: { label: 'Turn view right', key: 'e' },
  forward: { label: 'Move view forward', key: 'w' },
  back: { label: 'Move view back', key: 's' },
  moveLeft: { label: 'Move view left', key: 'a' },
  moveRight: { label: 'Move view right', key: 'd' },
  zoomIn: { label: 'Zoom in', key: '+' },
  zoomOut: { label: 'Zoom out', key: '-' },
  turnPiece: { label: 'Turn the piece to build', key: 't' },
} as const;

/** Actions that came with P8.5m: options stored before know nothing of them. */
const ADDED: readonly (keyof typeof ACTIONS)[] = [
  'reset', 'impact', 'castleView', 'weaponView', 'prevWeapon', 'nextWeapon', 'weapon1', 'weapon2', 'weapon3', 'weapon4', 'weapon5',
  'weapon6', 'weapon7', 'weapon8', 'buildMenu', 'weaponMenu', 'autoRepair', 'research', 'magic', 'mission', 'support', 'options',
  'repair', 'pause', 'messages',
];

export type Action = keyof typeof ACTIONS;
export type Keys = Readonly<Record<Action, string>>;

export interface Settings {
  /** Slider steps 0..VOLUME_STEPS. */
  readonly effects: number;
  readonly music: number;
  readonly speech: number;
  /** Master volume 0..100 over all sound and films; the port's own. */
  readonly volume: number;
  /** How much the advisors comment, 0..MAX_COMMENT_LEVEL. */
  readonly comments: number;
  readonly detail: Detail;
  readonly keys: Keys;
}

const DEFAULT_KEYS = Object.fromEntries(Object.entries(ACTIONS).map(([action, a]) => [action, a.key])) as Keys;

/** Placeholder volumes: the game keeps its own in settings.dat. */
export const DEFAULTS: Settings = { effects: 4, music: 4, speech: 4, volume: 50, comments: MAX_COMMENT_LEVEL, detail: 'high', keys: DEFAULT_KEYS };

/** What the master volume multiplies every sound with: squared, so that the slider's middle sounds like half. */
export const masterGain = (volume: number): number => (volume / 100) ** 2;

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

export const keyName = (key: string): string => (key === '' ? 'none' : KEY_NAMES[key] ?? (key.length === 1 ? key.toUpperCase() : key));

/** Reads stored options. Whatever is missing or not usable takes its default. */
export function parseSettings(text: string | null | undefined): Settings {
  let stored: Record<string, unknown> = {};
  try {
    const value: unknown = JSON.parse(text ?? '{}');
    if (typeof value === 'object' && value !== null) stored = value as Record<string, unknown>;
  } catch { /* not JSON: the defaults */ }
  const step = (name: 'effects' | 'music' | 'speech' | 'volume' | 'comments', max: number): number => {
    const v = stored[name];
    return typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : DEFAULTS[name];
  };
  let keys = DEFAULT_KEYS;
  const picked = typeof stored.keys === 'object' && stored.keys !== null ? stored.keys as Record<string, unknown> : {};
  const chosen = new Map<Action, string>();
  for (const action of Object.keys(ACTIONS) as Action[]) {
    const key = picked[action];
    if (typeof key === 'string') chosen.set(action, key);
  }
  // Options from before P8.5m hold every old default. R was the one for turning a piece; it is the original's repair key.
  if (picked.repair === undefined && chosen.get('turnPiece') === 'r') chosen.delete('turnPiece');
  // A key of the player stays the player's: a new action whose default it is gets no key.
  const taken = new Set([...chosen.values()].map(normalKey));
  const unbound = ADDED.filter((action) => (chosen.has(action) ? chosen.get(action) === '' : taken.has(keys[action])));
  keys = { ...keys, ...Object.fromEntries(unbound.map((action) => [action, ''])) };
  for (const [action, key] of chosen) keys = bindKey(keys, action, key);
  return {
    effects: step('effects', VOLUME_STEPS),
    music: step('music', VOLUME_STEPS),
    speech: step('speech', VOLUME_STEPS),
    volume: step('volume', 100),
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
