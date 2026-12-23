#!/usr/bin/env python3
"""Castle footprints of every level, read from the EXE start-cell table (P8.5ea).

Builds on tools_src/castle_start_cells.py (P4.1i): for each level (0..27, one per
Level%.2d file) FUN_00480a40 writes four castle rectangles (x0, x1, y0, y1) in world
units, 0x400 per cell. This tool prints them for all levels as JSON, with the castle
centre in the port's frame:

  centre = ((x0 + x1) >> 1, (y0 + y1) >> 1); x is world x, z is the rectangle's y.

The frame is checked by port/scripts/castle-flat-check.mjs: on every castle rectangle of levels 0..27 the terrain height (port collision lookup at
(x, z) = (x, y)) is constant, i.e. the castle stands on a flat plateau. Under (x, -y) it is
not (see notes/P8.5ea-castle-anchors.md).

Output is game-derived numbers only (no bytes), written to extracted_out/ (gitignored) by
the asset pipeline (port/src/assetsCli.ts). Never committed.

Usage:
  python3 -I tools_src/castle_anchors.py [exe] [--out file.json]
  python3 -I tools_src/castle_anchors.py --selfcheck
"""
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import castle_start_cells as cs  # noqa: E402

LEVELS = 28  # Level00 .. Level27 (the table is valid for exactly these levels)
PLAYERS = 4
DEFAULT_EXE = cs.DEFAULT_EXE


def levels_json(b):
    out = []
    for lvl in range(LEVELS):
        castles = []
        for p, (col, row, typ) in enumerate(cs.castle_triples(b, lvl)):
            rect = cs.footprint(col, row, typ)
            if rect is None:
                raise ValueError(f"level {lvl} player {p}: castle type {typ} has no footprint")
            cx, cz = cs.centre(rect)
            castles.append({
                "player": p, "col": col, "row": row, "type": typ,
                "rect": list(rect), "centre": [cx, cz],
            })
        out.append({"level": lvl, "castles": castles})
    return out


def main(argv):
    here = os.path.dirname(os.path.abspath(__file__))
    if argv and argv[0] == "--selfcheck":
        exe = os.path.join(here, "..", DEFAULT_EXE)
        b = open(exe, "rb").read()
        assert hashlib.sha256(b).hexdigest() == cs.SHA256_EXPECTED, "unexpected EXE"
        lv = levels_json(b)
        assert len(lv) == LEVELS
        for entry in lv:
            assert len(entry["castles"]) == PLAYERS
            for c in entry["castles"]:
                x0, x1, y0, y1 = c["rect"]
                assert x1 > x0 and y1 > y0, c
                # Widths in cells: type 0 and 2 are 8 wide and 6 tall, type 1 and 3 are 6 wide and 8 tall.
                w, h = (x1 - x0 + 1) // cs.CELL, (y1 - y0 + 1) // cs.CELL
                assert (w, h) == ((8, 6) if c["type"] in (0, 2) else (6, 8)), c
                assert c["centre"] == [(x0 + x1) >> 1, (y0 + y1) >> 1], c
        # Level 0 as in notes/P4.1i-castle-position.md.
        l0 = [(c["centre"][0], c["centre"][1]) for c in lv[0]["castles"]]
        assert l0 == [(-1025, 21503), (25599, -1), (-23552, -3073), (0, -22529)], l0
        # Level 9 (the page's playable level) has its own four castles.
        assert lv[9]["castles"][0]["col"] == 4 and lv[9]["castles"][0]["row"] == -22, lv[9]
        print(f"castle_anchors selfcheck ok: {LEVELS} levels x {PLAYERS} castles, footprints 8x6 or 6x8")
        return 0

    exe = DEFAULT_EXE
    out = None
    args = list(argv)
    if "--out" in args:
        i = args.index("--out")
        out = args[i + 1]
        del args[i:i + 2]
    if args:
        exe = args[0]
    b = open(exe, "rb").read()
    doc = {
        "source": "Ballerburg.exe FUN_00480a40 start-cell table (VA 0x5362c1, 12 bytes per level)",
        "frame": "world units, 0x400 per cell; x = rect x, z = rect y",
        "levels": levels_json(b),
    }
    text = json.dumps(doc, separators=(",", ":"))
    if out:
        with open(out, "w") as f:
            f.write(text)
        print(f"{out}: {LEVELS} levels, {LEVELS * PLAYERS} castles")
    else:
        print(text)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
