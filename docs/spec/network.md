# Network play

## Original game (static reading, no LAN session captured)
- Star topology: one peer is the host and the other players are its clients; TCP for the game, UDP broadcast to find
  games ([P6.1b](../../notes/P6.1b-lan-handshake.md), [P6.6](../../notes/P6.6-lan-session-and-udp.md)).
- The host collects order records and sends a turn packet every 8 ticks (`DAT_0052F078`). A client may not run past
  the host's last packet, so each order runs at the same tick everywhere
  ([P6.5](../../notes/P6.5-lan-messages.md) section 4; record layouts in [P1.10j](../../notes/P1.10j-open-functions.md)).
- Silence for 2000 ms sends a ping, 20000 ms drops the connection. The turn buffer holds 0xFF00 bytes.
- The original also corrects drift: castle status, object ids and full snapshots from the host
  ([P6.5](../../notes/P6.5-lan-messages.md)).

## Port
The port keeps the 8-tick turn packet and replaces the host by a **relay server** that runs no game logic. It does not
speak the original's protocol. Code: `port/server/`, `port/src/net/` ([P8.6a](../../notes/P8.6a-multiplayer-relay.md)).

| Step | Rule |
|---|---|
| Join | `join {room, seats}`: the first player sets 2 to 4 seats. The match starts when all are taken; `start` carries the seed. Nobody can join a running match. |
| Order | `order {o}`: opaque to the relay, which stamps the sender's seat. It goes into the next turn. |
| Turn | `turn {n, drops, orders}` every 520 ms. Clients apply drops, then orders, at tick `n * 8` and run 8 ticks. |
| Ack | `ack {n, hash}`: `hash` of the match state every 32 ticks. Different hashes stop the room (`desync`). |
| Lag | With 8 turns unacknowledged by any player the room waits. No progress for 20 s drops that player. |
| Drop | Close, leave, silence or a bad message frees the seat; the drop travels in the next turn packet. |

A match core plugs in through `LockstepSim` (`src/net/client.ts`): `applyOrder`, `dropSeat`, `tick`, `hash`. It has
to be deterministic and to ignore invalid orders, since the relay does not check them. A small stand-in
(`src/net/testSim.ts`) is used until the real-time match core exists.

Run it: `cd port && npm run build && node dist/server/main.js` (`HOST`, `PORT`; this machine only by default).

## Open
- The real match core is not connected, and the page has no lobby (P8.6aa, P8.6ab).
- A dropped player cannot come back; there is no state snapshot (P8.6ac).
- No authentication, TLS or Internet hosting. A modified client can stop a room by reporting a wrong hash, and sees
  the whole match state, as every lockstep client does.
