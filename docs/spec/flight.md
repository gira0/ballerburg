# Shot flight

## Verified
- A shot is an integer simulation with one step per game tick; the landing point is known when the cannon fires
  ([P7.2](../../notes/P7.2-shot-physics.md)).
- Setup 0x406e60, step 0x4a0090, collision test after each step 0x4019b0 ([P7.2](../../notes/P7.2-shot-physics.md)).
- Angles are 1/4096 turns; y grows downwards. Launch speed is `speed[type] * power`. Drag is quadratic in the
  speed relative to the air, and wind acts only through drag. Gravity is added to vy each step
  ([P7.2](../../notes/P7.2-shot-physics.md), formula and table addresses there).
- Wind per step is `wind_table[(tick >> 5) & 255] + base_wind` ([P7.2](../../notes/P7.2-shot-physics.md)).
- Power is a byte from 1 to 255. Gravity is drawn once per match, `33 + rand() % 8`. A shot starts at the type's muzzle height plus
  the block under the weapon, and each type has its own elevation ([P8.3mc](../../notes/P8.3mc-shot-inputs.md), tables there).
- Bit-exact against traces and 144 golden vectors (`tools_src/golden/shots.json`); ported in
  `port/src/shotPhysics.ts`.

- Each ball of a shot gets its own random turn at launch (0x407a80), with `srand(tick)` before it. Balls per shot, spread and
  delay per type, the research bonus and the rockets 0x30 and 0x33 (power is the length of the thrust, then one or four balls go
  on) equal the original on every tick of 72 emulated shots ([P8.3p](../../notes/P8.3p-real-time-match-core.md), `port/src/sim/balls.ts`).

## Unverified or open
- Wind in a match: captured matches had zero wind, so wind is verified only with the range tables' test wind
  ([P7.2](../../notes/P7.2-shot-physics.md), [P7.1b](../../notes/P7.1b-two-human-wind-modes-weapons.md)).
  **Pending** (PR 254, branch `rea/P7.1d`): the menu settings Windstärke and Windänderung build the wind table.
- Collision (0x4019b0) is ported as a cell walk (`port/src/collision.ts`, notes/P8.3a-collision-walk-port.md): start test,
  1024-unit cells split by the diagonal, hit band 0 <= y - surface < 0x2000, end test below the surface, flags 0x10000000 /
  0x80000000 (hit on a liquid surface, cell bit 0x80, [P5.6d](../../notes/P5.6d-speech-triggers-loops.md)) and 0x40000000 (left the world). Tables come from the level files (`loadCollisionTables`,
  notes/P8.3ba-collision-tables.md). **Unverified at run time**: no captured hit tick or point, so tie-breaking at cell corners
  and the last unit of the hit point may differ from the game (follow-up P8.3ab, local capture).
- Buildings: 0x402b40 tests a shot step against the collision faces of each building (types below 0x22) and keeps the
  nearest hit ([P8.5ef](../../notes/P8.5ef-real-castle-layouts.md)). **Not ported**: the port uses the footprint and one
  height for all types (follow-up P8.5eg).
- Wine only; no native Windows comparison.

## Do not use
The P4.3, P4.3b to P4.3d and P4.7b notes describe an earlier, wrong flight model.
