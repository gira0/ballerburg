# Levels and terrain

## Verified
- Each level has five data records plus a background JPEG. All 28 levels have the sizes that the loader reads under the
  same names: `.pln` 65540, `.tre` 12288, `.hmm` 4096, `.him` 6144, `.alp` 16384 bytes. The name shift and the
  exceptions for levels 7, 8 and 27 in older notes came from the extractor ([P2.2m](../../notes/P2.2m-outdated-selfchecks.md)).
- Height table: 128 x 128 int16, negated on load; lookup 0x401540 with a triangle split
  ([P4.2b](../../notes/P4.2b-terrain-height-lookup.md)).
- Second table: texture id (low byte) and orientation (high byte) per cell
  ([P2.4k](../../notes/P2.4k-hmm-table-b.md)).
- Scatter objects: routine 0x4013f0 with the game's LCG, seeded per level load; the port can check placements
  against 98 seed pairs in `tools_src/golden/terrain_seeds.json`
  ([P4.2](../../notes/P4.2-terrain-rng.md), [P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).
- Castle position: centre of a start-cell footprint from the table at 0x5362c1, four per level
  ([P4.1i](../../notes/P4.1i-castle-position.md), [P4.1m](../../notes/P4.1m-castle-anchor-reconcile.md)).
- Castle grid to world: 32 x 24 cells of 0x100 units, corner at the start cell, turned by the castle type; byte 0
  of the level record is the start-table level ([P8.5ee](../../notes/P8.5ee-castle-grid-frame.md)).
- Castle layouts (`Data\Plateaus`): u32 words with a building type and a cell
  ([P4.1](../../notes/P4.1-plateau-reader.md), [P4.5h](../../notes/P4.5h-palace-cell-writer.md)). 145 lists: 128 packed,
  17 raw ([P2.2k](../../notes/P2.2k-cpr-header-order.md)). Each ends inside the 0x400 bytes read and has one palace
  ([P2.2m](../../notes/P2.2m-outdated-selfchecks.md)).
- Byte 1 of a campaign record is the human's castle slot, bytes 2..5 are the computer levels per slot (0 = human or
  empty). The browser match takes castles and slot from the record ([P8.5ef](../../notes/P8.5ef-real-castle-layouts.md)).
- Campaign: four campaigns of eight levels, goals listed in [P2.9](../../notes/P2.9-campaign-goals.md).
- Campaign records `Lv<chapter>_<level>_<k>.odn`: 58 with k=1, all 324 bytes. A second stage (k=2) is loaded for ten
  levels only; six more k=2 records are never requested, three of them short (292 bytes). Header directory names are
  read in the game's order, offset before name ([P8.3ch](../../notes/P8.3ch-short-campaign-records.md), all tools since
  [P2.2k](../../notes/P2.2k-cpr-header-order.md)).
- Campaign unlock: level 1 of each campaign is always open; level n + 1 is listed once the profile has won level n of
  the same campaign. Locked levels are left out of the menu, not greyed
  ([P2.9a](../../notes/P2.9a-unlock-rule.md)).
- Tutorials: records `Lv6_<1..3>_1.odn`, all on map 0. A checker (0x421380) looks once per second whether the task of the step is done;
  a step says at most four hints, the last one opens the help card, and the card's button after step 0x0a leads to the next tutorial. No
  round check and no comments. Writers of the flags are a static reading ([P8.5g](../../notes/P8.5g-tutorials.md)); the checker, its
  conditions, the hint ticks and the first hint were run in an emulator and the port equals them ([P8.5o](../../notes/P8.5o-tutorial-proof.md)).

- The state on tick 0 of all 32 missions, the 3 tutorials, 48 free matches of the four modes and 20 sets of own rules was made by the
  original start code in an emulator, and the port's equals it: cells, weapons, counters, gold, people, permissions, masks and wind
  ([P8.3x](../../notes/P8.3x-level-start-state.md)). Not covered: the trees (0x436330) and the time of day.
- Free matches never use plateau 0. Each castle draws one of five lists of its mode, 200 + 10 * mode + 0..4, on every map, so also on
  levels 6, 7, 11, 13, 20 and 27, which no campaign record uses ([P8.3x](../../notes/P8.3x-level-start-state.md)).

- Freies Spiel with own rules ("Frei"): the options page fills the record of Taktik or Strategie (0x49d9f0), with the same rights for all
  sides, and money and team per player. Emulated and playable in the port ([P8.5fb](../../notes/P8.5fb-own-rules-page.md)).
- The minutes +0xfd and +0xfe of a record end building and repairs for the person as well as for computer castles
  ([P8.5fb](../../notes/P8.5fb-own-rules-page.md)). Static reading.

- The 324-byte level record: 222 bytes have a reader in the game, 102 have none
  ([P2.13](../../notes/P2.13-level-record-bytes.md), checked by `tools_src/level_record_map.py`; start values, goals and permissions in
  [P8.5fa](../../notes/P8.5fa-play-missions-and-modes.md) and [P8.5f](../../notes/P8.5f-menus-campaign-modes.md)):

| Bytes | Size | Meaning | Read at (first three) | Port |
|---|---|---|---|---|
| +0x00 | 1 | number of the landscape, Level00..27 | 0x40dd2c, 0x40df6a, 0x40f811 (+9) | `map` |
| +0x01 | 1 | side the person plays | 0x409ab3, 0x40af3a, 0x40b44f (+16) | `human` |
| +0x02..+0x05 | 4 | per side: 0 a person, 1..10 computer level | 0x41507c, 0x41547a, 0x42578a (+20) | `cpuLevel` |
| +0x06..+0x09 | 4 | per side: character, picks the computer kind | 0x42d628, 0x4a0607, 0x4a127e | `character` |
| +0x0a..+0x0d | 4 | per side: queen served | 0x40b73c, 0x40b917, 0x40c0e6 (+17) | `queen` |
| +0x0e..+0x11 | 4 | per side: name number (phrase 144 on) | 0x4a1302, 0x4a133c | `name` |
| +0x12..+0x13 | 2 | no reader found | none | not parsed |
| +0x14..+0x23 | 16 | int32 per side | 0x42a0e6, 0x438492, 0x43851d (+4) | `startGold` |
| +0x24..+0x43 | 32 | int16 [from][to], negative = owed | 0x414a89, 0x414ab4, 0x414ad2 (+2) | `owed` |
| +0x44..+0x47 | 4 | per side: sides a computer castle attacks | 0x41f98f, 0x4201c7, 0x4a148a | `attack` |
| +0x48..+0x4b | 4 | per side: sides its walls face | 0x41f7a5, 0x4a146a | `enemies` |
| +0x4c..+0x4f | 4 | per side | 0x4a0744 | `startPeople` |
| +0x50..+0xab | 92 | no reader found | none | not parsed |
| +0xac..+0xaf | 4 | per side: castle layout number, 0xff = side absent | 0x40b6c2, 0x40b749, 0x40b8aa (+25) | `plateau`, `present` |
| +0xb0..+0xb3 | 4 | per side | 0x414f1d, 0x414f50, 0x42a101 (+2) | `incomeFactor` |
| +0xb4..+0xc3 | 16 | u32 mask per side | 0x418f3c, 0x419000, 0x42a4f5 (+19) | `researchAllowed` |
| +0xc4..+0xc5 | 2 | word: bits 14-15 = 1, the rest a side that loses people with whoever destroys its buildings (only Lv2_7_1) | 0x418b41, 0x418b63 | `sharedLoss` (P2.13); `removal.ts` has the rule, `applyStartCounters` sets it in the match (P2.13a; emulated start equal in `level_start_vectors.py`); it is the mission rule of 2.7, see [P2.13b](../../notes/P2.13b-shared-loss-why.md) |
| +0xc6 | 1 | scratch: written 60 at 0x411f7f before it is read, so the file byte has no effect | 0x411fc4 | not parsed |
| +0xc7 | 1 | 2 bits per side | 0x417668, 0x42a188, 0x42a243 (+2) | `team` |
| +0xc8..+0xcb | 4 | per side: crest and colour | 0x4378f9, 0x45171a, 0x451776 (+22) | `crest` |
| +0xcc..+0xdb | 16 | u32 mask per side | 0x409d01, 0x409d08, 0x409d2d (+16) | `weaponsAllowed` |
| +0xdc..+0xeb | 16 | u32 mask per side | 0x415f1c, 0x415f74, 0x415ff6 (+11) | `spellsAllowed` |
| +0xec..+0xed | 2 | int16, gravity of the shots | 0x4a0156 | `gravity` |
| +0xee..+0xef | 2 | int16, 1/4096 turns | 0x411f93 | `wind.angle` |
| +0xf0 | 1 | 0..8; spells write it during a match | 0x411fac, 0x44e969, 0x459231 (+1) | `wind.strength` |
| +0xf1 | 1 | 0..5, how often the wind turns | 0x411fe7 | `wind.change` |
| +0xf2 | 1 | no reader found | none | not parsed |
| +0xf3 | 1 | above 0: gunpowder weapons do not fire; Regen adds and removes 1 | 0x40bbfe, 0x40c521, 0x42466f (+1) | `rainStart` (P2.13); the match starts with it (P2.13a; 0 in all 103 emulated starts, the one record with 5, Lv0_0_1, is loaded by no menu) |
| +0xf4 | 1 | above 0: fog; Nebel adds and removes 1 | 0x40b509, 0x40c53c, 0x422a75 (+2) | `fogStart` (P2.13); the match starts with it (P2.13a; 0 in all 103 emulated starts) |
| +0xf5 | 1 | time of day of the level | 0x4079d4, 0x40e2df, 0x412009 (+4) | `dayTime` |
| +0xf6 | 1 | 1: nobody fires at night | 0x42423f | `peaceAtNight` (own-rules page only; no match rule, P8.3qc) |
| +0xf7 | 1 | building at night allowed | 0x40ec8c, 0x419bb4, 0x41a3d6 (+14) | `nightWork` |
| +0xf8 | 1 | most buildings | 0x406781, 0x412b13, 0x41b0c8 (+10) | `buildingLimit` |
| +0xf9 | 1 | people a new Bauernhaus brings | 0x4087fa | `farmPeople` (own-rules page only) |
| +0xfa | 1 | no reader found | none | not parsed |
| +0xfb | 1 | most Bauernhaeuser of a computer castle | 0x412ac2, 0x41b3c2, 0x45eb27 (+2) | `maxFarms` |
| +0xfc | 1 | end of wall building | 0x41c7f6, 0x483b29 | `wallMinutes` |
| +0xfd | 1 | end of building | 0x40f942, 0x41a3a4, 0x41b0f7 (+9) | `buildMinutes` |
| +0xfe | 1 | end of repair | 0x40ecbc, 0x419b87, 0x41c6d7 (+8) | `repairMinutes` |
| +0xff | 1 | the person loses after this time | 0x4169a4 | `loseMinutes` |
| +0x100..+0x103 | 4 | per side, 10 s units: no shot and no spell before | 0x41593a, 0x424373, 0x424451 (+5) | `attackStart` |
| +0x104 | 1 | minutes of peace; the first attack writes 0 | 0x41590e, 0x424f0d | `truceMinutes` |
| +0x105 | 1 | minutes between choices of an opponent, 0 = 240 | 0x41f84c | `chooseMinutes` |
| +0x106 | 1 | no reader found | none | not parsed |
| +0x107 | 1 | 1: the small map of an enemy castle is drawn; Nebel writes 0, its end writes 1 | 0x4103d8, 0x4539b5, 0x453a4d (+1) | `enemyView` (P2.13); the port has its own fog flag |
| +0x108 | 1 | no reader found | none | not parsed |
| +0x109 | 1 | sides whose palace must stand | 0x4168c3, 0x4169c9 | `keepPalaces` |
| +0x10a..+0x10b | 2 | no reader found | none | not parsed |
| +0x10c..+0x10f | 4 | int32, gold to win | 0x416d5b | `winGold` |
| +0x110 | 1 | people to win | 0x416d86 | `winPeople` |
| +0x111 | 1 | minutes to win | 0x416d9f | `winMinutes` |
| +0x112..+0x119 | 8 | u16 per side: buildings to own | 0x4166d3 | `need` |
| +0x11a..+0x121 | 8 | u16 per side: beaten when all are lost | 0x4168e0, 0x41696d, 0x4169ef (+3) | `keep` |
| +0x122..+0x123 | 2 | no reader found | none | not parsed |
| +0x124..+0x133 | 16 | u32 mask per side, finished at the start | 0x42a50f, 0x42a5cd, 0x42a607 (+4) | `research` |
| +0x134..+0x143 | 16 | u32 mask per side | 0x409df8, 0x409e05, 0x415105 (+16) | `buildAllowed` |

## Unverified or open
- The height lookup is not part of the golden vectors ([P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).
