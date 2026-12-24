# UI layout

Evidence: [notes/P5.1-ui-layout.md](../../notes/P5.1-ui-layout.md). Numbers: `python3 -I tools_src/ui_layout.py`.

- **Menus** use a fixed 800x600 layout at every configured resolution. A port can lay them out once and scale.
- **Battle screen:** six layouts, two control sizes (640/800, and 1024 up). The bottom controls keep their offset from the
  bottom centre. Edge panels slide in from the left and right in 400 ms.
- **List menu:** up to 6 visible entries of 265x38, vertical pitch `240 / n`, centred; some pages sit 112 px further left.
- **Items** are hit-tested from the last one added to the first; disabled items are skipped. A callback that returns 0 passes the click on
  ([notes/P3.10c](../../notes/P3.10c-button-callback-invoker.md)).
- **Unverified:** only 800x600 was compared with the running game.
- **Open:** painted, non-clickable parts of the battle screen (P5.1a).

## Port menu

`port/web/menu.html` offers players, the four campaigns and the four free-play modes
([notes/P8.5f](../../notes/P8.5f-menus-campaign-modes.md)).

- Level 1 of each campaign is open; winning level n opens n + 1. Locked levels are left out of the list
  ([notes/P2.9a](../../notes/P2.9a-unlock-rule.md)).
- Mission goals are fields of the level record; nine missions have a second stage
  ([notes/P8.5f](../../notes/P8.5f-menus-campaign-modes.md)). **Unverified** at run time.
- **Not wired:** the battle page does not yet start the chosen mission or record a win (P8.5fa).

## Port: the match page ([P8.4fa](../../notes/P8.4fa-3d-match.md))
- `port/web/index.html` plays the match in 3D. The controls are the port's own: press a weapon, press a target, Fire; press a building to
  repair it or tear it down; Choose place puts a purchase on free ground. Mouse and touch do the same things.
- The game's own battle screen (panels, buttons) is not rebuilt yet (P8.4fh). The magic menu exists but stays hidden until a match can
  cast spells (P8.3rb).
