#!/usr/bin/env python3
"""Compare the level loader's read sizes (Ballerburg.exe) with the decoded
sizes of the Level*.{alp,him,hmm,pln,tre,jpg} entries in Main.cpr (P2.4e).

Finding this tool checks: every entry has the size the loader reads under the same name
(140 of 140). The one-step rotation of notes/P2.4e (alp -> him -> hmm -> pln -> tre -> alp,
136 of 140 with four exceptions) came from the extractor's old record order, which gave each
name the data of the next record (notes/P8.7aa-level-picker-names.md); it now fits 0 of 140.

Inputs (local media only, nothing from the game is printed or embedded):
  extracted/exe/Ballerburg.exe       read instruction bytes at the loader call sites
  extracted_out/cpr/Main/manifest.json  written by tools_src/cpr_extract.py
  extracted_out/cpr/Main/entries/       decoded entry files

Usage:
  python3 -I tools_src/level_size_rotation.py [--exe PATH] [--manifest PATH]
  python3 -I tools_src/level_size_rotation.py --selfcheck
"""
import argparse
import json
import os
import re
import struct
import sys

IMAGE_BASE = 0x400000
# Loader call sites (VA), from `objdump -d` of Ballerburg.exe. The instruction at
# each VA is a push of the value listed (imm32 0x68, or imm8 0x6a).
LOADER_READS = [
    # (VA of push, expected imm32, what the read is)
    (0x437172, 0x4, "pln: header, 4 bytes (unused)"),
    (0x43717b, 0x8000, "pln: height table A (0x569490)"),
    (0x43718b, 0x8000, "pln: table B (0x561490)"),
    (0x437cfd, 0x3000, "tre: read into scatter buffer"),
    (0x437d58, 0x1000, "hmm: read into 0x2187af0"),
    (0x437207, 0x4000, "alp: read into 0x2183af0"),
    (0x4373b6, 0x1800, "him: read into 0x572210"),
]
# Format strings in the binary (VA of the string, text). Checked by bytes.
FORMAT_STRINGS = {
    0x528df4: b"Level/Level%.2d.pln\x00",
    0x528998: b"Level/Level%.2d.tre\x00",
    0x528984: b"Level/Level%.2d.hmm\x00",
    0x528db8: b"Level/Level%.2d.him\x00",
    0x528de0: b"Level/Level%.2d.alp\x00",
    0x528dcc: b"Level/Level%.2d.jpg\x00",
}
# Loader read size per suffix (bytes), from the table above. pln = 4 + 0x8000 + 0x8000.
LOADER_SIZE = {"pln": 0x4 + 0x8000 + 0x8000, "tre": 0x3000, "hmm": 0x1000,
               "him": 0x1800, "alp": 0x4000}
# The rotation of the old record order, kept as a counter-check.
NEXT = {"alp": "him", "him": "hmm", "hmm": "pln", "pln": "tre", "tre": "alp"}


def read_exe_pushes(exe_path):
    data = open(exe_path, "rb").read()
    out = {}
    for va, expect, _ in LOADER_READS:
        off = va - IMAGE_BASE  # .text: VA 0x401000 at file offset 0x1000, same delta
        if data[off] == 0x68:    # push imm32
            out[va] = struct.unpack("<I", data[off + 1:off + 5])[0]
        elif data[off] == 0x6A:  # push imm8 (small values such as 4)
            out[va] = data[off + 1]
        else:
            raise SystemExit(f"{va:#x}: not a push immediate")
    for va, text in FORMAT_STRINGS.items():
        off = va - IMAGE_BASE  # .rdata: same delta
        if data[off:off + len(text)] != text:
            raise SystemExit(f"{va:#x}: format string mismatch")
    return out


def level_entries(manifest_path):
    base = os.path.dirname(manifest_path)
    recs = json.load(open(manifest_path))["records"]
    found = {}
    for r in recs:
        m = re.fullmatch(r"Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)", r["name"])
        if not m or not r.get("file"):
            continue
        p = os.path.join(base, r["file"])
        if os.path.exists(p):
            found[(int(m.group(1)), m.group(2))] = os.path.getsize(p)
    return found


def analyse(found):
    """(slots whose size fits their own name, the slots that do not, slots that fit the old rotation)."""
    bad = {(lv, s): found.get((lv, s)) for lv in range(28) for s in LOADER_SIZE
           if found.get((lv, s)) != LOADER_SIZE[s]}
    rotated = sum(1 for lv in range(28) for s, other in NEXT.items()
                  if found.get((lv, s)) == LOADER_SIZE[other])
    return 28 * len(LOADER_SIZE) - len(bad), bad, rotated


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--exe", default="extracted/exe/Ballerburg.exe")
    ap.add_argument("--manifest", default="extracted_out/cpr/Main/manifest.json")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()

    pushes = read_exe_pushes(a.exe)
    for va, expect, what in LOADER_READS:
        if pushes[va] != expect:
            raise SystemExit(f"{va:#x} ({what}): push {pushes[va]:#x}, expected {expect:#x}")
    found = level_entries(a.manifest)
    same_ok, bad, rotated = analyse(found)

    print("loader reads (bytes): " + ", ".join(f"{k}={v}" for k, v in LOADER_SIZE.items()))
    print(f"same-name match: {same_ok} of 140 level slots")
    print(f"old one-step rotation: {rotated} of 140")
    print("exceptions:", sorted(bad.items(), key=lambda kv: kv[0]))

    if a.selfcheck:
        assert len(LOADER_READS) == 7 and len(FORMAT_STRINGS) == 6
        assert LOADER_SIZE["pln"] == 65540 and LOADER_SIZE["tre"] == 12288
        assert same_ok == 140 and not bad, bad
        assert rotated == 0, rotated
        print("selfcheck ok: 7 loader reads, 6 format strings, 140 of 140 same-name matches")
    return 0


if __name__ == "__main__":
    sys.exit(main())
