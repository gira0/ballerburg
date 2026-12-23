# Computer opponent

## Verified (static)
- The planner runs per CPU player on its own tick slot: `tick % (T[v] << 4) == 2p + 1`, then 0x415880 picks an
  order of the steps purchase (0x41a300), 0x41c6a0, shot (0x41aff0) and scripted build order (0x418e80)
  ([P4.7](../../notes/P4.7-ai-turn-aim.md)).
- `v` is the CPU level 1 to 10 during play ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). With the table in
  [P4.7](../../notes/P4.7-ai-turn-aim.md) the period falls from 128 ticks (level 1) to 16 (level 10); this
  combination of the two notes is **unverified** at runtime.
- Target choice scores the opponent's cells on a 24 x 32 grid and uses the game's own random generator
  ([P4.7](../../notes/P4.7-ai-turn-aim.md)).
- After each impact a CPU castle corrects its aim: a quarter of the heading error and 1/32 of the range error,
  clamped to +-127 ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)).
- A per-player grid of 2-bit cells remembers where shots went. It is never cleared by design and overlaps
  sample arrays ([P4.7d](../../notes/P4.7d-cell-weapon-grid-writer.md),
  [P4.7e](../../notes/P4.7e-ai-grid-reset.md)).

## Upkeep of a CPU castle (P1.10, static)
- Alarm level 0 to 2 (byte 0x237f49a, set by 0x418130): level 2 means fewer than 3 Bauernhaus, less than 500 gold and the palace
  below 80 percent. At level 2 blast damage to its palace counts twice ([P1.10](../../notes/P1.10-open-functions.md), section 2).
- Tax rate 30 percent below 10 people per Bauernhaus, else 40. Repair budget 50, 40 or 60 percent of the gold by personality;
  one cell per call, chosen by a score (same section). Not ported (P8.3o).

## Turn decisions (P4.20)
- The four steps run as a chain. Each returns 0 when it acted, and the first 0 ends the chain for that tick. The order depends on the category 0..3 ([P4.20](../../notes/P4.20-ai-decisions.md), section 1).
- Purchase (`0x41a300`) passes when the player has none of the ids 0x14 and 0x16 (counted by `0x4210e0`), when its counter bytes say no, in the time gate, or when the item is 0x11. An item that costs more than the money returns 0 without buying, so the chain stops ([P4.20](../../notes/P4.20-ai-decisions.md), section 2).
- The purchase item comes from `0x41aaa0`, which reads the personality index and counts owned items. A placement is chosen by the item's class: a scan around the player's existing items (class 1), a random 5 x 5 free block with up to 50 tries (class 3), or the stored position of item 0x15 (class 4) ([P4.20](../../notes/P4.20-ai-decisions.md), sections 2 and 3).
- The build step `0x41c6a0` is only partly decoded ([P4.20a](../../notes/P4.20-ai-decisions.md), section 4).

## Port (P8.3m)
- `port/src/computerOpponent.ts` plays one CPU castle: planned heading toward the target, power by search over the flight
  model of `aim.ts`, per-level noise, and the P4.7c correction from each landing. The noise values are fitted to the
  bands of `ai_stats.json` (levels 1, 5, 10), not decoded. Target choice, weapon list, timing and salvo rate are not ported.
  See [P8.3m](../../notes/P8.3m-computer-opponent.md).
- Checked from castle to castle on all 28 level maps: heading change and landing shift stay in the bands on map 0 and on
  nearly all others, so the noise was not refitted. Power depends on the castle distance and leaves the band on some maps
  ([P8.3mb](../../notes/P8.3mb-castle-cell-band.md)).
- Power limit, start height, gravity and elevation follow the game; the port's power equals the game's within 1 unit on all 16
  measured in-match shots ([P8.3mc](../../notes/P8.3mc-shot-inputs.md)).
- The game's own aim routine is FUN_00422960 (static read, **unverified** at runtime, not ported: P8.3md). Its random error is
  `e = (6 - (level*2/3 - w))^2`: percent on power, 1/4096 turns on heading ([P8.3mc](../../notes/P8.3mc-shot-inputs.md)).

## How a port is checked
- A shot-by-shot comparison is not possible: the game reads the clock
  ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). Acceptance uses the statistical bands for levels 1, 5 and 10
  in `tools_src/golden/ai_stats.json` ([P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).

## Unverified or open
- Build step 0x41c6a0: what it selects (follow-up P4.20a). The category rule and the personality strings at 0x5354e0 and 0x5354c0 are only partly decoded.
- The time gate (side byte times 60 against tick >> 4) has no unit confirmed at runtime.
- Runtime check and port of the aim routine FUN_00422960, which applies the aim correction and the level's error (P8.3md).
- Levels 2 to 4 and 6 to 9 have no statistics.
