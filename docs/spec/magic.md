# Magic

The port's copy of these rules is [`port/src/spells.ts`](../../port/src/spells.ts), tested in
`port/test/spells.test.ts`; the match wiring is [`port/src/sim/magic.ts`](../../port/src/sim/magic.ts). Evidence:
[P8.3rb](../../notes/P8.3rb-spells-in-match.md), [P8.3r](../../notes/P8.3r-spells-port.md),
[P4.17](../../notes/P4.17-magic-spells.md), [P4.17b](../../notes/P4.17b-regen-shield-readers.md) and
[PR 502](https://github.com/gira0/ballerburg/pull/502) (P4.17a). All 13 spells are checked
tick by tick against the original code in an emulator ([P8.3v](../../notes/P8.3v-spells-against-original.md)), not against the
running game.

## Casting
- There are 13 spells, ids 0x6e to 0x7d (without 0x75, 0x78, 0x79). Every magician starts with Regen. Up to four
  more are researched, 30 s each and free: three drawn at random, then the queen's own. The player does not choose. In chapters 5 and from 7 on, the first draw is
  one of Schutzzauber, Metallschild, Nebel and Sturm and the second one of the four attacks.
- A cast needs a Magierturm, a learned spell and a rested magician. The rest times are bytes at 0x53515a + id, in
  seconds. A research without a finished tower is lost. After a finished or cancelled research a rest that still runs ends at
  50 s ([P8.3rd](../../notes/P8.3rd-magic-and-research-menus.md)).
- No spell can be cast before the level's delay for that side is over (record byte +0x100, in 10 s). The level also names the allowed
  spells; Regen is always one of them ([P8.3pi](../../notes/P8.3pi-level-wind-spells-truce.md)).
- The order debits a human's Girokonto at once; a computer player pays from its budget pots when the spell starts.
- The spell starts 0x40 ticks after the cast and lasts `16 * byte 0x53517e[id]` ticks (16 ticks = 1 s).
- Three handlers run it: start 0x40aed0, tick 0x40bb10 (every tick after the start, the end tick included) and
  end 0x40c480.

## The spells
| id | name | gold | lasts | rest | reaches | effect |
|---|---|---|---|---|---|---|
| 0x6e | Schutzzauber | 300 | 40 s | 100 s | own castle | stops catapult and ballista shots |
| 0x6f | Metallschild | 300 | 40 s | 100 s | own castle | stops gun shots |
| 0x70 | Regenzauber | 300 | 20 s | 60 s | everybody | after 4 s puts out ordinary fires; weapons 0x2e..0x33 cannot fire |
| 0x71 | Nebel | 300 | 40 s | 90 s | everybody | hides the enemy from hit view and map (manual); CPU aims one level worse and ignores wind |
| 0x72 | Blitz | 400 | 2 s | 120 s | one enemy | at the end 37 damage to the cell under one random weapon; below half durability the weapon is lost |
| 0x73 | Gewitter | 500 | 6 s | 150 s | one enemy | up to 5 bolts of 10 damage on random economy buildings, at random times in the first 4 s |
| 0x74 | Sturm | 400 | 40 s | 90 s | everybody | extra wind of strength 175, new direction every 4 s, calm for the last 2 s |
| 0x76 | Erdbeben | 500 | 4 s | 150 s | one enemy | at the end every wall and tower loses 6 to 30 |
| 0x77 | Pesthauch | 500 | 6 s | 120 s | one enemy | 25 % of the people at the start leave, spread over the 6 s |
| 0x7a | Königlicher Schild | 700 | 90 s | 200 s | own castle | the two shields in turn, 10 s each; income rate + 2 for every Forest castle |
| 0x7b | Magischer Sand | 700 | 90 s | 200 s | enemy queens | Desert castles get a quarter of the gold value of the damage credited to them there, explosions included ([P8.3u](../../notes/P8.3u-magic-sand-explosions.md)) |
| 0x7c | Eishauch | 700 | 90 s | 200 s | enemy queens | after 5 s, 12 impacts of shot type 0x15 in each castle and half income until the end |
| 0x7d | Höllenquellen | 700 | 90 s | 200 s | enemy queens | 18 / max(2, castles) lava craters per castle, on free tiles, one tick after the start; the rest vanish at the end |

Queens: 0x7a Forest, 0x7b Desert, 0x7c Ice, 0x7d Volcano. An "enemy queens" spell hits every castle of another
team that does not serve the caster's queen.

## In the port
- An Eishauch impact uses the blast code of a shot ([P8.3pa](../../notes/P8.3pa-shot-impacts.md)), so walls shield what is behind them.
- Rain puts out the ordinary fires of the match, and a storm adds to the wind of every ball.
- A building that a spell destroys takes its share of gold or people along, as with a shot.
- A crater is a building order without build time (0x406730): its tile is reserved at once, and it enters the cell list at the
  head on the next tick. A shot that meets its faces stops there and damages it like any building.
- A spell goes on when its caster loses the Magierturm; only a research is lost.

## Where the code differs from the manual
- Regen costs 300, not 500.
- Pesthauch takes 25 % of the people, not 20 %.
- The manual says four sulphur springs; the code tries nine for one or two enemy castles and six for three.

## Open
- The visible parts (clouds, shield bubble, fog, screen shake) are not ported.
