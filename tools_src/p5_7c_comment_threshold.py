#!/usr/bin/env python3
"""Decode the comment threshold table at VA 0x536a58 used by the gate at 0x42c0d0 (P5.7c).

The reader 0x42c0d0 tests `table[id] <= setting` (setting = byte 0x2399e07, capped at 4 in Action)
before it calls 0x465930. This tool reads the table from the local EXE, takes the valid length from
the caller-side bound (ids 0..503; the bytes after index 503 are not table values: they hold
values such as 140, 109, 83, 201), and prints a histogram per level. It also reads the 631-entry
record table at VA 0x51a9d0 (8-byte records: word0 = number, word1 = sub id, word2 = variant flag).
No game bytes are written; the output is counts only.

Usage:
  python3 -I tools_src/p5_7c_comment_threshold.py extracted/exe/Ballerburg.exe
  python3 -I tools_src/p5_7c_comment_threshold.py --selfcheck extracted/exe/Ballerburg.exe
"""
import struct
import sys
from collections import Counter

TABLE_VA = 0x536A58
TABLE_LEN = 504  # ids 0..503 are valid (0x1f8); index 504 onward is not table data
RECORD_VA = 0x51A9D0
RECORD_COUNT = 0x277  # 631, the bound checked at 0x465930 (cmp esi, 0x277)
RECORD_SIZE = 8

# expected values, from a read of the disassembly and this script's first run
EXPECT_LEVEL_COUNTS = {0: 121, 1: 15, 2: 67, 3: 146, 4: 69, 5: 86}
EXPECT_RECORD_FLAGS = {0: 82, 1: 549}


def file_offset(data, va):
    pe = struct.unpack_from("<I", data, 0x3C)[0]
    nsec = struct.unpack_from("<H", data, pe + 6)[0]
    optsz = struct.unpack_from("<H", data, pe + 20)[0]
    sec = pe + 24 + optsz
    for i in range(nsec):
        o = sec + i * 40
        vsz, sva, rsz, rp = struct.unpack_from("<IIII", data, o + 8)
        rva = va - 0x400000
        if sva <= rva < sva + max(vsz, rsz):
            return rva - sva + rp
    raise KeyError(hex(va))


def analyse(path):
    with open(path, "rb") as f:
        data = f.read()
    t = file_offset(data, TABLE_VA)
    table = list(data[t:t + TABLE_LEN])
    hist = Counter(table)
    r = file_offset(data, RECORD_VA)
    recs = [struct.unpack_from("<hhh", data, r + RECORD_SIZE * i) for i in range(RECORD_COUNT)]
    flags = Counter(x[2] for x in recs)
    return table, hist, recs, flags


def main(argv):
    selfcheck = "--selfcheck" in argv
    args = [a for a in argv if a != "--selfcheck"]
    path = args[0] if args else "extracted/exe/Ballerburg.exe"
    table, hist, recs, flags = analyse(path)
    print("table VA 0x%x, length %d" % (TABLE_VA, TABLE_LEN))
    print("levels 0..5 counts:", {k: hist.get(k, 0) for k in range(6)})
    print("max value in table:", max(table))
    print("level 5 ids (first 5):", [i for i, v in enumerate(table) if v == 5][:5])
    print("records VA 0x%x, count %d, word2 flags %s" % (RECORD_VA, len(recs), dict(sorted(flags.items()))))
    if selfcheck:
        assert len(table) == TABLE_LEN
        assert max(table) <= 5, "table value above 5"
        assert {k: hist.get(k, 0) for k in range(6)} == EXPECT_LEVEL_COUNTS, "level counts changed"
        assert sum(hist.values()) == TABLE_LEN
        assert len(recs) == RECORD_COUNT
        assert dict(sorted(flags.items())) == EXPECT_RECORD_FLAGS, "record flags changed"
        print("selfcheck OK")


if __name__ == "__main__":
    main(sys.argv[1:])
