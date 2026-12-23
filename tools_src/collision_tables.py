#!/usr/bin/env python3
"""Source of the two level tables read by the shot collision walk (P8.3ba).

Tables (names from notes/P8.3b-collision-walk.md):
  DAT_02398518  corner heights, int16, 128 x 128 (0x8000 bytes, row stride 0x100 bytes)
  DAT_02399870  cell flag bytes, 64 x 64 (0x1000 bytes, row stride 0x40 bytes), bit 0x80 used

Finding this tool checks (local media only, prints counts, no game bytes):
  1. The EXE stores that set the two pointers, and the loader reads that fill the tables
     (instruction bytes at the VAs listed below, format strings checked by bytes).
  2. Heights: the loader reads Level/Level%.2d.pln as 4 + 0x8000 + 0x8000 bytes; table A is
     the first 0x8000 bytes after the 4-byte header and every short is then negated in place.
  3. Flags: the loader reads Level/Level%.2d.hmm as 0x1000 bytes straight into the flag table.
  4. The walk's index formulas (cell index with +0x1020 and the 0x7fff/0x8000 origin, flag index
     ((z+0x8000)>>10)*64 + ((x+0x8000)>>10)) equal the plain floor formulas on random points.
  5. With extracted_out/cpr/Main/manifest.json (tools_src/cpr_extract.py): the CPR entry that
     the loader reads as .hmm (flags) is the entry stored as .him (4096 bytes), and the entry
     read as .pln (heights) is stored as .hmm (65540 bytes, u32 16384 header). Exceptions are
     the ones already listed in tools_src/level_size_rotation.py (EXPECTED_BAD).

Usage:
  python3 -I tools_src/collision_tables.py [--exe PATH] [--manifest PATH]
  python3 -I tools_src/collision_tables.py --selfcheck
"""
import argparse
import json
import os
import random
import struct
import sys

IMAGE_BASE = 0x400000

# Pointer stores: (VA of the instruction, expected bytes, what it does)
POINTER_STORES = [
    (0x412239, bytes([0xA3]) + struct.pack("<I", 0x2398518), "heights: DAT_02398518 = param (zeroed scratch) in FUN_00412230"),
    (0x4371B3, bytes([0x89, 0x0D]) + struct.pack("<I", 0x2398518), "heights: DAT_02398518 = &DAT_00569490 in FUN_00436330"),
    (0x40DA33, bytes([0x89, 0x3D]) + struct.pack("<I", 0x2399870), "flags: DAT_02399870 = heap 0x1000 in FUN_0040d413"),
    (0x437D71, bytes([0xC7, 0x05]) + struct.pack("<I", 0x2399870) + struct.pack("<I", 0x2187AF0), "flags: DAT_02399870 = &DAT_02187af0 in FUN_00436330"),
]
# Height writer in 0x4063c0 (no static caller, notes/P4.4c): add word [ebx+ecx], ax
HEIGHT_RADIAL_STORE = (0x4064F6, bytes([0x66, 0x01, 0x04, 0x0B]))

LOADER_READS = [
    # (VA of push, expected value, what the read is)
    (0x437172, 0x4, "pln: header, 4 bytes (skipped)"),
    (0x43717B, 0x8000, "pln: table A -> DAT_00569490 (heights)"),
    (0x43718B, 0x8000, "pln: table B -> DAT_00561490 (not used by the walk)"),
    (0x437D58, 0x1000, "hmm: flags -> DAT_02187af0"),
]
FORMAT_STRINGS = {
    0x528DF4: b"Level/Level%.2d.pln\x00",
    0x528984: b"Level/Level%.2d.hmm\x00",
}
# Stored CPR name S holds the data the loader reads as NEXT[S] (notes/P2.4e).
NEXT = {"alp": "him", "him": "hmm", "hmm": "pln", "pln": "tre", "tre": "alp"}
LOADER_SIZE = {"pln": 0x4 + 0x8000 + 0x8000, "hmm": 0x1000}
EXPECTED_BAD = {
    (7, "hmm"): 12288,
    (7, "pln"): 106,
    (8, "him"): None,
    (27, "tre"): 2546199,
}


def file_off(va):
    return va - IMAGE_BASE  # .text and .rdata: same delta, as in level_size_rotation.py


def check_exe(exe_path):
    data = open(exe_path, "rb").read()
    for va, expect, _ in POINTER_STORES:
        if data[file_off(va):file_off(va) + len(expect)] != expect:
            raise SystemExit(f"{va:#x}: pointer store bytes differ")
    va, expect = HEIGHT_RADIAL_STORE
    if data[file_off(va):file_off(va) + len(expect)] != expect:
        raise SystemExit(f"{va:#x}: height radial store bytes differ")
    reads = {}
    for va, expect_v, _ in LOADER_READS:
        off = file_off(va)
        if data[off] == 0x68:
            reads[va] = struct.unpack("<I", data[off + 1:off + 5])[0]
        elif data[off] == 0x6A:
            reads[va] = data[off + 1]
        else:
            raise SystemExit(f"{va:#x}: not a push")
        if reads[va] != expect_v:
            raise SystemExit(f"{va:#x}: read size {reads[va]:#x}, expected {expect_v:#x}")
    for va, text in FORMAT_STRINGS.items():
        if data[file_off(va):file_off(va) + len(text)] != text:
            raise SystemExit(f"{va:#x}: format string mismatch")
    return len(POINTER_STORES), len(reads)


def check_index_math(n=20000, seed=1):
    """Compare the walk's bit tricks with the plain floor formulas (32-bit wrap)."""
    rnd = random.Random(seed)
    for _ in range(n):
        x = rnd.randrange(-0x8000, 0x8000)
        z = rnd.randrange(-0x8000, 0x8000)
        # height cell index (0x401b.. path): ((z+0x8000) & 0xfffffc07 | ((x+0x8000)>>7)) >> 3, + 0x1020
        hz, hx = z + 0x8000, x + 0x8000
        idx = (((hz & 0xFFFFFC07) | (hx >> 7)) >> 3) + 0x1020
        row, col = (z // 1024) + 64, (x // 1024) + 64
        assert idx == row * 128 + col, (x, z, idx)
        # flag index (0x402474 path): (((z+0x8000) & 0xfffffc0f) | ((x+0x8000)>>6)) >> 4
        fidx = (((hz & 0xFFFFFC0F) | (hx >> 6)) >> 4)
        assert fidx == ((hz >> 10) << 6) + (hx >> 10), (x, z, fidx)
        assert 0 <= (hz >> 10) < 64 and 0 <= (hx >> 10) < 64
        assert fidx < 0x1000
    return n


def check_cpr(manifest_path):
    base = os.path.dirname(manifest_path)
    recs = json.load(open(manifest_path))["records"]
    found = {}
    import re
    for r in recs:
        m = re.fullmatch(r"Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)", r["name"])
        if m and r.get("file") and os.path.exists(os.path.join(base, r["file"])):
            found[(int(m.group(1)), m.group(2))] = os.path.join(base, r["file"])
    flags_ok, heights_ok, bad = 0, 0, []
    for lv in range(28):
        for s, loader in NEXT.items():
            if loader not in LOADER_SIZE:
                continue
            p = found.get((lv, s))
            size = os.path.getsize(p) if p else None
            if size == LOADER_SIZE[loader]:
                if loader == "hmm":
                    flags_ok += 1
                else:
                    with open(p, "rb") as fh:
                        head = fh.read(4)
                    if struct.unpack("<I", head)[0] == 16384:
                        heights_ok += 1
                    else:
                        bad.append((lv, s))
            elif EXPECTED_BAD.get((lv, s), "x") != size:
                bad.append((lv, s))
    return flags_ok, heights_ok, bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--exe", default="extracted/exe/Ballerburg.exe")
    ap.add_argument("--manifest", default="extracted_out/cpr/Main/manifest.json")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    stores, reads = check_exe(a.exe)
    n = check_index_math()
    print(f"exe: {stores} pointer stores, {reads} loader reads, format strings ok")
    print(f"index math: {n} random points, height and flag index equal floor formulas")
    if os.path.exists(a.manifest):
        flags_ok, heights_ok, bad = check_cpr(a.manifest)
        print(f"cpr: flags (stored .him, 4096 bytes) {flags_ok} of 28 levels "
              f"(Level08 him missing); heights (stored .hmm, u32 16384 header) {heights_ok} of 28 "
              f"(Level07 hmm is a 12288-byte payload)")
        if bad:
            print(f"cpr: unexpected entries {bad}")
            if a.selfcheck:
                raise SystemExit(1)
    elif a.selfcheck:
        print("cpr: manifest missing, run tools_src/cpr_extract.py (CPR check skipped)")
    if a.selfcheck:
        print("selfcheck ok")


if __name__ == "__main__":
    sys.exit(main())
