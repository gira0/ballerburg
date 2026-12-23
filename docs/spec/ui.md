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
- **Open:** painted, non-clickable parts of the battle screen (P5.1a).
