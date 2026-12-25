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
  round check and no comments. Static reading, playable in the port ([P8.5g](../../notes/P8.5g-tutorials.md)).

- The state on tick 0 of all 32 missions, the 3 tutorials, 48 free matches of the four modes and 20 sets of own rules was made by the
  original start code in an emulator, and the port's equals it: cells, weapons, counters, gold, people, permissions, masks and wind
  ([P8.3x](../../notes/P8.3x-level-start-state.md)). Not covered: the trees (0x436330) and the time of day.
- Free matches never use plateau 0. Each castle draws one of five lists of its mode, 200 + 10 * mode + 0..4, on every map, so also on
  levels 6, 7, 11, 13, 20 and 27, which no campaign record uses ([P8.3x](../../notes/P8.3x-level-start-state.md)).

- Freies Spiel with own rules ("Frei"): the options page fills the record of Taktik or Strategie (0x49d9f0), with the same rights for all
  sides, and money and team per player. Emulated and playable in the port ([P8.5fb](../../notes/P8.5fb-own-rules-page.md)).
- The minutes +0xfd and +0xfe of a record end building and repairs for the person as well as for computer castles
  ([P8.5fb](../../notes/P8.5fb-own-rules-page.md)). Static reading.

## Unverified or open
- The height lookup is not part of the golden vectors ([P7.3b](../../notes/P7.3b-terrain-seeds-ai-stats.md)).
- Start values, goals and permissions of the 324-byte level records are decoded
  ([P8.5fa](../../notes/P8.5fa-play-missions-and-modes.md), [P8.5f](../../notes/P8.5f-menus-campaign-modes.md)); some fields are still open
  ([P2.5](../../notes/P2.5-level-record-fields.md)).
