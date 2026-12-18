#!/usr/bin/env python3
"""Table B of Level<nn>.hmm: per-cell texture id (low byte) and orientation (high byte).

P2.4k. Reads the extracted Main.cpr entries (tools_src/cpr_extract.py output) and the
EXE's 8-record orientation table at VA 0x52a9c0 (file offset 0x12a9c0, .data, verified in
notes/P2.4k-hmm-table-b.md). Prints statistics; --selfcheck asserts the numbers the note reports.
No game bytes are embedded in this file.

Usage:
  python3 -I tools_src/hmm_table_b.py [entries_dir] [--exe extracted/exe/Ballerburg.exe]
  python3 -I tools_src/hmm_table_b.py --selfcheck [entries_dir] [--exe ...]
"""
import argparse
import collections
import glob
import os
import struct
import sys

HDR = 4
TABLE_A_OFF = 4
TABLE_B_OFF = 4 + 0x8000          # 32772, second 0x8000-byte table
N = 128 * 128
EDGE_VALUE = 0xCDCD               # every level: exactly the last row + last column
ORIENT_VA = 0x52a9c0              # 256 records x 32 bytes; 8 used lanes (byte +4*k)
ORIENT_FILE_OFF = 0x12a9c0        # PE .data raw offset of ORIENT_VA (section .data, raw 0xfe000)
KNOWN_SHORT = "Level07"           # the .hmm entry is 12288 bytes (P2.4j), not a grid


def load_levels(entries_dir):
    out = {}
    for f in sorted(glob.glob(os.path.join(entries_dir, "*Level*.hmm.bin"))):
        name = os.path.basename(f).split("_", 1)[1].replace(".hmm.bin", "")
        with open(f, "rb") as fh:
            out[name] = fh.read()
    return out


def table_b(data):
    return struct.unpack_from("<%dH" % N, data, TABLE_B_OFF)


def orient_records(exe_path):
    with open(exe_path, "rb") as fh:
        fh.seek(ORIENT_FILE_OFF)
        t = fh.read(256 * 32)
    recs = []
    for r in range(256):
        recs.append(tuple(t[r * 32 + 4 * k] for k in range(8)))
    return recs


def corners(rec):
    """Four (x, y) corner pairs from 8 lanes, in the order the writer stores them
    (x/y lanes 0-1, 2-3, 6-7, 4-5), as read from FUN_00480370 at 0x480370."""
    return [(rec[0], rec[1]), (rec[2], rec[3]), (rec[6], rec[7]), (rec[4], rec[5])]


def stats(levels):
    lo_c, hi_c = collections.Counter(), collections.Counter()
    edge_ok = 0
    for name, data in levels.items():
        if len(data) != 65540:
            continue
        b = table_b(data)
        lo_c.update(x & 0xFF for x in b)
        hi_c.update(x >> 8 for x in b)
        cells = [i for i, x in enumerate(b) if x == EDGE_VALUE]
        rc = {(i // 128, i % 128) for i in cells}
        if len(cells) == 255 and all(r == 127 or c == 127 for r, c in rc):
            edge_ok += 1
    return lo_c, hi_c, edge_ok


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("entries", nargs="?", default="extracted_out/cpr/Main/entries")
    ap.add_argument("--exe", default="extracted/exe/Ballerburg.exe")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()

    levels = load_levels(a.entries)
    full = {k: v for k, v in levels.items() if len(v) == 65540}
    lo_c, hi_c, edge_ok = stats(levels)
    recs = orient_records(a.exe)
    if not a.selfcheck:
        print("grids (65540 bytes):", len(full), "short:", [k for k in levels if k not in full])
        print("lo (texture id) range:", min(lo_c), max(lo_c), "distinct:", len(lo_c))
        print("hi (orientation) values:", sorted(hi_c.items()))
        for i in range(8):
            print("record", i, corners(recs[i]))
        return 0

    fails = []

    def check(cond, msg):
        print(("ok   " if cond else "FAIL ") + msg)
        if not cond:
            fails.append(msg)

    check(len(full) == 27, "27 full-size grids (Level07 excluded)")
    check(set(levels) - set(full) == {n for n in levels if KNOWN_SHORT in n},
          "only the Level07 entry is short")
    check(all(struct.unpack_from("<I", d, 0)[0] == N for d in full.values()),
          "every full grid has header count 16384")
    check(edge_ok == 27, "each grid: exactly 255 cells 0xCDCD, all on row 127 or column 127 (%d/27)" % edge_ok)
    total = 27 * N
    check(sum(lo_c.values()) == total and sum(hi_c.values()) == total, "lo and hi cover %d cells" % total)
    check(max(lo_c) == 205 and min(lo_c) == 0, "lo range 0..205 (texture ids)")
    check(set(hi_c) <= set(range(8)) | {205}, "hi values are 0..7 or 205 (edge)")
    check(hi_c[205] == 27 * 255, "hi 205 count is the edge count 6885")
    check(hi_c[7] == max(v for k, v in hi_c.items() if k != 205), "hi 7 is the most common orientation")
    check(lo_c[205] == 27 * 255, "lo 205 count is the edge count 6885")
    rec_ok = all(len(set(corners(recs[i]))) == 4 and all(v in (0, 1) for c in corners(recs[i]) for v in c)
                 for i in range(8))
    check(rec_ok, "orientation records 0..7: 4 distinct corners of the unit square (0/1 lanes)")
    check(len({corners(recs[i]).__repr__() for i in range(8)}) == 8, "orientation records 0..7 are eight different corner maps")
    check(all(recs[i][k] in (0, 1) for i in range(8) for k in range(8)), "lanes of records 0..7 are 0 or 1")
    print("result:", "PASS" if not fails else "FAIL (%d)" % len(fails))
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
