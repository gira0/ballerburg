# Damage and destruction

## Verified (static, from disassembly unless stated)
- The hit function is 0x403820. The hit id carries owner `(id >> 16) & 3`, a class `id & 0xf00000` and, for class
  0x100000, a cell index ([P4.4b](../../notes/P4.4b-castle-cell-damage-path.md)).
- Castle cells are 12-byte records per player (stride 0x160c). Type is the cell word `>> 10`; durability is a byte
  at +4 ([P4.4b](../../notes/P4.4b-castle-cell-damage-path.md),
  cell word address confirmed at runtime in [P4.5l](../../notes/P4.5l-palace-removal-capture.md)).
- Direct hit damage is the byte `[0x5356f7 + 10*t]`, `t` = hit record type. Per weapon (t = cost id - 0x22; names verified at runtime for ids 34-38 and 43-52, see [P4.22a](../../notes/P4.22a-hit-types-caps.md)): Katapult 12, Feuerkatapult 8, Langer Fritz 12, Heisse Gina 12, Trebuchet 12, Ballista 4, Feuerballista 4, Arcaballista 24, Kanone 16, Doppelkanone 16, Raketenwerfer II 1, Raketenwerfer 1, Dicke Luise 40, Hoellenorgel 16, Zeppelin 40. Ids 39-42 are unused and 53 is the gold transporter, which does not shoot. Hit types 0x14 to 0x18 (ids 54 to 58) are no weapons: explosion of a crater 32, Eishauch 12, explosion of a Munitionsfabrik 32, Zeppelin bomb 40, rocket splinter 24 ([P4.22b](../../notes/P4.22b-last-ids.md)). The manual gives no per-weapon damage numbers. Durability above the damage is
  reduced; otherwise the cell goes to the removal path, 0x405c20
  ([P4.4b](../../notes/P4.4b-castle-cell-damage-path.md)).
- Blast damage (byte `[0x5356f8 + 10*t]`, falls with distance) to the palace of a CPU castle at alarm level 2 is doubled (0x404385), before the
  shield halves it ([P1.10](../../notes/P1.10-open-functions.md), section 2). Ported, equal to the emulated original on 93 doubled
  blasts ([P8.3qe](../../notes/P8.3qe-alarm-blast.md)); seen in play ([P4.20d](../../notes/P4.20d-alarm-level-runtime.md)).
- Timed area damage (0x405670) is the byte `[0x535190 + cell type]`, one less with player flag 0x40, and reaches
  castle cells only ([P4.4b](../../notes/P4.4b-castle-cell-damage-path.md)).
- Area damage per cell type is the full 64-byte table at 0x535190; the reduction applies only to values above 1
  (0x405939..0x40594c). Full durability per type is the table at 0x53516c; a cell below half of it (`>> 1`) takes
  the half-durability branch (0x403c80 direct, 0x405a06 area). Read in [P8.3i](../../notes/P8.3i-area-table-durability.md).
- Blast: every hit on the ground or on a building also damages the buildings around it, falling off evenly to the reach of
  the hit type (10-byte records at 0x5356f0). Walls, towers and gates in between take the blast. The own castle is not spared
  ([P8.3pa](../../notes/P8.3pa-shot-impacts.md)).
- Fire: Feuerkatapult, Heisse Gina, Feuerballista and weapon 0x31 start a fire that damages buildings within 460 units every
  64 ticks and can spread. A powder mill or crater that falls explodes one tick later ([P8.3pa](../../notes/P8.3pa-shot-impacts.md)).
- Gold transporter: any ball that meets it ends there. A Ballista takes 4 of its 12 points, a Feuerballista all 12, other shots none.
  No blast, no counted hit, and the gold is lost (emulated original code,
  [P8.5fe](../../notes/P8.5fe-score-and-transporter.md)). Ported in `port/src/sim/airTargets.ts`.
- Zeppelin: the same rule for its own 12 points; fires and blasts do not reach it, its bomb does 40 with a blast (emulated original code,
  [P8.3pg](../../notes/P8.3pg-zeppelin-and-flying-hits.md)).
- Ported in `port/src/sim/impacts.ts` and `port/src/sim/fires.ts`: 4000 hits and 4500 battle ticks equal the emulated original.
- Area hit with zero damage skips the cell (0x405950 `je 0x405bdb`), even at durability 0; direct hit with zero damage removes a cell at durability 0 ([P8.3l](../../notes/P8.3l-area-hit-port.md)).
- Ported: `port/src/damage.ts` (tables, `applyDirectHit`, `applyAreaHit`, `isBelowHalfDurability`), tests in
  `port/test/damage.test.ts`, table reader `tools_src/cell_damage_tables.py --selfcheck`.
- Removing a cell also removes every weapon on its footprint. Removing a size-3 weapon (Katapult, Feuerkatapult,
  Langer Fritz, Heisse Gina, Trebuchet, Arcaballista, Dicke Luise, Hoellenorgel) also removes the platform cell under
  it, without a ruin. A normal removal leaves a ruin except for type 0x10
  ([P8.3lca](../../notes/P8.3lca-removal-callees.md), functions emulated, not checked in play).
- A cell that a hit leaves below half of its full durability stays but loses the weapons on it; platforms (types
  0x1f..0x21) are removed at that point. A castle keeps at most 30 ruins, the oldest goes first. The removal rules are
  ported in `port/src/removal.ts` and replay 200 vectors of the emulated original code; the match uses them
  ([P8.3lcb](../../notes/P8.3lcb-removal-cascade-port.md)).
- Removing a wall, a tower or a type 14 cell gives the walls next to it a new shape and turn; their size and durability
  stay. A lost Schatzkammer costs gold and a lost Bauernhaus costs people, see [economy.md](economy.md). Ported in
  `port/src/walls.ts` and `port/src/removalLosses.ts`, checked against the emulated original code
  ([P8.3lcc](../../notes/P8.3lcc-removal-losses.md)).
- Starting durability of a new cell (0x408100): full if the build time of its type is 0 or the build is queued while the
  flag 0x2378ca0 is clear, otherwise 0. During the build time (int16 table 0x535090, times 16 ticks) it rises evenly and ends at
  exactly the full value. LAN build records carry the same tick count
  ([P8.3ia](../../notes/P8.3ia-new-cell-durability.md), [P8.3ie](../../notes/P8.3ie-lan-build-gate-word.md)).
  Ported in `port/src/construction.ts`. Damage taken during the build stays, a building site cannot be repaired, and
  with Mauerausbau (player flag 0x2) small walls and towers become large ones at the end of the build, with their
  durability scaled ([P8.3if](../../notes/P8.3if-durability-build-up.md), functions emulated, not checked in play).
- Hits of other classes use the 10-byte records at 0x5356f0
  ([P4.4d](../../notes/P4.4d-non-cell-hit.md), [P4.4e](../../notes/P4.4e-object-list-loop.md),
  [P4.4h](../../notes/P4.4h-index-t-source.md)).
- The radial height writer 0x4063c0 never ran in 12 traced matches
  ([P4.4f](../../notes/P4.4f-height-writer-runtime.md)).
- Damage is credited to the player in one byte (0x23b4300): a ball's tick, a demolish order and a steering order set it.
  Explosions and spells do not, so their damage, statistics and Magischer Sand gold go to whoever acted last. Explosions
  emulated ([P8.3u](../../notes/P8.3u-magic-sand-explosions.md)), spells from the writers of the byte.
- A destroyed Götterstatue (type 0x1c) punishes the attacker, not its owner: five lightning strikes of 10 durability on
  random buildings in the castle of the player whose shot was processed last (0x2378c70). For a direct hit that is always
  the shooter. If an explosion or a fire finishes the Statue, a later shot by somebody else changes who pays. Nothing
  happens at the end of the round ([P4.19b](../../notes/P4.19b-statue-punishes-attacker.md), original code emulated, and
  the manual says the same).

## Unverified or open
- Terrain deformation: no runtime writer of the height grid is known on `main`.
  **Pending** (PR 218, branch `rea/P4.4`): the grid did not change in one Action-mode capture.
- Fire damage classes come from the manual only (palace 200 points: also read in the running game,
  [P7.5](../../notes/P7.5-area-durability-measured.md))
  ([P0.4](../../notes/P0.4-manual-readme.md)).
- Direct and area damage on castle cells match the tables in the running game (`tools_src/golden/damage.json`, 360 events,
  [P7.5](../../notes/P7.5-area-durability-measured.md)). The rest is checked against the emulated original only (P8.3ph).
