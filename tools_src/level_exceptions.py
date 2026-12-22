#!/usr/bin/env python3
"""Explain the four level-slot exceptions of the one-step name shift (P2.4g).

Reads the CPR manifest and the decoded entry files written by tools_src/cpr_extract.py
for Levels 07, 08 and 27 and prints, per level, where each record sits, its decoded size,
its first bytes as a kind (JPEG / grid header / zero-filled / text), and whether the
loader's read size for the name it is stored under matches.

Inputs (local media only; nothing from the game is printed, only sizes, offsets and kinds):
  extracted_out/cpr/Main/manifest.json   written by tools_src/cpr_extract.py
  extracted_out/cpr/Main/entries/        decoded entry files

Usage:
  python3 -I tools_src/level_exceptions.py [--manifest PATH]
  python3 -I tools_src/level_exceptions.py --selfcheck
"""
import argparse
import json
import os
import re
import struct
import sys

# Loader read sizes per suffix (see tools_src/level_size_rotation.py and notes/P2.4e).
LOADER_SIZE = {"pln": 65540, "tre": 12288, "hmm": 4096, "him": 6144, "alp": 16384}
NEXT = {"alp": "him", "him": "hmm", "hmm": "pln", "pln": "tre", "tre": "alp"}
LEVELS = (7, 8, 27)


def load(manifest_path):
    base = os.path.dirname(manifest_path)
    recs = json.load(open(manifest_path))["records"]
    out = {}
    for r in recs:
        m = re.fullmatch(r"Level\\Level(\d\d)\.(alp|him|hmm|pln|tre|jpg)", r["name"])
        if not m:
            continue
        lv, suffix = int(m.group(1)), m.group(2)
        if lv not in LEVELS:
            continue
        entry = {"off": r.get("off"), "status": r.get("status"), "file": None, "size": 0, "kind": "missing"}
        if r.get("file"):
            p = os.path.join(base, r["file"])
            if os.path.exists(p):
                data = open(p, "rb").read(16)
                entry["file"] = r["file"]
                entry["size"] = os.path.getsize(p)
                entry["kind"] = kind_of(data, entry["size"])
        out[(lv, suffix)] = entry
    return out


def kind_of(head, size):
    if head[:4] == b"\xff\xd8\xff\xe0":
        return "jpeg"
    if size == 65540 and struct.unpack("<I", head[:4])[0] == 16384:
        return "grid-hdr16384"
    if head[:8] == b"\x00" * 8:
        return "zero-start"
    if head.startswith(b"ATTRIB"):
        return "text"
    return "other"


def report(found):
    rows = []
    for lv in LEVELS:
        for s in ("alp", "him", "hmm", "pln", "tre", "jpg"):
            e = found.get((lv, s))
            if e is None:
                continue
            fit = "n/a" if s not in NEXT else (
                "match" if e["size"] == LOADER_SIZE[NEXT[s]] else "no")
            rows.append((lv, s, e["status"], e["off"], e["size"], e["kind"], fit))
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="extracted_out/cpr/Main/manifest.json")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    found = load(a.manifest)
    rows = report(found)
    print("level suffix status      offset      size  kind          shift-fit")
    for lv, s, st, off, size, kind, fit in rows:
        print(f"{lv:>5} {s:<6} {st:<11} {off!s:>11} {size:>7}  {kind:<13} {fit}")

    if a.selfcheck:
        g = lambda lv, s: found[(lv, s)]
        # Level 07: the 65540-byte loader-pln slot is absent; tre-sized and text entries are off.
        assert g(7, "hmm")["size"] == 12288 and g(7, "pln")["size"] == 106
        # "raw-text" since P2.3 classified the uncovered records (notes/P2.3-raw-uncovered-records.md)
        assert g(7, "pln")["status"] == "raw-text" and g(7, "tre")["size"] == 16384
        assert g(7, "him")["size"] == 4096 and g(7, "alp")["size"] == 6144
        # Level 08: him is empty; hmm, pln, tre and alp follow the shift.
        assert g(8, "him")["status"] == "empty" and g(8, "him")["size"] == 0
        assert g(8, "hmm")["size"] == 65540 and g(8, "pln")["size"] == 12288
        # Level 27: the JPEG sits in the tre slot (loader alp slot 16384 is absent in-line),
        # and a second 65540-byte grid-header record sits at the 138 MB tail under jpg.
        assert g(27, "tre")["kind"] == "jpeg" and g(27, "tre")["size"] == 2546199
        assert g(27, "jpg")["size"] == 65540 and g(27, "jpg")["kind"] == "grid-hdr16384"
        assert g(27, "jpg")["off"] == 138655616 and g(27, "hmm")["size"] == 65540
        # Only Level 07 lacks a 65540 slot in-line (the loader-pln size); all others have one.
        lacks = [lv for lv in range(28) if (lv, "hmm") in found and found[(lv, "hmm")]["size"] != 65540
                 and (lv, "pln") in found and found[(lv, "pln")]["size"] != 65540]
        assert lacks == [7], lacks
        # Level 07.pln tail record ends 24 bytes after the Level 27.jpg tail record.
        assert g(7, "pln")["off"] - (g(27, "jpg")["off"] + 21512) == 24
        print("selfcheck ok: levels 07, 08, 27 match the notes/P2.4g numbers")
    return 0


if __name__ == "__main__":
    sys.exit(main())
