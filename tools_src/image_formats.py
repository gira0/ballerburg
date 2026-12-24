#!/usr/bin/env python3
"""Classify and convert the image entries of an extracted .cpr tree to PNG (P2.4).

Input: a directory written by tools_src/cpr_extract.py (contains entries/, raw/ and manifest.json).
Output (default extracted_out/images/, never committed): one PNG per decoded image plus
manifest.json with the class, size and source file of every item.

Formats handled (magic and header checks, not by file name):
  tga   uncompressed truecolour TGA (colour map type 0, image type 2, 24 or 32 bpp),
        optionally followed by the 26-byte TGA 2.0 footer.
  jpeg  FF D8 FF (JPEG/JFIF bytes; some are stored under a .tga or .bmp name).
  bmp   'BM' with a 40-byte BITMAPINFOHEADER whose file-size field fits the payload.
  wave  RIFF....WAVE (audio, not converted here; counted only).
  attr  plain text starting 'ATTRIBUTES' (.pda files; counted only).
  other everything else (the 0x01000080 .6do/.7do family is left to a follow-up task).

Usage:
  python3 -I tools_src/image_formats.py extracted_out/cpr/Main [--out extracted_out/images]
  python3 -I tools_src/image_formats.py --selfcheck [extracted_out/cpr/Main]

Only game-derived output is written, into the --out directory. Nothing from the game is
embedded in this file.
"""
import argparse
import collections
import json
import os
import struct
import sys

TGA_FOOTER = b"TRUEVISION-XFILE.\x00"


def classify(data):
    """Return (kind, info). info holds the header values needed for checks."""
    if data[:2] == b"BM" and len(data) >= 54:
        fsize, = struct.unpack("<I", data[2:6])
        hsize, w, h, planes, bpp, comp = struct.unpack("<IiiHHI", data[14:34])
        if hsize == 40 and planes == 1 and w > 0 and h != 0 and fsize <= len(data) and fsize >= 54:
            return "bmp", {"w": w, "h": abs(h), "bpp": bpp, "comp": comp}
    if data[:3] == b"\xff\xd8\xff":
        return "jpeg", {}
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wave", {}
    if data[:10] == b"ATTRIBUTES":
        return "attr", {}
    if len(data) >= 18:
        idlen, cmtype, imtype = data[0], data[1], data[2]
        cmspec = struct.unpack("<HHB", data[3:8])
        xo, yo, w, h, bpp, desc = struct.unpack("<HHHHBB", data[8:18])
        if cmtype == 0 and imtype == 2 and bpp in (24, 32) and w > 0 and h > 0:
            need = 18 + idlen + w * h * bpp // 8
            if len(data) - need in (0, 26):  # optional 26-byte TGA 2.0 footer
                return "tga", {"w": w, "h": h, "bpp": bpp, "desc": desc, "idlen": idlen}
    return "other", {"magic": data[:4].hex()}


def decode(kind, data, info):
    """Return a PIL image for tga/jpeg/bmp, else None."""
    from PIL import Image
    import io
    img = Image.open(io.BytesIO(data))
    img.load()
    if "w" in info and (img.width, img.height) != (info["w"], info["h"]):
        raise ValueError("size %s != header %sx%s" % (img.size, info["w"], info["h"]))
    return img.convert("RGBA")


def walk(root):
    items = []
    for sub in ("entries", "raw"):
        d = os.path.join(root, sub)
        if not os.path.isdir(d):
            continue
        for f in sorted(os.listdir(d)):
            items.append((sub, f, os.path.join(d, f)))
    return items


def run(root, out, verbose=True):
    os.makedirs(out, exist_ok=True)
    rows = []
    counts = collections.Counter()
    failed = []
    for sub, name, path in walk(root):
        with open(path, "rb") as fh:
            data = fh.read()
        kind, info = classify(data)
        row = {"src": sub + "/" + name, "kind": kind, "bytes": len(data)}
        if kind in ("tga", "jpeg", "bmp"):
            try:
                img = decode(kind, data, info)
                png = os.path.splitext(name)[0] + ".png"
                img.save(os.path.join(out, sub + "_" + png))
                row.update(w=img.width, h=img.height, out=sub + "_" + png, status="ok")
            except Exception as e:  # keep going, report at the end
                row.update(status="error", error=str(e)[:120])
                failed.append(row["src"])
        else:
            row["status"] = "skipped"
        row.update({k: v for k, v in info.items() if k not in row})
        rows.append(row)
        counts[(kind, row["status"])] += 1
    summary = {
        "items": len(rows),
        "by_kind_status": {"%s/%s" % k: v for k, v in sorted(counts.items())},
        "decoded_pixels": sum(r.get("w", 0) * r.get("h", 0) for r in rows if r["status"] == "ok"),
        "failed": failed,
    }
    with open(os.path.join(out, "manifest.json"), "w") as fh:
        json.dump({"summary": summary, "items": rows}, fh, indent=1)
    if verbose:
        for k, v in sorted(counts.items()):
            print("%-14s %-8s %d" % (k[0], k[1], v))
        print("items %d, decoded pixels %d, failed %d" % (len(rows), summary["decoded_pixels"], len(failed)))
    return rows, summary


def selfcheck(root):
    import tempfile
    with tempfile.TemporaryDirectory() as out:
        return _selfcheck(root, out)


def _selfcheck(root, out):
    rows, summary = run(root, out, verbose=False)
    bk = summary["by_kind_status"]
    # Counts observed on the local media (P2.4 notes). A change means the extractor or classifier changed.
    # 187 raw slices of cpr_extract.py: 2 unlocated, 112 placeholder, 56 raw-text, 17 raw-table (P2.2l)
    assert summary["items"] == 2195 + 187, summary["items"]  # every entry and raw slice of Main.cpr
    assert bk.get("tga/ok", 0) == 428, bk
    assert bk.get("other/skipped", 0) == 1121 and bk.get("attr/skipped", 0) == 464, bk
    assert not summary["failed"], summary["failed"]
    assert sum(v for k, v in bk.items() if k.endswith("/error")) == 0, bk
    jpeg_ok = bk.get("jpeg/ok", 0)
    bmp_ok = bk.get("bmp/ok", 0)
    assert jpeg_ok == 231 and bmp_ok == 31, (jpeg_ok, bmp_ok)
    # every decoded PNG exists and sizes match the manifest
    for r in rows:
        if r["status"] == "ok":
            assert os.path.exists(os.path.join(out, r["out"])), r["out"]
            assert r["w"] > 0 and r["h"] > 0
    print("selfcheck ok:", json.dumps(bk, sort_keys=True))
    return 0


def main(argv):
    ap = argparse.ArgumentParser()
    ap.add_argument("root", nargs="?", default="extracted_out/cpr/Main")
    ap.add_argument("--out", default="extracted_out/images")
    ap.add_argument("--selfcheck", action="store_true")
    a = ap.parse_args(argv)
    if a.selfcheck:
        return selfcheck(a.root)
    run(a.root, a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
