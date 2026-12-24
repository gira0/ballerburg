// The action queue of a match (P8.3p): pump 0x4079a0, insert 0x407680, cancel 0x4077d0 (removal.ts cancelActions).
// Everything that takes time is one record in one list: orders to build, buy, repair and tear down, launches and
// balls in flight. The list is sorted by start tick; records with the same start keep the order they came in.
// Checked against the original pump in an emulator (tools_src/match_queue_vectors.py).

import type { CastleAction } from '../removal.js';

/** States of a record (byte +0x0c), the index into the game's handler tables 0x5184a0, 0x5184d8 and 0x518510. */
export const STATE = {
  build: 0, weapon: 1, upgrade: 2, repair: 3, remove: 4, steer: 5, ball: 6, impact: 7, spell: 8, research: 9, launch: 10, cancelResearch: 11,
  /** A bomb comes on board of a zeppelin. The game has a ball of type 0x12 for it. */
  load: 12,
} as const;

export interface QueueRecord extends CastleAction {
  /** Tick of the start handler. */
  readonly start: number;
  /** Tick of the end handler; the record leaves the queue there. A handler may move it. */
  end: number;
}

/** Puts a record behind all records that start no later. */
export function insert<R extends QueueRecord>(queue: R[], record: R): void {
  let i = queue.length;
  while (i > 0 && queue[i - 1]!.start > record.start) i -= 1;
  queue.splice(i, 0, record);
}

export interface Handlers<R> {
  /** On the start tick (table 0x5184a0). */
  start(record: R): void;
  /** On every later tick up to the end tick (table 0x5184d8). */
  tick(record: R): void;
  /** After either of them when the record ends on this tick (table 0x518510). */
  end(record: R): void;
}

/**
 * One run of the pump at tick `now`. `world.actions` may change while it runs: handlers add records (which start
 * later than `now`, so this run does not see them) and cancel others (which are then skipped).
 */
export function pump<R extends QueueRecord>(world: { actions: CastleAction[] }, now: number, handlers: Handlers<R>): void {
  const due = (world.actions as R[]).filter((r) => r.start <= now);
  for (const record of due) {
    if (!world.actions.includes(record)) continue;
    if (record.start === now) handlers.start(record);
    else handlers.tick(record);
    if (record.end === now) {
      handlers.end(record);
      world.actions = world.actions.filter((r) => r !== record);
    }
  }
}
