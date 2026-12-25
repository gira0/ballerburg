# Computer opponent

## Verified (static)
- Every computer castle `p` acts on its own ticks (0x415449 to 0x415677). `v` is its level 1 to 10
  ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). On `tick % (A[v] << 4) == 2p + 1` it assigns its targets (0x41fde0), plans (0x415880) and
  sets tax and alarm (0x418130). On `tick % (B[v] << 4) == 2p` it repairs (0x419af0), chooses its opponent (0x41f780) and splits its income
  (0x418fc0). A (0x519292 + 2v) falls from 8 (128 ticks, level 1) to 1, B (0x519293 + 2v) from 15 (240 ticks) to 5
  ([P8.3q](../../notes/P8.3q-cpu-planner.md), [P8.3p](../../notes/P8.3p-real-time-match-core.md)); the periods are **unverified** at runtime.
- The planner picks an order of the steps weapon (0x41a300), wall (0x41c6a0), economy building (0x41aff0) and research (0x418e80).
- Every 16 ticks a computer castle with at least three Bauernhäuser aims all loaded weapons anew, each with a new random error, and
  fires those that already point there (0x41553d, [P8.3p](../../notes/P8.3p-real-time-match-core.md)).
- It neither fires nor uses magic in the level's minutes of peace (record byte +0x104), until anybody fires or a spell starts. Every side,
  people included, also has a time before its first shot (+0x100, in 10 s; [P8.3pi](../../notes/P8.3pi-level-wind-spells-truce.md)).
- Target choice: the castle rates one cell of its opponent per tick (0 to 250) and keeps the best twelve. When it plans, it gives every weapon one
  of them, by weapon type and by how many weapons shoot there already. The port equals the original on 940 emulated decisions, the
  income split included ([P8.3qa](../../notes/P8.3qa-cpu-in-match.md)).
- Choice of the opponent: the strongest castle by the newest sample, plus 10 per computer level; of equals the last. Samples come every 16 ticks at
  first, half as often after each halving. Before the first one (tick 5) all count as 0, apart from a quirk. From level 6 on the first choice
  holds for the minutes in the record. The strength adds gold, buildings, weapons, people, research, magic, damage done and hit rate. The port equals the
  original on 1,149 emulated choices ([P8.3qf](../../notes/P8.3qf-castle-strength.md)).
- After each impact a CPU castle corrects its aim: a quarter of the heading error and 1/32 of the range error,
  clamped to +-127 ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)).
- A per-player grid of 2-bit cells remembers where walls (1) and towers (2) stood. It is never cleared and ends
  right before the samples of the strength ([P4.7d](../../notes/P4.7d-cell-weapon-grid-writer.md), [P8.3qf](../../notes/P8.3qf-castle-strength.md)).

## Upkeep of a CPU castle (P1.10, static)
- Alarm level 0 to 2 (byte 0x237f49a, set by 0x418130): level 2 means fewer than 3 Bauernhaus, less than 500 gold and the palace
  below 80 percent. At level 2 blast damage to its palace counts twice ([P1.10](../../notes/P1.10-open-functions.md), section 2).
- Tax rate 30 percent below 10 people per Bauernhaus, else 40. Repair budget 50, 40 or 60 percent of the gold by personality;
  one cell per call, chosen by a score (same section). All of it runs in the match
  ([P8.3qe](../../notes/P8.3qe-alarm-blast.md)).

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
- Magic: with a finished tower, a rested magician and no alarm it casts the last useful spell that it knows and can pay with a reserve by level. Only
  without one does it learn: three basic spells at random, then its queen's own ([P8.3rf](../../notes/P8.3rf-cpu-magic.md)).
- In a match the port carries out all these orders (`port/src/sim/cpu.ts`, spells in `port/src/sim/cpuMagic.ts`,
  [P8.3qa](../../notes/P8.3qa-cpu-in-match.md)).
- A computer pays from its cash and pot at the start tick of an order, one tick after giving it. When its palace falls it becomes level 0: no more
  orders or shots, only the automatic repair (0x418752). It does not shoot at a castle whose newest strength sample is 0 (0x424eed).
- It still reads removed cells and weapons, so a weapon may go on shooting at the place of a fallen building (0x41f420, 0x41f9d0, 0x421036).
- Six matches of 2400 ticks with one to three computers equal the emulated original on every tick, including random numbers
  ([P8.3sa](../../notes/P8.3sa-computer-castles-whole-tick.md)). Spells, gifts and a round end are not compared yet.

## Aim (P8.3md)
- FUN_00422960 sets power and heading right before a weapon fires. First shot: power from the distance and a range table per weapon
  type, heading straight at the target. Later shots: the last shot plus the correction from its impact, the heading in full, the range at half
  ([P8.3md](../../notes/P8.3md-cpu-aim-routine.md)).
- Random error `e = (6 - (level*2/3 - night - fog))^2`: percent on the range, 1/4096 turns on the heading. 36 at level 1, 9 at level 5,
  0 at levels 9 and 10. After the first shot the range error only scales the correction.
- In fog the wind counts as 0, the one at the last shot too. Night and fog do not change the choice of targets
  ([P8.3qc](../../notes/P8.3qc-night-and-fog.md)).
- Verified by running the original functions in an emulator (`tools_src/cpu_aim_vectors.py`, `tools_src/night_fog_vectors.py`).

## Port
- `port/src/computerOpponent.ts` plays one CPU castle with this rule (`port/src/cpuAim.ts`, identical to the original on all test vectors).
  In a match `port/src/sim/cpu.ts` runs the castle at the game's pace: targets, orders, repair, income and shots. In Action it only shoots.
- `port/scripts/castle-match-check.mjs` plays all 28 levels: the computer buys, builds and repairs on each and researches on 25, casts
  spells on 21, and two runs give the same hashes. Night and fog make the aim worse ([P8.3qc](../../notes/P8.3qc-night-fog.md)).
- Zeppelins fly to a cell of the opponent and drop their bomb there; the ballistas aim only at zeppelins, 16 ticks ahead and without a look at
  gravity ([P8.3pg](../../notes/P8.3pg-zeppelin-and-flying-hits.md)).
- Checked from castle to castle on all 28 level maps: the heading change is in the game's band for nearly all pairs, power depends on the castle
  distance ([P8.3mb](../../notes/P8.3mb-castle-cell-band.md)), the landing shift is **below the band** on most pairs (P8.3mf).
- Power limit, start height, gravity and elevation follow the game; the port's power equals the game's within 1 unit on all 16
  measured in-match shots ([P8.3mc](../../notes/P8.3mc-shot-inputs.md)).

## How a port is checked
- A shot-by-shot comparison is not possible: the game reads the clock
  ([P4.7c](../../notes/P4.7c-cpu-level-and-aim.md)). Acceptance uses the statistical bands for levels 1, 5 and 10
  in `tools_src/golden/ai_stats.json` ([P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).

## Unverified or open
- The planner's period is ported from the disassembly only. The alarm level and the doubled blast damage were seen in play
  ([P4.20d](../../notes/P4.20d-alarm-level-runtime.md)).
- The time gate (side byte times 60 against tick >> 4) has no unit confirmed at runtime.
- The source of the steep shots in the statistics. The large landing shift of the game comes from target cell changes between salvos
  ([P8.3mf](../../notes/P8.3mf-cpu-target-changes.md)); with the same target it is 240 to 370 units at levels 5 and 10.
- Levels 2 to 4 and 6 to 9 have no statistics.
