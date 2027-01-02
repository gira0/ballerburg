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
| Join | `join {room, seats, level, data, setup, choice, ready}`: the first player sets 2 to 4 seats, the level, the data fingerprint and the match settings. A player with another level, fingerprint or settings is refused. The match starts when all seats are taken and everybody is ready (a join without `ready` is); `start` carries the seed, every seat's choice and the player's secret token. Nobody new can join a running match. |
| Invite | A room whose name starts with `~` is not in the room list. The page makes such names at random and puts room, level, seats and settings into a link ([P8.6al](../../notes/P8.6al-invite-links.md)). |
| Lobby | `list` answers with the rooms (name, level, settings, seats, taken, running). `lobby {taken, seats, players}` tells a waiting room who is there, with each one's choice and whether they are ready. `choose {choice, ready}` changes one's own until the match starts ([P8.6ai](../../notes/P8.6ai-network-page.md)). The room is its creator's (seat 0): if they leave before the start, the others are refused with `the host left the game` and the room is gone. |
| Chat | `chat {text}`: at once to everybody in the room, also while it waits; not part of the match. One line of up to 200 characters, without control or text-direction characters; 5 lines in 5 s per player. The original has text messages too, 0x14 in the lobby and 0x18 in the match ([P1.10j](../../notes/P1.10j-open-functions.md)). |
| Order | `order {o}`: opaque to the relay, which stamps the sender's seat. It goes into the next turn. |
| Turn | `turn {n, drops, orders}` every 130 ms. Clients apply drops, then orders, at tick `n * 2` and run 2 ticks. The original takes 8 ticks a turn; the port's are shorter so that orders take effect sooner ([P8.6am](../../notes/P8.6am-shorter-turns.md)). |
| Ack | `ack {n, hash}`: `hash` of the match state every 32 ticks. Different hashes stop the room (`desync`). |
| Lag | With 32 turns unacknowledged by any player the room waits. No progress for 20 s drops that player. |
| Away | After a close, silence or a bad message the seat is held for 60 s (`away {seats}` tells the others). The match goes on and the castle stands without orders. If everybody is away the match waits for 10 minutes; the first one back starts the 60 s for the others. |
| Drop | `leave`, or 60 s away, or a close after `over` (the match has ended for this player) gives the seat up; the drop travels in the next turn packet. |
| Match state | Every 256 turns (33 s) the relay sends `save` to the player who is furthest. That one answers `snapshot {n, state}` at the next turn with a hash. The relay keeps the latest one, the hash of turn `n` and every turn after it. |
| Rejoin | `rejoin {room, token, level, data, done}` takes the seat back, also from a connection the relay still thinks alive. If the player still has the match up to turn `done`, the relay repeats the turns since then. Otherwise `resume` carries the latest state and the turns after it, or before the first state every turn from the start. The player runs them at once and acknowledges turn `n` with the hash of what it restored; a wrong hash refuses that player only. No other player is needed. |
| Restart | With `ROOMS_DIR` (on by default: `rooms/` next to the built page, never served) each running match is kept in a file: seat tokens, latest state, turns. A turn is written before it is sent. A restarted relay brings the rooms back with every seat away. It survives the process, not a power cut ([P8.6ag](../../notes/P8.6ag-chat-and-kept-matches.md)). Waiting rooms and chat are not kept. |

## The match behind it
`LanSim` (`port/src/net/lanSim.ts`) runs the real-time match core through `LockstepSim` (`src/net/client.ts`:
`applyOrder`, `dropSeat`, `tick`, `hash`) ([P8.6aa](../../notes/P8.6aa-networked-match.md)).

| Topic | Rule (the port's choice unless a note says otherwise) |
|---|---|
| Castles | Seat 0 gets the record's human slot of the level, the other seats the remaining castles in player order. A level with fewer castles than seats cannot be chosen. |
| Start values | As a solo match of the port: income factor 15, 8 weapons, no turns. |
| Settings | Chosen by the room's creator ([P8.6ae](../../notes/P8.6ae-match-settings.md)), as `mode,minutes,gold,computers,level`: Freie Spiel mode (only Action changes the rules: no gold, no building), time limit 0 to 120 minutes (then every castle is out, a draw), start gold, 0 to 2 computer castles of level 1 to 10. People and computers together are at most 4. |
| Realm and team | Each player's `choice` is `realm,team` or `realm,team,name` (protocol 8): realm and team 0 to 3, without one the seat number is taken for both; the name is the profile's, up to 16 characters, shown in the lobby and the match ([P8.5fhb](../../notes/P8.5fhb-network-names.md)). The realm gives the queen, with her weapon, research and spell. Players of one team are allies and win together; a computer castle is always alone. Everybody in one team without computers is played as everybody for themselves; the page does not offer it. |
| Orders | The client first tries an order in a copy of its match, after its own orders that are still on their way, and tells the player at once why it is refused. Otherwise it is sent; every match runs it at the same tick. |
| Drop | A player who leaves, or does not come back in time, has lost. What they ordered still happens. |
| State | `src/net/snapshot.ts` writes every field that the hash covers, as JSON (about 60 KB at most in the tests; the relay takes 1 MiB). Terrain and shot values are not in it. |
| Coming back | The page reconnects by itself every second for a minute (`src/net/lanLink.ts`), also when it hears nothing for 8 s. After a reload it offers "Back into the match"; the game files must be chosen again. Orders on their way when the connection broke or the relay stopped are lost. |
| Aim and fire | The client sends `aim`, and `fire` once its own copy shows that aim reached, so a shot leaves one turn packet later than solo. |
| Fingerprint | Level id, terrain heights and flags, the shot values read from the EXE, and the castles. It catches mistakes, not cheating; the code version is covered by the protocol version and the hash check. |

Run it: `cd port && npm run build && node dist/server/main.js`, then open the printed address in each browser
(`HOST`, `PORT`, `TURN_MS`, `ROOMS_DIR`; this machine only by default). The relay also serves the page (`web/lan.html`).
On the hosted site the same relay core runs as a Durable Object at `/relay`, behind the site's password
([P8.6ak](../../notes/P8.6ak-hosted-relay.md)).
The page shows the match on the 2D map and, with the `Graphics` folder, in 3D, with sounds and the speech of the player's own
castle ([P8.6af](../../notes/P8.6af-network-3d-sound.md)). Every order a person can give is there for mouse and touch, on a plain panel with a plan of
the castle or, with 3D and a mouse, on the game's battle screen ([P8.6ai](../../notes/P8.6ai-network-page.md)).

## Open
- Only run on one machine; not yet over a real network between two computers (P8.6ad).
- The 3D picture and the sounds of the network page are checked in one headless browser only, not by a person.
- A beaten player cannot watch the other castles as in the original's ghost mode (P8.6aj).
- The relay cannot check a match state; a modified client can send a bad one, and a player brought back from it is refused.
- The Node relay has no authentication or TLS; the hosted one has the site's password and TLS. A modified client can stop a room by reporting a wrong hash, and sees
  the whole match state, as every lockstep client does.
