#!/usr/bin/env python3
"""Compare the level loader's read sizes (Ballerburg.exe) with the decoded
sizes of the Level*.{alp,him,hmm,pln,tre,jpg} entries in Main.cpr (P2.4e).

Finding this tool checks: the entry the CPR directory names S holds the bytes the
loader reads under the name NEXT[S], in the cycle alp -> him -> hmm -> pln -> tre -> alp.
Same-name sizes never match (0 of 140).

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
# Stored entry S is read by the loader under the name NEXT[S] (decoded size equals
# LOADER_SIZE[NEXT[S]]) in 136 of 140 level slots.
NEXT = {"alp": "him", "him": "hmm", "hmm": "pln", "pln": "tre", "tre": "alp"}
# Known exceptions, keyed by stored name S (each is in notes/P2.4e-pln-tre-size-mismatch.md).
EXPECTED_BAD = {
    (7, "hmm"): 12288,      # Level07.hmm holds a tre-sized payload
    (7, "pln"): 106,        # Level07.pln is a 106-byte raw record
    (8, "him"): None,       # Level08.him is missing (empty record)
    (27, "tre"): 2546199,   # Level27.tre is a 2.5 MB JPEG
}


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
    """Stored entry S is the data the loader reads under the name NEXT[S]."""
    ok, bad = 0, {}
    for lv in range(28):
        for s, loader_name in NEXT.items():
            size = found.get((lv, s))
            if size is None:
                bad[(lv, s)] = None
            elif size == LOADER_SIZE[loader_name]:
                ok += 1
            else:
                bad[(lv, s)] = size
    identity_ok = sum(1 for lv in range(28) for name in LOADER_SIZE
                      if found.get((lv, name)) == LOADER_SIZE[name])
    return ok, bad, identity_ok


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
    rot_ok, bad, ident_ok = analyse(found)

    print(f"loader reads (bytes): " + ", ".join(f"{k}={v}" for k, v in LOADER_SIZE.items()))
    print(f"stored S matches loader NEXT[S]: {rot_ok} of 140 level slots")
    print(f"same-name match: {ident_ok} of 140")
    print("exceptions:", sorted(bad.items(), key=lambda kv: kv[0]))

    if a.selfcheck:
        assert len(LOADER_READS) == 7 and len(FORMAT_STRINGS) == 6
        assert LOADER_SIZE["pln"] == 65540 and LOADER_SIZE["tre"] == 12288
        assert ident_ok == 0, ident_ok
        assert rot_ok == 136, rot_ok
        assert bad == EXPECTED_BAD, bad
        # Stored sizes of the five suffixes match the loader sizes for each level,
        # i.e. the stored hmm, pln, tre, him and alp decoded sizes are the set
        # {65540, 12288, 16384, 4096, 6144}.
        stored = {found[(lv, s)] for lv in range(28) for s in NEXT if (lv, s) in found}
        assert {65540, 12288, 16384, 4096, 6144} <= stored
        print("selfcheck ok: 7 loader reads, 6 format strings, 136 of 140 rotated matches, 4 exceptions")
    return 0


if __name__ == "__main__":
    sys.exit(main())
