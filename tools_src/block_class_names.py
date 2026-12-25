#!/usr/bin/env python3
"""Names of the 15 block classes of P4.1da (P4.1db): they are the building types 0..14.

Usage: python3 -I tools_src/block_class_names.py [--selfcheck] [EXE [MAIN.CPR]]      (standard library only)

The class is the cell word >> 10, the building type. The game's own name of type t is string t + 8 of
ml_phrasen.dat (the text pointer the game reads is 0x535828 + 4 t, notes/P4.22b-last-ids.md). Names are read from
the user's own game copy; no game bytes are stored here.
"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import block_classes  # noqa: E402
import last_ids  # noqa: E402

GROUPS = [range(0, 6), range(6, 12), range(12, 13), range(13, 14), range(14, 15)]


def table(exe_path, cpr):
    with open(cpr, "rb") as f:
        data = f.read()
    phrases = last_ids.strings(data, 0x1020, 0x9840)
    offset, cap = block_classes.decode(exe_path)
    return [(t, phrases[t + 8], offset[t], cap[t]) for t in range(15)]


def selfcheck(rows):
    assert len(rows) == 15
    names = [r[1] for r in rows]
    for group in GROUPS:  # one name, one muzzle offset and one cap inside each group
        assert len({rows[t][1:] for t in group}) == 1, group
    assert len({names[g[0]] for g in GROUPS}) == len(GROUPS), "the five groups have five names"
    assert all(n.endswith("Mauer") for n in names[:12]) and all(n.endswith("Turm") for n in names[12:]), "walls, then towers"


def main(argv):
    paths = [a for a in argv if not a.startswith("--")]
    exe, cpr = (paths + [last_ids.EXE, last_ids.CPR][len(paths):])[:2]
    rows = table(exe, cpr)
    print("class  name           muzzle  max durability")
    for t, name, muzzle, cap in rows:
        print("%5d  %-13s  %6d  %d" % (t, name, muzzle, cap))
    if "--selfcheck" in argv:
        selfcheck(rows)
        print("selfcheck ok: 15 classes, 5 named groups (walls 0..11, towers 12..14)")


if __name__ == "__main__":
    main(sys.argv[1:])
