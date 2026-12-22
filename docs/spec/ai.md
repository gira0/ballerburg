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

## How a port is checked
- A shot-by-shot comparison is not possible: the game reads the clock
  ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). Acceptance uses the statistical bands for levels 1, 5 and 10
  in `tools_src/golden/ai_stats.json` ([P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).

## Unverified or open
- Meaning of the steps 0x41c6a0, the categories and the personality strings (task P4.20).
- Where the aim correction is applied, and how the level changes it.
- Levels 2 to 4 and 6 to 9 have no statistics.
