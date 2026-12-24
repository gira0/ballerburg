# Computer opponent

## Verified (static)
- Per CPU player two passes run on their own tick slots: `tick % (A[v] << 4) == 2p + 1` starts the planner (0x415880), then upkeep;
  `tick % (B[v] << 4) == 2p` does repair, then the split of the income. The planner picks an order of the steps weapon (0x41a300),
  wall (0x41c6a0), economy building (0x41aff0) and research (0x418e80) ([P4.7](../../notes/P4.7-ai-turn-aim.md), names corrected by
  [P8.3q](../../notes/P8.3q-cpu-planner.md), the second slot also in [P8.3p](../../notes/P8.3p-real-time-match-core.md)).
- `v` is the CPU level 1 to 10 during play ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). The byte pairs (A, B) at 0x519292 + 2v fall from (8, 15) at level 1
  to (1, 5) at level 10, so planning goes from 128 to 16 ticks and repair and income split from 240 to 80; **unverified** at runtime.
- Every 16 ticks a computer castle with at least three Bauernhäuser aims all loaded weapons anew, each with a new random error, and
  fires those that already point there (0x41553d, [P8.3p](../../notes/P8.3p-real-time-match-core.md)).
- Target choice scores the opponent's cells on a 24 x 32 grid and uses the game's own random generator
  ([P4.7](../../notes/P4.7-ai-turn-aim.md)).
- After each impact a CPU castle corrects its aim: a quarter of the heading error and 1/32 of the range error,
  clamped to +-127 ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)).
- A per-player grid of 2-bit cells remembers where walls (1) and towers (2) stood. It is never cleared by design and overlaps
  sample arrays ([P4.7d](../../notes/P4.7d-cell-weapon-grid-writer.md),
  [P4.7e](../../notes/P4.7e-ai-grid-reset.md)).

## Upkeep of a CPU castle (P1.10, static)
- Alarm level 0 to 2 (byte 0x237f49a, set by 0x418130): level 2 means fewer than 3 Bauernhaus, less than 500 gold and the palace
  below 80 percent. At level 2 blast damage to its palace counts twice ([P1.10](../../notes/P1.10-open-functions.md), section 2).
- Tax rate 30 percent below 10 people per Bauernhaus, else 40. Repair budget 50, 40 or 60 percent of the gold by personality;
  one cell per call, chosen by a score (same section). Not ported (P8.3o).

## Turn decisions (P4.20)
All rules here are ported (`port/src/cpuPlanner.ts`) and equal the original functions on 1,320 emulated decisions
(`tools_src/cpu_planner_vectors.py`). Details and addresses: [P8.3q](../../notes/P8.3q-cpu-planner.md).
- A turn first looks at spells. Then four steps run as a chain until one gives an order. A step that cannot pay for what it wants also ends the
  chain, so the castle saves. The fullest of the pots weapons, economy, walls and research decides which step comes first.
- Weapon: the first missing entry of a wish list, improved by research. Small weapons go to the highest, strongest free wall or tower, big ones to a
  random free 5 x 5 field.
- Wall: the least covered tile around the castle's own buildings, on the sides that face opponents; lost walls are rebuilt first. A tower
  stands only where no wall is within 5 tiles in a straight line.
- Economy: a wish list per personality, at the best covered place. Low levels choose a random place more often (40 percent at level 1, 0 at level 9).
- Upkeep: one repair per call by score, tax rate and alarm level (0x419af0, 0x418130).
- The port decides but does not act yet: the match (`port/src/sim/sim.ts`) does not carry out these orders (P8.3qa) and the target choice is open (P8.3qb).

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
- The doubled blast damage to the palace at alarm level 2 and the planner's period are ported from the disassembly only.
- The time gate (side byte times 60 against tick >> 4) has no unit confirmed at runtime.
- Why the landing shift of the port is smaller than the game's (P8.3mf), and the source of the steep shots in the statistics.
- Levels 2 to 4 and 6 to 9 have no statistics.
