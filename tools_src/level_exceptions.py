#!/usr/bin/env python3
"""Show that the four level-slot exceptions of notes/P2.4g are gone (P2.4g, corrected in P2.2m).

They came from the extractor's old record order, which gave each name the data of the next
record. At a page end the next record is on another page, hence the odd slots.

Reads the CPR manifest and the decoded entry files written by tools_src/cpr_extract.py
for Levels 07, 08 and 27 and prints, per level, where each record sits, its decoded size,
its first bytes as a kind (JPEG / grid header / zero-filled / text), and whether the
loader's read size for the name matches.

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
            fit = "n/a" if s not in LOADER_SIZE else (
                "match" if e["size"] == LOADER_SIZE[s] else "no")
            rows.append((lv, s, e["status"], e["off"], e["size"], e["kind"], fit))
    return rows


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", default="extracted_out/cpr/Main/manifest.json")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args()
    found = load(a.manifest)
    rows = report(found)
    print("level suffix status      offset      size  kind          size-fit")
    for lv, s, st, off, size, kind, fit in rows:
        print(f"{lv:>5} {s:<6} {st:<11} {off!s:>11} {size:>7}  {kind:<13} {fit}")

    if a.selfcheck:
        g = lambda lv, s: found[(lv, s)]
        assert len(rows) == 18 and all(r[2] == "entry" for r in rows), rows
        assert all(r[6] == "match" for r in rows if r[1] in LOADER_SIZE), rows
        # The three slots that looked wrong: Level07.pln is a grid (stored at the 138 MB tail), Level08.him
        # has data, and Level27.jpg is a JPEG.
        assert g(7, "pln")["kind"] == "grid-hdr16384" and g(7, "pln")["off"] == 138655616
        assert g(8, "him")["size"] == 6144
        assert g(27, "jpg")["kind"] == "jpeg" and g(27, "jpg")["size"] == 2892327
        assert all(g(lv, "jpg")["kind"] == "jpeg" for lv in LEVELS)
        print("selfcheck ok: levels 07, 08 and 27 have six regular records each")
    return 0


if __name__ == "__main__":
    sys.exit(main())
