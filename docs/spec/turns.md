# Turns, action queue and round end

## Verified
- Solo matches (Freies Spiel is chapter 8, campaigns are chapters 1 to 4) have no turn advance: all sides play in
  real time ([P4.5k](../../notes/P4.5k-hotseat-turn-advance.md)).
- HotSeat (chapter 5, level above 8 by the code's gate) alternates the player every 30 * 16 = 480 ticks, about
  30 s of play; writer 0x41583a ([P4.5k](../../notes/P4.5k-hotseat-turn-advance.md)). The game runs 16.13 ticks a second, and
  the clock stands still while the turn-change box is open ([P8.3ja](../../notes/P8.3ja-time-limit-runtime.md)).
- Actions are 64-byte records at 0x23a4300, run by tick through handler tables; pump 0x4079a0
  ([P4.6i](../../notes/P4.6i-build-queue-consumer.md), [P4.7d](../../notes/P4.7d-cell-weapon-grid-writer.md)).
- One tick is: the pump, then the frame pass 0x414010 (reload and turning, every 32 ticks income and round check, computer
  castles), then the tick counter goes up. The list is sorted by start tick and keeps the order of equal starts. An order starts
  on the next tick. Building, buying, repair (one point per 16 ticks, Palast 8), tearing down, launches and balls are all
  records of this one list ([P8.3p](../../notes/P8.3p-real-time-match-core.md); queue, weapons, balls, repair and removal checked in an emulator).
- Time of day: a second clock of 0x2000 ticks a day, which byte +0xf5 of the level record starts and stops. Night is from 0x1401 to 0x1bff.
  +0xf6 = 1 forbids every shot at night, +0xf7 = 0 all building, buying and repairing
  ([P8.3qc](../../notes/P8.3qc-night-and-fog.md), emulated; `port/src/sim/daytime.ts`).
- Whole ticks agree too: with two castles of people, 7200 ticks with orders of every kind but spells and gifts give the same gold,
  people, cells, weapons, balls, fires and random numbers as the emulated original ([P8.3s](../../notes/P8.3s-whole-tick-comparison.md)).
  Computer castles are not compared this way yet (P8.3sa).
- Ported: `port/src/sim/` is the match core with a state hash, `port/src/match.ts` adds the modes and the HotSeat gate. The same
  seed and orders give the same hash on every tick, and scripted matches end on all 28 levels.
- Removing a player's palace (cell type 0x1d) ends the round with that player as loser; the win/lose check is
  0x4163f0 ([P4.5l](../../notes/P4.5l-palace-removal-capture.md)). It runs every 32 ticks. Seen in two Schnellspiel
  and four HotSeat matches. In HotSeat the side on turn is checked: it loses without a win flag for the other side, or, as
  the only side left, gets the win flag 1. So a palace that falls just after the turn change shows "verloren" ([P7.7](../../notes/P7.7-exact-ticks-round-end.md)).
- HotSeat turns change at tick 480 * n exactly (44 of 44 captured turns). Golden vectors: `tools_src/golden/turns.json`
  ([P7.7](../../notes/P7.7-exact-ticks-round-end.md)).
- HotSeat (static reading): the turn box also opens before the first turn (0x40e048), nobody comments (0x42bcc5), and in Action a fallen palace does
  not end the match (0x41864d). Playable in the port ([P8.5h](../../notes/P8.5h-hotseat-page.md)).
- Time limit: the check compares `tick >> 4` with `minutes * 60`, so 16 ticks count as one second. In HotSeat the side on
  turn loses at the first check above the limit, tick 960 * minutes + 32; the other side gets no win flag (3 of 3 runs,
  limit forced to 1 or 2 minutes, [P7.7](../../notes/P7.7-exact-ticks-round-end.md)).
- At a turn change the round check runs first and still sees the side whose turn ends: 0x415012, then 0x41583a, in the same tick
  (static, [P8.3pj](../../notes/P8.3pj-port-follows-captures.md)).
- LAN matches have no time limit: the network branch of the check (0x416e11 to 0x4174a1) never reads the limit byte
  (static, [P8.3pj](../../notes/P8.3pj-port-follows-captures.md)).
- Ported: turns, time limit and round ends give the captured ticks and losers of `turns.json` (`port/test/capturedMatches.test.ts`).
- Action: a side without weapons gets the loser flag at a check (writer 0x41657e, two runs,
  [P7.7](../../notes/P7.7-exact-ticks-round-end.md)).
- Levels (static reading, [P8.5fa](../../notes/P8.5fa-play-missions-and-modes.md)): the goals of the level record decide every 32 ticks. A computer castle whose palace falls is out
  and the match goes on for the others. The Superwaffe wins for its builder's team.
- Second stage (0x4174b0): only the record changes, and with it goals, teams, debts, income factor and permissions. The clock, the
  castles, gold and people go on.
- Ported: `port/src/sim/round.ts`; a headless test starts all 32 missions and the four modes and wins each through all stages.
- LAN ghost mode (static reading): a defeated player gets screen 0x10, which only watches. The defeat check
  0x4163f0 runs every 32 ticks; in its network branch, `flag[local side] == 0xff` opens the screen (0x41744c to
  0x417466). Left click shows the next castle, right drag turns, both buttons zoom. No message type is involved, and
  it cannot happen in solo or HotSeat play ([P6.5b](../../notes/P6.5b-ghost-view-reader.md)).
- LAN orders (static reading): the peer that gives an order writes a 12 to 28 byte record, and every peer queues the action
  when the record returns in the host's turn packet. Record layouts for upgrade, demolish, steer, fire, cancel research and
  send gold are in [P1.10j](../../notes/P1.10j-open-functions.md), packets and the 8-tick turn in
  [P6.5](../../notes/P6.5-lan-messages.md).
- "Aufgeben" (event 0xc4) is only in the LAN Escape panel. Outside Action it removes the player's own palace, in Action all
  own weapons. That player loses and the other one wins at the next round check, on both peers at the same tick
  ([P4.13c](../../notes/P4.13c-aufgeben-lan-both-peers.md), three matches).

- After a round 0x4290b0 keeps the mission's best time with its score, two lists of nine records and 15 medals per player
  (emulated original code, [P8.5fh](../../notes/P8.5fh-records-and-medals.md)). Ported in `port/src/campaign/records.ts`.
- Score at the end of a match (0x4283b0, emulated original code, [P8.5ff](../../notes/P8.5fe-score-and-transporter.md)): strength of the castle times
  a bonus in percent. The bonus is 150, plus 5 for each of 13 values in which the castle is the best, plus 10 per level and 25 per castle
  that the enemies are ahead, plus up to 50 for a win before the par time. The par time is 10 / 15 / 45 / 60 minutes for Action /
  Schnellspiel / Taktik / Strategie, and 45 in every other match. Ported in `port/src/sim/score.ts` and `tally.ts`.

## Unverified or open
- Freies Spiel modes (static reading, [P4.13](../../notes/P4.13-mode-start-sets.md), start castles and rules per mode there):
  Action is won by removing all enemy weapons, and whoever destroys a palace there loses. Schnellspiel, Taktik, Strategie and
  Frei are won when no other team has a palace left. Frei is mode 2 or 3 (preset Taktik or Strategie), not a mode of its own.
- The 10 / 15 / 45 / 60 minutes per mode are the par time of the score, not a time limit. The loss limit in the four mode records is 240.
- Finishing a Superwaffe (building type 0x11) also ends the round by static reading: the builder's team gets the win
  flag, all other sides 0xff (finish handler 0x408620, [P5.8b](../../notes/P5.8b-start-flag-chapter-end-writers.md)).
- Goal counts are a further way to lose by static reading
  ([P4.5l](../../notes/P4.5l-palace-removal-capture.md), section 6).
- LAN turn sync is known from static reading only ([P6.5](../../notes/P6.5-lan-messages.md)); no session was captured.
- Three and four sides in HotSeat do not occur: the screen offers two slots ([P8.3ja](../../notes/P8.3ja-time-limit-runtime.md)).
