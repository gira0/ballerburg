# Computer opponent

## Verified (static)
- The planner runs per CPU player on its own tick slot: `tick % (T[v] << 4) == 2p`, then 0x415880 picks an
  order of the steps purchase (0x41a300), 0x41c6a0, shot (0x41aff0) and scripted build order (0x418e80)
  ([P4.7](../../notes/P4.7-ai-turn-aim.md); slot corrected in [P8.3p](../../notes/P8.3p-real-time-match-core.md)).
- `v` is the CPU level 1 to 10 during play ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). The period
  byte at 0x519293 + 2v falls from 15 (240 ticks, level 1) to 5 (80 ticks, level 10); **unverified** at runtime.
- Every 16 ticks a computer castle with at least three Bauernhäuser aims all loaded weapons anew, each with a new random error, and
  fires those that already point there (0x41553d, [P8.3p](../../notes/P8.3p-real-time-match-core.md)).
- Target choice scores the opponent's cells on a 24 x 32 grid and uses the game's own random generator
  ([P4.7](../../notes/P4.7-ai-turn-aim.md)).
- After each impact a CPU castle corrects its aim: a quarter of the heading error and 1/32 of the range error,
  clamped to +-127 ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)).
- A per-player grid of 2-bit cells remembers where shots went. It is never cleared by design and overlaps
  sample arrays ([P4.7d](../../notes/P4.7d-cell-weapon-grid-writer.md),
  [P4.7e](../../notes/P4.7e-ai-grid-reset.md)).

## Turn decisions (P4.20)
- The four steps run as a chain. Each returns 0 when it acted, and the first 0 ends the chain for that tick. The order depends on the category 0..3 ([P4.20](../../notes/P4.20-ai-decisions.md), section 1).
- Purchase (`0x41a300`) passes when the player has none of the ids 0x14 and 0x16 (counted by `0x4210e0`), when its counter bytes say no, in the time gate, or when the item is 0x11. An item that costs more than the money returns 0 without buying, so the chain stops ([P4.20](../../notes/P4.20-ai-decisions.md), section 2).
- The purchase item comes from `0x41aaa0`, which reads the personality index and counts owned items. A placement is chosen by the item's class: a scan around the player's existing items (class 1), a random 5 x 5 free block with up to 50 tries (class 3), or the stored position of item 0x15 (class 4) ([P4.20](../../notes/P4.20-ai-decisions.md), sections 2 and 3).
- The build step `0x41c6a0` is only partly decoded ([P4.20a](../../notes/P4.20-ai-decisions.md), section 4).

## Aim (P8.3md)
- FUN_00422960 sets power and heading right before a weapon fires. First shot: power from the distance and a range table per weapon
  type, heading straight at the target. Later shots: the last shot plus the correction from its impact, the heading in full, the range at half
  ([P8.3md](../../notes/P8.3md-cpu-aim-routine.md)).
- Random error `e = (6 - (level*2/3 - night - fog))^2`: percent on the range, 1/4096 turns on the heading. 36 at level 1, 9 at level 5,
  0 at levels 9 and 10. After the first shot the range error only scales the correction.
- Verified by running the original functions in an emulator (`tools_src/cpu_aim_vectors.py`).

## Port
- `port/src/computerOpponent.ts` plays one CPU castle with this rule (`port/src/cpuAim.ts`, identical to the original on all test vectors).
  In a match `port/src/sim/sim.ts` aims and fires every weapon of the castle at the game's pace; the target is the Palast, in Action a weapon.
- Checked from castle to castle on all 28 level maps: the heading change is in the game's band for nearly all pairs, power depends on the castle
  distance ([P8.3mb](../../notes/P8.3mb-castle-cell-band.md)), the landing shift is **below the band** on most pairs (P8.3mf).
- Power limit, start height, gravity and elevation follow the game; the port's power equals the game's within 1 unit on all 16
  measured in-match shots ([P8.3mc](../../notes/P8.3mc-shot-inputs.md)).

## How a port is checked
- A shot-by-shot comparison is not possible: the game reads the clock
  ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). Acceptance uses the statistical bands for levels 1, 5 and 10
  in `tools_src/golden/ai_stats.json` ([P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).

## Unverified or open
- Build step 0x41c6a0: what it selects (follow-up P4.20a). The category rule and the personality strings at 0x5354e0 and 0x5354c0 are only partly decoded.
- The time gate (side byte times 60 against tick >> 4) has no unit confirmed at runtime.
- Why the landing shift of the port is smaller than the game's (P8.3mf), and the source of the steep shots in the statistics.
- Levels 2 to 4 and 6 to 9 have no statistics.
