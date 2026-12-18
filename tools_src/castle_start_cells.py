#!/usr/bin/env python3
"""Decode the per-level castle start cells and footprint centres (P4.1i).

Reads extracted/exe/Ballerburg.exe (local media, never committed). The start-cell
table at VA 0x5362c1 is a byte stream indexed by level * 12. FUN_00480a40 reads four
(col, row, type) triples from it: pcVar21 steps 3 bytes, col = byte[-1], row = byte[0],
type = byte[1], all signed chars. For each castle it writes a footprint rectangle
(x0, x1, y0, y1) in world units (0x400 per cell) into the player record at 0x237f478
(+4, +6, +8, +0xa; player stride 0x160c). The centre (x0+x1)>>1, (y0+y1)>>1 is what
FUN_00436330 passes to FUN_004a02d0 (angle) for the castle.

Usage:
  python3 -I tools_src/castle_start_cells.py [--level N] [exe]
  python3 -I tools_src/castle_start_cells.py --selfcheck
"""
import struct
import sys

VA_TABLE = 0x5362C1
CELL = 0x400
DEFAULT_EXE = "extracted/exe/Ballerburg.exe"
SHA256_EXPECTED = "66f6c1eee4e8494e67f064e02c005e7d39c62d5943078e04854b733f2405126b"
# Level 0 as read from the decompile and bytes (P4.1i notes): (col, row, type)
LEVEL0_EXPECTED = [(3, -18, 2), (29, 3, 2), (-27, 0, 0), (-4, 19, 0)]


def va_to_off(b, va):
    pe = struct.unpack_from("<I", b, 0x3C)[0]
    nsec = struct.unpack_from("<H", b, pe + 6)[0]
    optsz = struct.unpack_from("<H", b, pe + 20)[0]
    imgbase = struct.unpack_from("<I", b, pe + 24 + 28)[0]
    sec = pe + 24 + optsz
    for i in range(nsec):
        s = sec + i * 40
        vsz, va_, rsz, roff = struct.unpack_from("<IIII", b, s + 8)
        if va_ <= va - imgbase < va_ + max(vsz, rsz):
            return roff + (va - imgbase - va_)
    raise ValueError("VA not in any section")


def signed(x):
    return x - 256 if x >= 128 else x


def castle_triples(b, level):
    off = va_to_off(b, VA_TABLE) + level * 12
    # Four iterations read bytes [-1, 0, 1], then pointer += 3.
    out = []
    for k in range(4):
        p = off + k * 3
        col, row, typ = signed(b[p - 1]), signed(b[p]), b[p + 1]
        out.append((col, row, typ))
    return out


def footprint(col, row, typ):
    """Rectangle written by FUN_00480a40 switch on type (verified from decompile)."""
    y_base = -row * CELL
    if typ == 0:
        x0, x1 = col * CELL, (col + 8) * CELL
        y0, y1 = y_base - 0x1800, y_base - 1
    elif typ == 1:
        x0, x1 = (col - 6) * CELL, col * CELL - 1
        y0, y1 = y_base - 0x2000, y_base - 1
    elif typ == 2:
        x0, x1 = (col - 8) * CELL, col * CELL - 1
        y0, y1 = y_base, y_base + 0x17FF
    elif typ == 3:
        x0, x1 = col * CELL, col * CELL + 0x17FF
        y0, y1 = y_base, y_base + 0x1FFF
    else:
        return None
    return x0, x1, y0, y1


def centre(rect):
    x0, x1, y0, y1 = rect
    return (x0 + x1) >> 1, (y0 + y1) >> 1


def main(argv):
    if argv and argv[0] == "--selfcheck":
        import hashlib
        import os
        exe = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", DEFAULT_EXE)
        b = open(exe, "rb").read()
        assert hashlib.sha256(b).hexdigest() == SHA256_EXPECTED, "unexpected EXE"
        got = castle_triples(b, 0)
        assert got == LEVEL0_EXPECTED, got
        assert [t for t in (footprint(*g) for g in got)].count(None) == 0
        # Level 0, type 0 castle: centre x = (col + 4) * 0x400 exactly.
        assert centre(footprint(-27, 0, 0))[0] == (-27 + 4) * CELL
        # Footprint widths: type 0 is 8 cells wide, type 2 is 8 cells wide.
        x0, x1, _, _ = footprint(-27, 0, 0)
        assert x1 - x0 == 8 * CELL, "type 0 width"
        x0, x1, _, _ = footprint(3, -18, 2)
        assert x1 - x0 + 1 == 8 * CELL, "type 2 width"
        print("castle_start_cells selfcheck ok: 4 level-0 triples, 4 footprints")
        return 0

    level = 0
    exe = DEFAULT_EXE
    args = list(argv)
    if args[:1] == ["--level"]:
        level = int(args[1])
        args = args[2:]
    if args:
        exe = args[0]
    b = open(exe, "rb").read()
    for i, g in enumerate(castle_triples(b, level)):
        rect = footprint(*g)
        cx, cy = centre(rect)
        print(f"player {i}: col={g[0]} row={g[1]} type={g[2]} rect={rect} centre=({cx},{cy})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
