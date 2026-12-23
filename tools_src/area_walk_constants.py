#!/usr/bin/env python3
"""Check the constants of the area-hit cell walk FUN_00405670 (P8.3la) against the local EXE.

Usage: python3 -I tools_src/area_walk_constants.py [--selfcheck] [EXE]

Reads the instruction bytes at each address the port relies on (file offset from the PE section table) and
asserts the immediates that port/src/areaWalk.ts uses. Prints one line per check. Embeds no game bytes: the
expected values are the constants themselves, and the bytes come from the user's own EXE.

Evidence (static, objdump of extracted/exe/Ballerburg.exe):
- 0x405685 sub eax,0x208 / 0x405699 add edx,0x208: the 520-unit window around the hit (player box test).
- 0x40582c add edx,0x8000 and 0x405832 sar eax,0xa: grid index (v + 0x8000) >> 10.
- 0x405883 cmp ebp,-1: empty grid entry. 0x4058a2 cmp ebx,0x22: type limit.
- 0x4058c9..0x4058d3 and 0x405907: hit-id class 0x100000 and squared radius 0x42040 (520^2).
- 0x405958 cmp [esp+0x4c],1: effect mode. 0x4059ce..0x4059d6 squared radius 0x33a90 (460^2) for damage.
"""
import os
import struct
import sys

BASE = 0x400000

# (address, expected instruction bytes, meaning)
CHECKS = [
    (0x405685, bytes.fromhex("2d08020000"), "sub eax,0x208 (window)"),
    (0x40582C, bytes.fromhex("81c200800000"), "add edx,0x8000 (grid rounding)"),
    (0x405832, bytes.fromhex("c1f80a"), "sar eax,0xa (grid cell 1024)"),
    (0x405883, bytes.fromhex("83fdff"), "cmp ebp,-1 (empty grid entry)"),
    (0x4058A2, bytes.fromhex("83fb22"), "cmp ebx,0x22 (type limit)"),
    (0x4058C9, bytes.fromhex("250000f000"), "and eax,0xf00000"),
    (0x4058CE, bytes.fromhex("3d00001000"), "cmp eax,0x100000 (cell class)"),
    (0x405907, bytes.fromhex("3d40200400"), "cmp eax,0x42040 (520^2 effect radius)"),
    (0x405958, bytes.fromhex("837c244c01"), "cmp [esp+0x4c],1 (effect mode)"),
    (0x4059CE, bytes.fromhex("817c242c903a0300"), "cmp [esp+0x2c],0x33a90 (460^2 damage radius)"),
]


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


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    if not args:
        args = [os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")]
    data = open(args[0], "rb").read()
    ok = True
    for va, want, what in CHECKS:
        off = va_to_off(data, va)
        got = data[off:off + len(want)]
        good = got == want
        ok = ok and good
        print("%#08x %-40s %s" % (va, what, "ok" if good else "MISMATCH got %s" % got.hex()))
    if selfcheck:
        assert ok, "instruction bytes differ from the port constants"
        print("selfcheck ok: %d checks" % len(CHECKS))
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
