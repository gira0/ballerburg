// Running matches on disk, one file per room, one JSON record per line (P8.6ag). Turns are appended as they are sent;
// a new match state rewrites the file. It survives a restart of the relay process, not a power cut (no fsync).
// The files hold the seat tokens, so only the owner may read them.
import { createHash } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { RoomRecord, RoomStore } from './room.js';

const SUFFIX = '.jsonl';

export function fileStore(dir: string, warn: (message: string) => void = console.warn): RoomStore {
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  // Room names are the players' text: never part of a path.
  const path = (room: string): string => join(dir, `${createHash('sha256').update(room).digest('hex')}${SUFFIX}`);
  const lines = (records: readonly RoomRecord[]): string => records.map((r) => `${JSON.stringify(r)}\n`).join('');
  /** A full disk must not end the matches that are running. */
  const attempt = (what: () => void): void => {
    try {
      what();
    } catch (error) {
      warn(`match not stored: ${(error as Error).message}`);
    }
  };
  return {
    write: (room, records) => attempt(() => {
      const file = path(room);
      writeFileSync(`${file}.new`, lines(records), { mode: 0o600 });
      renameSync(`${file}.new`, file);
    }),
    append: (room, record) => attempt(() => appendFileSync(path(room), lines([record]), { mode: 0o600 })),
    remove: (room) => attempt(() => rmSync(path(room), { force: true })),
    load: () => readdirSync(dir).filter((name) => name.endsWith(SUFFIX)).map((name) => {
      const records: RoomRecord[] = [];
      for (const line of readFileSync(join(dir, name), 'utf8').split('\n')) {
        if (line === '') continue;
        try {
          records.push(JSON.parse(line) as RoomRecord);
        } catch {
          break; // a line cut off when the process ended
        }
      }
      return records;
    }),
  };
}
