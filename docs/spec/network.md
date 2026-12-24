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
| Join | `join {room, seats, level, data, setup}`: the first player sets 2 to 4 seats, the level, the data fingerprint and the match settings. A player with another level, fingerprint or settings is refused. The match starts when all seats are taken; `start` carries the seed. Nobody can join a running match. |
| Lobby | `list` answers with the rooms (name, level, settings, seats, taken, running). `lobby {taken, seats}` tells a waiting room who is there. |
| Order | `order {o}`: opaque to the relay, which stamps the sender's seat. It goes into the next turn. |
| Turn | `turn {n, drops, orders}` every 520 ms. Clients apply drops, then orders, at tick `n * 8` and run 8 ticks. |
| Ack | `ack {n, hash}`: `hash` of the match state every 32 ticks. Different hashes stop the room (`desync`). |
| Lag | With 8 turns unacknowledged by any player the room waits. No progress for 20 s drops that player. |
| Drop | Close, leave, silence or a bad message frees the seat; the drop travels in the next turn packet. |

## The match behind it
`LanSim` (`port/src/net/lanSim.ts`) runs the real-time match core through `LockstepSim` (`src/net/client.ts`:
`applyOrder`, `dropSeat`, `tick`, `hash`) ([P8.6aa](../../notes/P8.6aa-networked-match.md)).

| Topic | Rule (the port's choice unless a note says otherwise) |
|---|---|
| Castles | Seat 0 gets the record's human slot of the level, the other seats the remaining castles in player order. A level with fewer castles than seats cannot be chosen. |
| Start values | As a solo match of the port: income factor 15, 8 weapons, no turns. |
| Settings | Chosen by the room's creator ([P8.6ae](../../notes/P8.6ae-match-settings.md)), as `mode,minutes,gold,computers,level`: Freie Spiel mode (only Action changes the rules: no gold, no building), time limit 0 to 120 minutes (then every castle is out, a draw), start gold, 0 to 2 computer castles of level 1 to 10. People and computers together are at most 4; every castle is its own side. |
| Drop | A player who leaves has lost. What they ordered still happens. |
| Aim and fire | The client sends `aim`, and `fire` once its own copy shows that aim reached, so a shot leaves one turn packet later than solo. |
| Fingerprint | Level id, terrain heights and flags, the shot values read from the EXE, and the castles. It catches mistakes, not cheating; the code version is covered by the protocol version and the hash check. |

Run it: `cd port && npm run build && node dist/server/main.js`, then open the printed address in each browser
(`HOST`, `PORT`, `TURN_MS`; this machine only by default). The relay also serves the page (`web/lan.html`).

## Open
- Only run on one machine; not yet over a real network between two computers (P8.6ad).
- The page shows the 2D map only, without sound (P8.6af).
- A dropped player cannot come back; there is no state snapshot (P8.6ac).
- No authentication, TLS or Internet hosting. A modified client can stop a room by reporting a wrong hash, and sees
  the whole match state, as every lockstep client does.
