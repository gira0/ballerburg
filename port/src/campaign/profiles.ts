// Player profiles and campaign progress (P8.5f; P2.9c, P4.21d). The game keeps ten slots in Data/Spieler.dat;
// the port keeps the same facts in the browser's storage.

import { isUnlocked, missionIndex, type Mission } from './missions.js';

export const PROFILE_SLOTS = 10;
export const NAME_LENGTH = 15;
export const STORAGE_KEY = 'ballerburg.profiles.v1';

export interface Profile {
  name: string;
  /** Bit per won mission (missions.ts). */
  mask: number;
  /** Best time in units per mission index; lower is better. */
  best: Record<number, number>;
  /** Number of the coat of arms, 0..15; the first one where it is missing (P8.4h). */
  emblem?: number;
  /** Medals: two bits per category (records.ts); absent in older saves. */
  medals?: number;
}

export interface Profiles {
  list: Profile[];
  /** Index of the selected profile, or -1 when there is none. */
  active: number;
}

export type KeyValue = Pick<Storage, 'getItem' | 'setItem'>;

function isProfile(p: unknown): p is Profile {
  const o = p as Profile;
  return typeof o === 'object' && o !== null && typeof o.name === 'string' && Number.isInteger(o.mask)
    && typeof o.best === 'object' && o.best !== null;
}

/** Stored profiles. Missing or damaged storage gives an empty list. */
export function loadProfiles(store: KeyValue): Profiles {
  try {
    const raw = JSON.parse(store.getItem(STORAGE_KEY) ?? 'null') as Partial<Profiles> | null;
    const list = Array.isArray(raw?.list) ? raw.list.filter(isProfile).slice(0, PROFILE_SLOTS) : [];
    const active = typeof raw?.active === 'number' && list[raw.active] !== undefined ? raw.active : list.length - 1;
    return { list, active };
  } catch {
    return { list: [], active: -1 };
  }
}

export function saveProfiles(store: KeyValue, p: Profiles): void {
  store.setItem(STORAGE_KEY, JSON.stringify(p));
}

/** Adds a profile and selects it. */
export function addProfile(p: Profiles, name: string, emblem?: number): Profiles {
  if (p.list.length >= PROFILE_SLOTS) throw new Error('All ten profile slots are in use.');
  const trimmed = name.trim().slice(0, NAME_LENGTH) || 'Player';
  return { list: [...p.list, { name: trimmed, mask: 0, best: {}, ...(emblem === undefined ? {} : { emblem }) }], active: p.list.length };
}

export function selectProfile(p: Profiles, i: number): Profiles {
  if (p.list[i] === undefined) throw new RangeError('no such profile');
  return { ...p, active: i };
}

/** The selected profile cannot be deleted (P4.21d). */
export function deleteProfile(p: Profiles, i: number): Profiles {
  if (p.list[i] === undefined || i === p.active) throw new Error('This profile cannot be deleted.');
  return { list: p.list.filter((_, k) => k !== i), active: i < p.active ? p.active - 1 : p.active };
}

/** Records a won mission for the selected profile. A locked mission cannot be won. */
export function recordWin(p: Profiles, m: Mission, units: number): Profiles {
  const cur = p.list[p.active];
  if (cur === undefined) throw new Error('No profile selected.');
  if (!isUnlocked(cur.mask, m)) throw new Error('That mission is locked.');
  const k = missionIndex(m);
  const next: Profile = {
    ...cur,
    mask: (cur.mask | (1 << k)) >>> 0,
    best: { ...cur.best, [k]: Math.min(units, cur.best[k] ?? units) },
  };
  return { ...p, list: p.list.map((q, i) => (i === p.active ? next : q)) };
}
