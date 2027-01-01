// Invite links of the network page (P8.6al): a room with a random name, and in the link everything a friend needs to
// join it with the same level and settings. The protocol is unchanged.
import { MAX_NAME, MAX_SEATS, MIN_SEATS, PRIVATE_ROOM } from './protocol.js';
import { encodeSetup, parseSetup, type LanSetup } from './setup.js';

export interface Invite {
  readonly room: string;
  readonly level: string;
  readonly seats: number;
  readonly setup: LanSetup;
}

/** A name nobody can guess; the relay leaves such rooms out of its room list. */
export function newRoomName(): string {
  return PRIVATE_ROOM + Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The link to `page`, the network page's address without its query. */
export function inviteLink(page: string, { room, level, seats, setup }: Invite): string {
  return `${page}?${new URLSearchParams({ room, level, seats: String(seats), setup: encodeSetup(setup) })}`;
}

/** The invite in the page's query, or undefined when there is none or it is broken. */
export function parseInvite(search: string): Invite | undefined {
  const query = new URLSearchParams(search);
  const room = query.get('room'), level = query.get('level'), seats = Number(query.get('seats'));
  const setup = parseSetup(query.get('setup') ?? undefined);
  const named = (v: string | null): v is string => v !== null && v.length > 0 && v.length <= MAX_NAME;
  if (!named(room) || !named(level) || !setup || !Number.isInteger(seats) || seats < MIN_SEATS || seats > MAX_SEATS) return undefined;
  return { room, level, seats, setup };
}
