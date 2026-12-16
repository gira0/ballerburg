# P4.2b reimplementation of the terrain height lookup FUN_00401540 (Ballerburg.exe), the read side of
# the 2d.pln height table. Everything here is derived from the Ghidra pseudocode of FUN_00401540 and of
# the level loader FUN_00436330 (see notes/P4.2b-terrain-height-lookup.md). It embeds no game bytes.
# --selfcheck needs no media at all. The optional file argument is a level .pln file the user extracted.
#
# Usage (run with -I):
#   python3 -I tools_src/terrain_height.py --selfcheck
#   python3 -I tools_src/terrain_height.py <Level.2d.pln file> [--header 4] [--sample X Y ...]
#
# FUN_00401540(x, y, table) as decompiled (uint x, y; short *table):
#   fx = x & 0x3ff;  fy = y & 0x3ff
#   idx = ((((y + 0x8000) & 0xfffffc07) | ((x + 0x8000) >> 7)) >> 3) + 0x1020
#   a = T[idx];  b = T[idx+1];  c = T[idx+128];  d = T[idx+129]      (table is 128 shorts per row)
#   if fx <= fy:  h = ((d - c) * fx + (c - a) * fy) >> 10 + a          (upper-left triangle a, c, d)
#   else:         h = ((d - b) * fy + (b - a) * fx) >> 10 + a          (lower-right triangle a, b, d)
# The index works out to row = floor(y/1024) + 64, column = floor(x/1024) + 64 of a 128 x 128 grid
# (0x1020 = 32*128 + 32 is the start of that grid; 0x4000 shorts = 0x8000 bytes). The bit trick is exact
# only for x, y in [-32768, 65536): outside that the original's arithmetic differs and is not reproduced here.
# The loader (FUN_00436330) reads 4 bytes (unused header), then 0x8000 bytes into the table, then
# negates every short of it (loop over offsets 0..0x7ffe). The table is therefore stored negated.
import struct
import sys

MASK32 = 0xFFFFFFFF
ROW = 128             # shorts per table row
TABLE_LEN = 0x4000    # shorts (0x8000 bytes)
BASE = 0x1020         # index offset added in FUN_00401540


def s32(v):
    v &= MASK32
    return v - (1 << 32) if v & 0x80000000 else v


def index_of(x, y):
    """The index arithmetic of FUN_00401540, literally (before the table access)."""
    left = (y + 0x8000) & 0xFFFFFC07
    right = s32(x + 0x8000) >> 7
    return s32(left | right) >> 3


def lookup(x, y, table):
    """FUN_00401540. x, y: signed world units (1024 units per cell). table: sequence of 0x4000 ints,
    already negated as the loader leaves it. Reads outside the table raise IndexError (the original
    would read memory outside the table there; not reproduced)."""
    fx = x & 0x3FF
    fy = y & 0x3FF
    idx = index_of(x, y) + BASE
    if idx < 0 or idx + ROW + 1 >= TABLE_LEN:
        raise IndexError(f"lookup({x}, {y}) reads table index {idx}, outside 0..{TABLE_LEN - 1}")
    a = table[idx]
    if fx <= fy:
        c = table[idx + ROW]
        d = table[idx + ROW + 1]
        return (((d - c) * fx + (c - a) * fy) >> 10) + a
    b = table[idx + 1]
    d = table[idx + ROW + 1]
    return (((d - b) * fy + (b - a) * fx) >> 10) + a


def load_table(data, header=4):
    """Loader model of FUN_00436330: skip `header` bytes, read 0x8000 bytes as 0x4000 int16 (LE),
    negate each short with 16-bit wrap (-(-32768) stays -32768, as a C short would)."""
    need = header + 2 * TABLE_LEN
    if len(data) < need:
        raise ValueError(f"file has {len(data)} bytes, need at least {need}")
    vals = struct.unpack_from("<%dh" % TABLE_LEN, data, header)
    out = []
    for v in vals:
        n = -v
        if n > 32767:
            n -= 65536
        out.append(n)
    return out


def _selfcheck():
    import random
    import math

    rng = random.Random(0x4D2)
    ok = []

    # 1. index arithmetic equals (valid for x, y in [-32768, 65536): the bit trick needs x+0x8000 >= 0 and no carry)
    #    equals (row, column) = (floor(y/1024)+64, floor(x/1024)+64), flat index row*128+col
    n = 0
    for _ in range(20000):
        x = rng.randrange(-32768, 64512)
        y = rng.randrange(-32768, 64512)
        got = index_of(x, y) + BASE
        row, col = divmod(got, ROW)
        assert row == y // 1024 + 64 and col == x // 1024 + 64, (x, y, row, col)
        n += 1
    ok.append(f"index: {n} random points in [-32768, 64512), row/col = floor(y/1024)+64, floor(x/1024)+64")

    # 2. corners are exact: lookup at a grid vertex returns that table entry
    table = [rng.randrange(-300, 300) for _ in range(TABLE_LEN)]
    n = 0
    for m in range(-32, 63):
        for k in range(-32, 63):
            x, y = m * 1024, k * 1024
            assert lookup(x, y, table) == table[(k + 64) * ROW + (m + 64)], (x, y)
            n += 1
    ok.append(f"corners: {n} grid vertices return their table entry exactly")

    # 3. a linear table is reproduced to within one unit (the >>10 floors), on both triangles
    lin = [0] * TABLE_LEN
    for r in range(ROW):
        for c in range(ROW):
            lin[r * ROW + c] = 100 + 3 * c - 2 * r
    worst = 0.0
    n = 0
    for _ in range(20000):
        x = rng.randrange(-32768, 64512)
        y = rng.randrange(-32768, 64512)
        m, k = x // 1024, y // 1024
        fx, fy = x & 0x3FF, y & 0x3FF
        # plane value at the cell corner a = (col m+64, row k+64), plus the exact fractional part
        exact = (100 + 3 * (m + 64) - 2 * (k + 64)) + (3 * fx - 2 * fy) / 1024.0
        got = lookup(x, y, lin)
        err = got - exact
        worst = max(worst, abs(err))
        assert abs(err) < 1.0, (x, y, got, exact)
        n += 1
    assert worst < 1.0
    ok.append(f"plane: {n} random points on a linear table, max error {worst:.3f} (< 1 unit, floor of >>10)")

    # 4. interpolated value lies within the four corners (+-1 for the floor)
    n = 0
    for _ in range(5000):
        x = rng.randrange(-32768, 64512)
        y = rng.randrange(-32768, 64512)
        idx = index_of(x, y) + BASE
        corners = [table[idx], table[idx + 1], table[idx + ROW], table[idx + ROW + 1]]
        h = lookup(x, y, table)
        assert min(corners) - 1 <= h <= max(corners) + 1, (x, y, h, corners)
        n += 1
    ok.append(f"bounds: {n} random points stay within their cell corners")

    # 5. the loader model: header skip, 0x4000 shorts, negation with 16-bit wrap
    raw = bytearray(b"\x01\x00\x00\x00")
    vals = [rng.randrange(-32768, 32768) for _ in range(TABLE_LEN)]
    vals[0] = -32768
    vals[1] = 32767
    vals[2] = 0
    raw += struct.pack("<%dh" % TABLE_LEN, *vals)
    raw += b"\xaa" * 0x8000  # second table, not used here
    t = load_table(bytes(raw), header=4)
    assert t[0] == -32768 and t[1] == -32767 and t[2] == 0
    assert all(t[i] == (-vals[i] if vals[i] != -32768 else -32768) for i in range(TABLE_LEN))
    assert len(t) == TABLE_LEN
    ok.append(f"loader: {TABLE_LEN} shorts read after a 4-byte header, all negated (-32768 stays -32768)")

    # 6. a short file is refused rather than read past its end
    try:
        load_table(b"\0" * 100)
        raise AssertionError("short file accepted")
    except ValueError:
        ok.append("loader: a short file raises ValueError")

    for line in ok:
        print("ok", line)
    print("selfcheck: passed")


def main(argv):
    if argv[1:2] == ["--selfcheck"]:
        _selfcheck()
        return 0
    if len(argv) < 2:
        print(__doc__)
        return 2
    path = argv[1]
    header = 4
    samples = []
    i = 2
    while i < len(argv):
        if argv[i] == "--header":
            header = int(argv[i + 1], 0)
            i += 2
        elif argv[i] == "--sample":
            samples.append((int(argv[i + 1], 0), int(argv[i + 2], 0)))
            i += 3
        else:
            raise SystemExit(f"unknown argument {argv[i]}")
    data = open(path, "rb").read()
    t = load_table(data, header)
    # manifest: every entry read, and the byte count the loader consumes
    print(f"manifest: file {len(data)} bytes, header {header}, shorts read {len(t)} of {TABLE_LEN}, "
          f"bytes consumed {header + 2 * TABLE_LEN}")
    assert len(t) == TABLE_LEN
    print(f"range: min {min(t)} max {max(t)}")
    for x, y in samples:
        print(f"height({x}, {y}) = {lookup(x, y, t)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
