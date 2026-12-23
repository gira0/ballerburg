#!/usr/bin/env python3
"""Check the castle footprints of the start-cell table against shots measured in the running game (P8.3mb).

The 16 in-match vectors of tools_src/golden/shots.json hold the world position every shot started from. A weapon
stands inside its castle, so each start must lie in one of the four footprints that castle_start_cells.py reads
for the level that was played. This tests every level 0..27 in both z signs and prints the counts.

  python3 -I tools_src/castle_frame_runtime.py
  python3 -I tools_src/castle_frame_runtime.py --selfcheck
Needs extracted/exe/Ballerburg.exe (local media). Prints numbers only.
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import castle_start_cells as cells  # noqa: E402

LEVELS = 28


def starts():
    shots = json.loads((HERE / "golden" / "shots.json").read_text())
    match = [s for s in shots if s["in_match"]]
    return match, sorted({tuple(s["start"]) for s in match})


def owner(rects, x, z):
    """Index of the footprint that contains (x, z), or None."""
    for i, (x0, x1, y0, y1) in enumerate(rects):
        if x0 <= x <= x1 and y0 <= z <= y1:
            return i
    return None


def table(exe, points):
    """(starts inside, level, z sign, starts per castle) for every level and sign, best first."""
    out = []
    for level in range(LEVELS):
        rects = [cells.footprint(*t) for t in cells.castle_triples(exe, level)]
        for sign in (1, -1):
            own = [owner(rects, x, sign * z) for x, _, z in points]
            out.append((sum(o is not None for o in own), level, sign, [own.count(i) for i in range(4)]))
    return sorted(out, key=lambda r: (-r[0], r[1], -r[2]))


def main(argv):
    exe = (HERE.parent / cells.DEFAULT_EXE).read_bytes()
    match, points = starts()
    rows = table(exe, points)
    print(f"{len(match)} in-match shots, {len(points)} different start positions")
    for n, level, sign, per in rows[:5]:
        print(f"level {level:2d} z={'+' if sign > 0 else '-'}y: {n} of {len(points)} inside a footprint, per castle {per}")
    if argv == ["--selfcheck"]:
        assert (len(match), len(points)) == (16, 15)
        assert rows[0] == (15, 0, 1, [3, 5, 5, 2]), rows[0]
        assert rows[1][0] == 11, rows[1]
        print("castle_frame_runtime selfcheck ok: all 15 starts fit level 0 with z = +y, the next best fit has 11")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
