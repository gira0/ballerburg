# UI layout

Evidence: [notes/P5.1-ui-layout.md](../../notes/P5.1-ui-layout.md). Numbers: `python3 -I tools_src/ui_layout.py`.

- **Menus** use a fixed 800x600 layout at every configured resolution. A port can lay them out once and scale.
- **Battle screen:** six layouts, two control sizes (640/800, and 1024 up). The bottom controls keep their offset from the
  bottom centre. Edge panels slide in from the left and right in 400 ms.
- **List menu:** up to 6 visible entries of 265x38, vertical pitch `240 / n`, centred; some pages sit 112 px further left.
- **Player profiles** are pages of the list menu: choice (state 3 at program start, 9 from the options), delete list (5), confirm (0x20). The
  selected profile cannot be deleted, and the delete row needs two profiles. The name screen (0x13) returns to the main menu
  ([notes/P4.21d](../../notes/P4.21d-profile-screen-labels.md)).
- **Items** are hit-tested from the last one added to the first; disabled items are skipped. A callback that returns 0 passes the click on
  ([notes/P3.10c](../../notes/P3.10c-button-callback-invoker.md)).
- **Unverified:** only 800x600 was compared with the running game.
- **Battle screen paint:** gauges, numbers, both castle maps, compass and all windows at the six sizes, with the drawing rules
  ([notes/P5.1a](../../notes/P5.1a-battle-screen-paint.md); numbers: `python3 -I tools_src/battle_paint.py`). Not compared with the running game.
- **Text alignment** (`sgl_SetTextMode`): 1 left, 2 right, 3 centre; y is the top of the text.
- **Open:** colour tables of the gauges and map cells; chat list and network box.

## Port menu

`port/web/menu.html` offers players, the four campaigns and the four free-play modes
([notes/P8.5f](../../notes/P8.5f-menus-campaign-modes.md)).
`own-rules.html` holds the options of a free match with own rules ([notes/P8.5fb](../../notes/P8.5fb-own-rules-page.md)).

- With the user's cpr folder and `Ballerburg.exe` the page shows the game's own menus: every drawing call and hit area equals the
  emulated original's in 200 scenes, for mouse, touch and keys ([notes/P8.4h](../../notes/P8.4h-original-menus.md); numbers:
  `python3 -I tools_src/menu_paint.py`). HotSeat, medals, records, best times, credits, own rules and option values are off (P8.4ha).
  Without the files, or with `menu.html?plain`, the plain page stays.
- Level 1 of each campaign is open; winning level n opens n + 1. Locked levels are left out of the list
  ([notes/P2.9a](../../notes/P2.9a-unlock-rule.md)).
- Mission goals are fields of the level record; nine missions have a second stage
  ([notes/P8.5f](../../notes/P8.5f-menus-campaign-modes.md)). **Unverified** at run time.
- Start opens the battle page with the chosen mission or mode, and a win is recorded there
  ([notes/P8.5fa](../../notes/P8.5fa-play-missions-and-modes.md)).
- The game files are chosen once: both pages keep copies in the browser's storage until the user forgets them
  ([notes/P8.5fd](../../notes/P8.5fd-keep-picked-files.md)).
- The intro plays on the menu page, a mission's weapon clip after Start, and the campaign film after winning mission 8,
  from the user's converted files; each can be skipped ([notes/P8.4g](../../notes/P8.4g-videos.md)). The event table is
  [notes/P5.8](../../notes/P5.8-event-video-map.md), from static reading.
- HotSeat: two players from the list, a realm each, landscape and mode ([notes/P8.5h](../../notes/P8.5h-hotseat-page.md)).
- The original starts an outside player (`binkplay`) without a volume argument, so its three volumes do not act on a
  film; the port plays films at full level ([notes/P8.5ib](../../notes/P8.5ib-film-volume.md)). Not heard in the
  running game.

## Port: the match page ([P8.4fa](../../notes/P8.4fa-3d-match.md))
- `port/web/index.html` plays the match in 3D. The controls are the port's own: press a weapon, press a target, Fire; press a building to
  repair it or tear it down; Choose place puts a purchase on free ground. Mouse and touch do the same things.
- After the match a table shows the score, the values behind it and the par time ([P8.5ff](../../notes/P8.5fe-score-and-transporter.md)). The game's own
  result screen is not rebuilt.
- With a mouse and a large enough window the match shows the game's own battle screen, drawn from the player's files
  ([notes/P8.4fh](../../notes/P8.4fh-battle-screen.md)), with the game's fonts, frames, map and gauge colours, compass, countdown and
  message log ([notes/P8.4fi](../../notes/P8.4fi-battle-screen-look.md)). Buildings, weapons, magic and
  research open in the game's build window with turning model, price and description, with the original's rows and locks
  ([notes/P8.4fq](../../notes/P8.4fq-build-window.md)). "Unterstützen" and "Optionen" are lists on the left edge too; the options lead to
  the sound options, and each message has its sound ([notes/P8.4fp](../../notes/P8.4fp-support-options-pages.md)).
  The plain panel stays for touch and small windows. Both have magic
  and research menus with the rows of the game's menus ([P8.3rd](../../notes/P8.3rd-magic-and-research-menus.md)).
- While an advisor speaks, their film plays in the compass, on top of its markers and arrow, from the player's own `.sks` files
  ([notes/P8.4j](../../notes/P8.4j-talking-heads.md)). The plain panel has no compass and shows none.
- **Weapon view:** left and right turn by half a degree; up and down change the power, or the angle for weapon types 0x2b
  and 0x2c.
