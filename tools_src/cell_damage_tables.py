#!/usr/bin/env python3
"""Read the per-cell-type damage tables of the castle cells (P8.3i): area damage at 0x535190 and the
per-type full durability at 0x53516c, from the local EXE.

Usage: python3 -I tools_src/cell_damage_tables.py [--selfcheck] [EXE]
Prints type, area damage byte, full durability byte and the half-durability threshold (full >> 1).
Embeds no game bytes beyond the small expected values used by --selfcheck; the data is read from the file.

Evidence (static, objdump of extracted/exe/Ballerburg.exe, sha256 66f6c1ee...):
- area: 0x405933 `mov al,[ebx+0x535190]`; reduced by one when the owner flag 0x40 is set and the value is above 1
  (0x405939..0x40594c).
- full durability: 0x403be1, 0x403927, 0x403954 (divisor), 0x403c78 (`dl = [ecx+0x53516c] >> 1`, compared with the
  cell durability at 0x403c80), 0x405a04 (`al = [ebx+0x53516c] >> 1`, compared at 0x405a06).
- The area table is the same array as the full-durability table shifted by 36 bytes: area[t] == full[36 + t].
"""
import struct
import sys

BASE = 0x400000
AREA_VA = 0x535190
FULL_VA = 0x53516C
COUNT = 64  # cell type = word >> 10, six bits

# Expected values from the local EXE (sha256 66f6c1ee...), used by --selfcheck only.
EXPECT_AREA = [0] * 18 + [3, 3, 1, 3, 1, 2, 1, 2, 2, 0, 2, 0, 0, 3, 1, 0, 0, 0,
                          18, 24, 18, 24, 18, 14, 14, 14, 14, 15, 15, 18, 22, 22, 30, 22, 22, 30, 1, 1,
                          100, 100, 60, 90, 120, 150, 90, 60]
EXPECT_FULL = [40] * 6 + [60] * 6 + [72, 96, 128, 96, 8, 96, 12, 20, 24, 24, 24, 48, 48, 24, 32, 64, 24, 200,
                          12, 60, 96, 12] + [0] * 20 + [3, 3, 1, 3, 1, 2, 1, 2, 2, 0]


def va_to_off(data, va):
    e_lfanew = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, e_lfanew + 6)[0]
    opt = struct.unpack_from("<H", data, e_lfanew + 20)[0]
    sec = e_lfanew + 24 + opt
    rva = va - BASE
    for i in range(nsec):
        vsize, vaddr, rawsize, rawptr = struct.unpack_from("<IIII", data, sec + 40 * i + 8)
        if vaddr <= rva < vaddr + max(vsize, rawsize):
            return rawptr + (rva - vaddr)
    raise ValueError("VA not in any section: %#x" % va)


def read_bytes(data, va, n):
    off = va_to_off(data, va)
    return list(data[off:off + n])


def main(argv):
    import os
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    if not args:
        args = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")]
    data = open(args[0], "rb").read()
    area = read_bytes(data, AREA_VA, COUNT)
    full = read_bytes(data, FULL_VA, COUNT)
    for t in range(COUNT):
        print("type=%2d area=%3d full=%3d half=%3d" % (t, area[t], full[t], full[t] >> 1))
    if selfcheck:
        assert len(EXPECT_AREA) == COUNT and len(EXPECT_FULL) == COUNT
        assert area == EXPECT_AREA, (area, EXPECT_AREA)
        assert full == EXPECT_FULL, (full, EXPECT_FULL)
        # the two tables are one array, shifted by 36 bytes
        assert all(area[t] == full[36 + t] for t in range(COUNT - 36)), "shift by 36 does not hold"
        print("selfcheck ok: 64 area and 64 full-durability bytes, shift 36 holds")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
