#!/usr/bin/env python3
"""Read the direct-hit damage table (P4.22a): byte [0x5356f7 + 10*t] per hit type t, from the local EXE.

Usage: python3 -I tools_src/hit_damage_table.py [--selfcheck] EXE
Prints t, cost id (0x22 + t, see notes/P4.22a-hit-types-caps.md) and the damage byte.
Embeds no game bytes: values are read from the file given on the command line.
"""
import struct
import sys

BASE = 0x400000
TABLE_VA = 0x5356F0      # 10-byte records, damage byte at +7
RECORD = 10
DAMAGE_OFF = 7
COUNT = 24               # t = 0..23

# Values read from extracted/exe/Ballerburg.exe (sha256 66f6c1ee...). Only used by --selfcheck.
EXPECT = [12, 8, 12, 12, 12, 0, 0, 0, 0, 4, 4, 24, 16, 16, 1, 40, 16, 1, 40, 0, 32, 12, 32, 40]


def va_to_off(data, va):
    e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, e_lfanew + 6)[0]
    opt = struct.unpack_from("<H", data, e_lfanew + 20)[0]
    sec = e_lfanew + 24 + opt
    rva = va - BASE
    for i in range(nsec):
        vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", data, sec + 40 * i + 8)
        size = max(vsize, rawsize)
        if vaddr <= rva < vaddr + size:
            return rawptr + (rva - vaddr)
    raise ValueError("VA not in any section: %#x" % va)


def read_table(data):
    off = va_to_off(data, TABLE_VA)
    out = []
    for t in range(COUNT):
        out.append(data[off + RECORD * t + DAMAGE_OFF])
    return out


def main(argv):
    import os
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    if not args and selfcheck:
        args = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")]
    if not args:
        print(__doc__)
        return 2
    data = open(args[0], "rb").read()
    vals = read_table(data)
    for t, v in enumerate(vals):
        print("t=%2d id=%#x damage=%d" % (t, 0x22 + t, v))
    if selfcheck:
        assert len(vals) == COUNT
        assert vals == EXPECT, (vals, EXPECT)
        assert sum(1 for v in vals if v == 0) == 5, "expected five zero entries"
        print("selfcheck ok: 24 entries, 5 zero")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
