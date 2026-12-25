# Economy and building

## Verified
- Money is gold: one signed int32 per player at 0x237f420 + p * 0x160c. The HUD shows it plus the dword at 0x237f428 (0x4514fe). That dword
  is not a second purse: an order subtracts its price there and the payment adds it back, so it is 0 or negative and
  the sum is what can still be spent ([P7.6](../../notes/P7.6-economy-played-match.md), runtime).
- A person pays for a building, weapon, research or spell when it starts, one tick after the order (0x408271, 0x40895a, 0x409b3f,
  0x40b07c); repairs and shots are paid with the order. The port does the same (`wealth.account`,
  [P8.3s](../../notes/P8.3s-whole-tick-comparison.md)).
- Costs are int16 values at 0x534f88, indexed by id. Building type, queued id and cost index are the same number
  ([P4.6b](../../notes/P4.6b-cost-id-type-map.md), [P4.6e](../../notes/P4.6e-object-type-cost-link.md)).
- Building ids and costs ([P4.6f](../../notes/P4.6f-object-type-names.md)):

  | id | building | cost |
  |---|---|---|
  | 0-11 | walls | 100 |
  | 12, 13 | towers | 500 |
  | 15 | castle gate | 150 |
  | 17 | Superwaffe | 5000 |
  | 18, 19 | Bauernhaus, Schänke | 500 |
  | 20 | Steinmetz | 700 |
  | 21 | Munitionsfabrik | 600 |
  | 22 | Waffenschmiede | 700 |
  | 24, 25 | Schatzkammer, Windmühle | 300 |
  | 26, 27 | Universalgenie, Magierturm | 900 |
  | 28 | Götterstatue | 700 |
  | 29 | Palast | 2000 |

- The port's copy of this table, with store addresses: [`port/src/economy.ts`](../../port/src/economy.ts) ([P8.3c](../../notes/P8.3c-economy-cost-table.md)).
- Type 14 is "Riesiger Turm" in the game's own name table (string type + 8 of ml_phrasen.dat). It and type 23, whose name there is
  "-", cost 1200 but never occur: no menu, castle list, computer, upgrade or level mask has them, and they have no model
  ([P4.22b, P4.6g](../../notes/P4.22b-last-ids.md)).

## Repair (order and pace checked in an emulator, [P8.3p](../../notes/P8.3p-real-time-match-core.md); price by decompile, [P8.3ca](../../notes/P8.3ca-repair-income.md))
- FUN_00486db0 (0x486db0) repairs a cell. Durability is the cell byte at +4, the maximum is `0x53516c + type`.
  Missing share times cost times 75 % is the price. Money is taken from cash first, then the Girokonto, and the
  whole spendable sum goes when it is short. The port rule is `port/src/repair.ts` (tested in `port/test/repair.test.ts`).
- A repair is paid at once and gives one point per 16 ticks, the Palast one per 8 ticks (0x406af0, 0x40a0f0). A building site
  and a cell under repair refuse it.
- With a finished Steinmetz a person's castle also repairs by itself: every 64 ticks (tick & 63 == 3) 0x426fa0 picks one damaged
  building by price, weapon on it and priority, and spends only what is above a reserve, 500 gold at the start (0 in Action).
  Priorities, threshold and reserve are 0x237f434 to 0x237f441; HotSeat switches it off. Checked in an emulator and against the
  11 repairs of the captured match ([P8.3s](../../notes/P8.3s-whole-tick-comparison.md)). Port: `port/src/sim/autoRepair.ts`,
  The order `autoRepair` sets threshold (0 to 100 in steps of 5) and reserve (0 to 99 hundreds of gold).
- The player sets reserve and priorities in the window of F5 or the panel button (screen 7). It needs a finished
  Steinmetz; the button is off after the level's repair minutes, in HotSeat, above level 8 and in Freies Spiel's Action
  (0x45a48e). Five rows (Palast, walls and towers, Bauernhaus and Steinmetz, other buildings, weapons) take 0 to 3.
  Each button writes all five and clears every other type, so after the first press the Superwaffe is no longer
  repaired. The window has no control for the threshold: its functions 0x45ef40 and 0x45ef80 are referenced nowhere.
  Checked in an emulator ([P8.3t](../../notes/P8.3t-automatic-repair-window.md)). Port: `port/src/sim/repairWindow.ts`,
  order `priorities`; window in `port/src/ui/repairWindow.ts`.
- The build menu stores the id and the buy handler queues it
  ([P4.6j](../../notes/P4.6j-menu-to-placement.md)).
- Research (Waffenausbau) uses cost ids 106 to 109, not 14 and 23 (108 from
  [P4.6h](../../notes/P4.6h-research-cost-ids.md); 109 from the completion switch in
  [P4.14](../../notes/P4.14-research-effects.md)).
- The end of a research is ported in `port/src/sim/research.ts`, equal to the emulated original with its oddities. After
  Mauerausbau shots meet the new faces and height. Without a finished Universalgenie a research is given up on the next tick
  ([P8.3pf](../../notes/P8.3pf-research-end.md)).
- Mauerausbau (id 91) at completion clears the basic wall ids 0-5 and tower 12 from the per-level
  allowed-build mask 0x23999b4 (`& 0x3fffefc0`). A new wall job gets class +6 only while the castle's
  research bit 0x2 is set (0x40868a). One tick after completion the standing walls and towers change too, and gain the
  difference in durability; other research ids do the same for weapons (0x4074b0, 0x409610,
  [P8.3qa](../../notes/P8.3qa-cpu-in-match.md), which corrects [P4.14a](../../notes/P4.14a-wall-aim-counters.md)).
- Cancelling a research gives half its price back one tick later (0x409f60). Some rows of the research menu need another research
  first ([P8.3rd](../../notes/P8.3rd-magic-and-research-menus.md)).
- Weapon cap: placement is refused when cap (0x237f497) <= orders not yet on the grid (0x237f496) + weapons on the
  grid (0x237f495); both are per player, stride 0x160c. 0x237f495 goes up when a weapon enters the grid and down when
  one is lost ([P4.14c](../../notes/P4.14c-weapon-counters-live.md), which corrects
  [P4.14a](../../notes/P4.14a-wall-aim-counters.md)).
- Placing a weapon (ids 0x22 to 0x35) does not change the people counter (0x237f4a8). The code subtracts a per-type
  weight, but no code fills that table (0x2378cac to 0x2378cbf), so every weight is 0
  ([P4.16b](../../notes/P4.16b-weight-table-never-filled.md); static proof, seen at runtime in [P4.16c](../../notes/P4.16c-population-weights-runtime.md)).
- Weapon names for ids from 0x22 up: [P4.6l](../../notes/P4.6l-cost-ids-34-53-names.md). Id 53 is the gold transporter, "Geldballon".
  Ids 39 to 42 (cost 1500) are unused: the game's name for them is "-" and nothing can order them
  ([P4.22b](../../notes/P4.22b-last-ids.md)).

## Unterstützen: sending gold (verified by code and emulation, [P4.18e](../../notes/P4.18e-unterstuetzen-recipient-credit.md))
- Needs a finished Schatzkammer. Each player can have one transfer under way at a time; the amount is 1000.
- The sender pays at once, at most the cash they have. A transporter flies from the sender's Schatzkammer to the
  recipient's Palast at 40 units per tick (1024 units per cell), 3584 units above the ground. The goal is fixed at the start.
- On arrival the recipient's cash grows by the full 1000, even if the sender paid less. A transporter destroyed on the
  way pays nobody, see [damage.md](damage.md).

## Losses with a building (0x4185d0, emulated original code, [P8.3lcc](../../notes/P8.3lcc-removal-losses.md))
- `n` = finished buildings of the type before the removal. A destroyed Schatzkammer costs `(gold - 2000) / n` gold if
  that is positive. For a computer castle the gold is cash plus unassigned gold; its pots are emptied and filled again.
- A destroyed Bauernhaus costs `people / n` people (one byte). Each finished Bauernhaus gives room for 10 people.
  The room only limits growth; no order is refused at the limit. The manual calls this readout "Bauern"
  ([P4.16a](../../notes/P4.16a-closed-blocked-tasks.md)).
- Nothing is lost with a building under construction or one its owner tears down.

## Income and gold limit in a match (read from the code, [P8.3p](../../notes/P8.3p-real-time-match-core.md))
- Every 32 ticks a castle with a finished Palast gets `base / 2 + people * base * tax / 800` gold (0x414f0b).
- Without a finished Schatzkammer gold is held at 2000 on every tick (0x4150ac, computer castles 0x415203); 100,000 is the most.
- A shot costs the int16 at 0x534fc4 + 2 * type, half as much again without a finished Munitionsfabrik; it is free in Action
  (0x4241f0).

## People and tax (read from the code, [P8.5fa](../../notes/P8.5fa-play-missions-and-modes.md))
- People change on tick 1 of every 32 by an even share of `40 - tax` people per 64 rounds: four times as many with a finished
  Windmühle, twice as many leave when the tax is above 40 (0x4180a0, 0x414d03). A finished Bauernhaus has room for 10.
- A finished Bauernhaus brings 5 people (record byte +0xf9, 0x4087d4). Those of the start castle do too, on top of the record's start
  people (+0x4c) and without a limit: mission 1.1 starts with 80 people and room for 60. Tutorials and own rules leave the start people
  out. Emulated ([P8.3x](../../notes/P8.3x-level-start-state.md)).
- Tax starts at 30, moves in steps of 5 and is at most 80. A computer castle takes 30, or 40 when its farms are full (0x418130).
- Start gold, people, income factor, research and permissions come from the level record (0x4a0510). The weapon limit comes from its
  research bits: 8, 6, 4, 3 or 2 weapons.
- Player kind: the record's character byte goes through table 0x5192bc, so only kinds 0..2 occur (0x42d600).
- Ported in `port/src/sim/economy.ts` and `port/src/campaign/setup.ts`.

- Runtime vectors of a played Strategie match (income, purchases, one research, repairs, shots):
  `tools_src/golden/economy.json`, replayed by `tools_src/economy_golden.py --selfcheck`. The port gets the same gold at all 200
  incomes of the person's castle from the same orders ([P8.3pj](../../notes/P8.3pj-port-follows-captures.md)).

## Unverified or open
- Gold cap 2000 without a Schatzkammer: found only for the start gold on the Freies Spiel options page. 0x46cf40 clamps it when the
  start building Schatzkammer (+0x14d) is switched off ([P4.13](../../notes/P4.13-mode-start-sets.md)). The in-match cap is at 0x4150ac (above).
- Start gold, build, weapon and magic permissions per Freies Spiel mode come from the records Lv8_1 to Lv8_4 (static reading,
  [P4.13](../../notes/P4.13-mode-start-sets.md)).
- The manual's advice of 40 % tax fits the code: 40 is where the people neither come nor go ([P4.22a](../../notes/P4.22a-hit-types-caps.md), [P0.4](../../notes/P0.4-manual-readme.md)).
- Income: the per-turn routine is FUN_00418fc0 (0x4191ca) with four pots capped at 3000. Its percentages come from a per-player kind row at 0x5354ce (kinds 0..2; no others occur, see above). The gates are CountBuildings (FUN_004210e0, counter groups from 0x536520) and NextUnmetBuildCode (FUN_0041aaa0, returns 0x11 when the build order is complete); see [P8.3cb](../../notes/P8.3cb-income-mode-gates.md), arithmetic in `port/src/income.ts`. Open: the letter-mask loop and its count (follow-up P8.3cc).
- Types 14 and 23 never stand in a castle ([P4.22b, P4.6g](../../notes/P4.22b-last-ids.md)).
