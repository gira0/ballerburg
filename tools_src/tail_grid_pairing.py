#!/usr/bin/env python3
"""P2.4j: test whether the 65540-byte tail record under Level27.jpg is a height grid, and whether
smoothness or similarity separates a Level07 pairing from Level27 (hypothesis from notes/P2.4g).

Input: the CPR directory written by tools_src/cpr_extract.py (extracted_out/cpr/Main/manifest.json and
entries/). Only sizes, offsets and numbers are printed; no game bytes are written anywhere.

Table A layout is the one from tools_src/terrain_table_link.py (P2.4f): u32 count 16384, then 16384
signed int16 values, row-major 128 x 128, starting at byte 4. Table B is the next 0x8000 bytes.

Measures:
  roughness  mean absolute difference between 4-neighbours (lower = smoother)
  corr       Pearson correlation between two tables (cell by cell)

Usage:
  python3 -I tools_src/tail_grid_pairing.py [--manifest PATH]
  python3 -I tools_src/tail_grid_pairing.py --selfcheck [--manifest PATH]
"""
import argparse
import array
import json
import math
import os
import re
import statistics
import struct
import sys

SIDE = 128
HDR = 4
TABLE = 0x8000
LEN = HDR + 2 * TABLE  # 65540
COUNT = 16384
TAIL_OFF = 138655616   # Level27.jpg record (P2.4g)
TAIL_LEVEL = 27
TAIL_NAME = "Level\\Level27.jpg"


def load_grids(manifest_path):
    base = os.path.dirname(manifest_path)
    recs = json.load(open(manifest_path))["records"]
    inline, tail = {}, []
    for r in recs:
        m = re.fullmatch(r"Level\\Level(\d\d)\.(hmm|jpg)", r["name"])
        if not r.get("file") or not m:
            continue
        p = os.path.join(base, r["file"])
        if not os.path.exists(p) or os.path.getsize(p) != LEN:
            continue
        with open(p, "rb") as f:
            if struct.unpack("<I", f.read(4))[0] != COUNT:
                continue
        lv = int(m.group(1))
        if m.group(2) == "hmm":
            inline[lv] = p
        else:
            tail.append((lv, r["off"], r["name"], p))
    return inline, tail


def table(path, which):
    with open(path, "rb") as f:
        d = f.read(LEN)
    a = array.array("h")
    a.frombytes(d[HDR + which * TABLE: HDR + (which + 1) * TABLE])
    return list(a)


def roughness(t):
    s = k = 0
    for r in range(SIDE):
        b = r * SIDE
        for c in range(SIDE - 1):
            s += abs(t[b + c] - t[b + c + 1])
            k += 1
    for r in range(SIDE - 1):
        b = r * SIDE
        for c in range(SIDE):
            s += abs(t[b + c] - t[b + SIDE + c])
            k += 1
    return s / k


def corr(a, b):
    n = len(a)
    ma = sum(a) / n
    mb = sum(b) / n
    num = sum((x - ma) * (y - mb) for x, y in zip(a, b))
    da = math.sqrt(sum((x - ma) ** 2 for x in a))
    db = math.sqrt(sum((y - mb) ** 2 for y in b))
    return num / (da * db) if da and db else float("nan")


def analyse(manifest):
    inline, tail = load_grids(manifest)
    tails = [t for t in tail if t[1] == TAIL_OFF]
    if not tails:
        raise SystemExit("tail record at %d not found" % TAIL_OFF)
    tlv, toff, tname, tpath = tails[0]
    A = {lv: table(p, 0) for lv, p in inline.items()}
    B = {lv: table(p, 1) for lv, p in inline.items()}
    TA = table(tpath, 0)
    TB = table(tpath, 1)
    rough = {lv: roughness(A[lv]) for lv in A}
    return {
        "inline": inline, "A": A, "B": B, "TA": TA, "TB": TB,
        "rough": rough, "rough_tail": roughness(TA), "rough_tail_b": roughness(TB),
        "corr": {lv: corr(TA, A[lv]) for lv in A},
        "nb": [corr(A[lv], A[lv + 1]) for lv in sorted(A) if lv + 1 in A],
        "tail_name": tname, "tail_off": toff, "tail_level": tlv,
    }


def report(r):
    print("in-line hmm grids (table A is a 128x128 int16 grid): %d" % len(r["inline"]))
    print("tail grid: %s at %d, level tag %02d" % (r["tail_name"], r["tail_off"], r["tail_level"]))
    rs = list(r["rough"].values())
    print("roughness A in-line: min %.2f  median %.2f  max %.2f" % (min(rs), statistics.median(rs), max(rs)))
    rb = [roughness(r["B"][lv]) for lv in r["B"]]
    print("roughness B in-line: min %.2f  median %.2f  max %.2f" % (min(rb), statistics.median(rb), max(rb)))
    below = sum(1 for v in rs if v < r["rough_tail"])
    print("roughness A tail: %.2f (rank %d of %d, %d in-line grids are smoother)"
          % (r["rough_tail"], below + 1, len(rs) + 1, below))
    print("roughness B tail: %.2f" % r["rough_tail_b"])
    print("corr(tail A, in-line A) by level:")
    print("  " + " ".join("%02d:%+.3f" % (lv, r["corr"][lv]) for lv in sorted(r["corr"])))
    best = max(r["corr"], key=lambda lv: abs(r["corr"][lv]))
    print("max |corr| %.4f at level %02d" % (abs(r["corr"][best]), best))
    print("corr(tail A, Level27 in-line A) = %+.4f" % r["corr"][27])
    print("neighbour corr of in-line grids (lv vs lv+1): mean %+.4f  min %+.4f  max %+.4f"
          % (statistics.mean(r["nb"]), min(r["nb"]), max(r["nb"])))


def selfcheck(manifest):
    r = analyse(manifest)
    report(r)
    assert len(r["inline"]) == 27, len(r["inline"])
    assert 7 not in r["inline"], "Level07 has an in-line grid after all"
    assert r["tail_off"] == TAIL_OFF and r["tail_level"] == TAIL_LEVEL
    assert len(r["TA"]) == COUNT and len(r["TB"]) == COUNT
    # smoothness of the tail grid sits inside the in-line range (it is a terrain-like grid)
    rs = list(r["rough"].values())
    assert min(rs) <= r["rough_tail"] <= max(rs), r["rough_tail"]
    # no cross-level correlation: the tail grid is not a near copy of any in-line grid
    assert max(abs(v) for v in r["corr"].values()) < 0.5
    # the neighbour correlations of in-line grids are of the same size, so a correlation test
    # cannot tell a level's pairing from a neighbour's
    assert abs(statistics.mean(r["nb"])) < 0.3
    print("selfcheck ok")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="extracted_out/cpr/Main/manifest.json")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    if a.selfcheck:
        selfcheck(a.manifest)
    else:
        report(analyse(a.manifest))


if __name__ == "__main__":
    sys.exit(main())
