# Shot flight

## Verified
- A shot is an integer simulation with one step per game tick; the landing point is known when the cannon fires
  ([P7.2](../../notes/P7.2-shot-physics.md)).
- Setup 0x406e60, step 0x4a0090, collision test after each step 0x4019b0 ([P7.2](../../notes/P7.2-shot-physics.md)).
- Angles are 1/4096 turns; y grows downwards. Launch speed is `speed[type] * power`. Drag is quadratic in the
  speed relative to the air, and wind acts only through drag. Gravity is added to vy each step
  ([P7.2](../../notes/P7.2-shot-physics.md), formula and table addresses there).
- Wind per step is `wind_table[(tick >> 5) & 255] + base_wind` ([P7.2](../../notes/P7.2-shot-physics.md)).
- Bit-exact against traces and 144 golden vectors (`tools_src/golden/shots.json`); ported in
  `port/src/shotPhysics.ts`.

## Unverified or open
- Wind in a match: captured matches had zero wind, so wind is verified only with the range tables' test wind
  ([P7.2](../../notes/P7.2-shot-physics.md), [P7.1b](../../notes/P7.1b-two-human-wind-modes-weapons.md)).
  **Pending** (PR 254, branch `rea/P7.1d`): the menu settings Windstärke and Windänderung build the wind table.
- Collision (0x4019b0) is not reimplemented, so the port cannot decide where a shot lands. The gates after the
  world bounds are now read (P8.3b, [notes](../../notes/P8.3b-collision-walk.md)): a flat-height test at the start
  (0x10000000), a 1024-unit grid walk with a diagonal split per cell, a hit test per cell against a height table,
  and returns 0x10000000 / 0x80000000 (hit), 0x40000000 (left the world), 0 (none). The walk needs two level tables
  (corner heights `DAT_02398518`, cell flags `DAT_02399870`) that are loaded at run time, so the port still lacks
  their source (follow-up P8.3ba).
- Types 0x30 and 0x33 and the spiral types are outside the model ([P7.2](../../notes/P7.2-shot-physics.md)).
- Wine only; no native Windows comparison.

## Do not use
The P4.3, P4.3b to P4.3d and P4.7b notes describe an earlier, wrong flight model.
