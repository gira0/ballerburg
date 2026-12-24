// Finds the level records and plateau lists in the user's own converted cpr folder (npm run assets), by the
// names of manifest.json. Returns file paths only; the caller reads the bytes.

import { cprRecords } from '../assetFolder.js';
import { recordName, stageCount, type Mission } from './missions.js';

export function entryFiles(manifest: unknown): Map<string, string> {
  const out = new Map<string, string>();
  // Some plateau lists are not proper archive entries; the extractor keeps them as raw tables.
  for (const r of cprRecords(manifest) ?? []) if (r.status === 'entry' || r.status === 'raw-table') out.set(r.name, r.file);
  return out;
}

/** Paths of a mission's records, one per stage, or null when one is missing. */
export function missionFiles(files: ReadonlyMap<string, string>, m: Mission): string[] | null {
  const paths = Array.from({ length: stageCount(m) }, (_, k) => files.get(recordName(m.chapter, m.level, k + 1)));
  return paths.every((p) => p !== undefined) ? (paths as string[]) : null;
}

/** Path of a free-play mode's record, Lv8_<mode+1>_1. */
export const freeRecordFile = (files: ReadonlyMap<string, string>, mode: number): string | undefined =>
  files.get(recordName(8, mode + 1, 1));

/** Path of a start castle's list. */
export const plateauFile = (files: ReadonlyMap<string, string>, index: number): string | undefined =>
  files.get(`Data\\Plateaus\\plateau.${index}`);
