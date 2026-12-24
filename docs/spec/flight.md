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
- Wind in a match: the settings Windstärke and Windänderung and the seed of the match give a table of 256 entries
  ([P7.1d](../../notes/P7.1d-wind-setting-record.md), checked in the running game). `port/src/sim/wind.ts` gives the same table for all
  54 settings ([P8.3pa](../../notes/P8.3pa-shot-impacts.md)). A level brings its own settings; of the missions only Vulkan 3 has wind ([P8.3pi](../../notes/P8.3pi-level-wind-spells-truce.md)).
- Buildings: 0x402b40 tests each step against the faces of the buildings on the square where the step starts and keeps the
  nearest hit, own castle included, except the block under the weapon. Ported with the faces from the user's EXE; 4000 emulated
  steps give the same hit points ([P8.3pa](../../notes/P8.3pa-shot-impacts.md)).

## Unverified or open
- Collision (0x4019b0) is ported as a cell walk (`port/src/collision.ts`, notes/P8.3a-collision-walk-port.md): start test,
  1024-unit cells split by the diagonal, hit band 0 <= y - surface < 0x2000, end test below the surface, flags 0x10000000 /
  0x80000000 (hit on a liquid surface, cell bit 0x80, [P5.6d](../../notes/P5.6d-speech-triggers-loops.md)) and 0x40000000 (left the world). Tables come from the level files (`loadCollisionTables`,
  notes/P8.3ba-collision-tables.md). **Unverified at run time**: no captured hit tick or point, but the emulated
  original gives the same hit points ([P8.3pa](../../notes/P8.3pa-shot-impacts.md); follow-up P8.3ab, local capture).
- Wine only; no native Windows comparison.

## Do not use
The P4.3, P4.3b to P4.3d and P4.7b notes describe an earlier, wrong flight model.
