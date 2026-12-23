# UI layout

Evidence: [notes/P5.1-ui-layout.md](../../notes/P5.1-ui-layout.md). Numbers: `python3 -I tools_src/ui_layout.py`.

- **Menus** use a fixed 800x600 layout at every configured resolution. A port can lay them out once and scale.
- **Battle screen:** six layouts, two control sizes (640/800, and 1024 up). The bottom controls keep their offset from the
  bottom centre. Edge panels slide in from the left and right in 400 ms.
- **List menu:** up to 6 visible entries of 265x38, vertical pitch `240 / n`, centred; some pages sit 112 px further left.
- **Items** are hit-tested from the last one added to the first; disabled items are skipped. A callback that returns 0 passes the click on
  ([notes/P3.10c](../../notes/P3.10c-button-callback-invoker.md)).
- **Unverified:** only 800x600 was compared with the running game.
- **Battle screen paint:** gauges, numbers, both castle maps, compass and all windows at the six sizes, with the drawing rules
  ([notes/P5.1a](../../notes/P5.1a-battle-screen-paint.md); numbers: `python3 -I tools_src/battle_paint.py`). Not compared with the running game.
- **Text alignment** (`sgl_SetTextMode`): 1 left, 2 right, 3 centre; y is the top of the text.
- **Open:** colour tables of the gauges and map cells; chat list and network box.
