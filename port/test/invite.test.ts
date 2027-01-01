// Invite links (src/net/invite.ts), and that the relay keeps invited rooms out of its room list.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Relay } from '../server/room.js';
import { inviteLink, newRoomName, parseInvite } from '../src/net/invite.js';
import { PROTOCOL_VERSION } from '../src/net/protocol.js';
import { DEFAULT_SETUP } from '../src/net/setup.js';

test('a link says everything a friend needs', () => {
  const invite = { room: newRoomName(), level: 'level 1&2', seats: 3, setup: { ...DEFAULT_SETUP, gold: 3000, computers: 1 } };
  const link = inviteLink('https://site.test/web/lan.html', invite);
  assert.deepEqual(parseInvite(new URL(link).search), invite);
  assert.notEqual(newRoomName(), invite.room);
});

test('a broken or missing invite is none', () => {
  for (const search of ['', '?room=a', '?room=a&level=b&seats=9&setup=1,0,1500,0,5', '?room=a&level=b&seats=2&setup=x']) {
    assert.equal(parseInvite(search), undefined, search);
  }
});

test('the room list shows open rooms only', () => {
  const relay = new Relay();
  const received: string[] = [];
  const connect = () => relay.connect({ send: (data) => void received.push(data), close: () => {} }, 0);
  for (const room of ['open', newRoomName()]) {
    connect().receive(JSON.stringify({ t: 'join', v: PROTOCOL_VERSION, room, seats: 2 }), 0);
  }
  connect().receive(JSON.stringify({ t: 'list' }), 0);
  const list = JSON.parse(received.at(-1)!) as { rooms: { room: string }[] };
  assert.deepEqual(list.rooms.map((r) => r.room), ['open']);
});
