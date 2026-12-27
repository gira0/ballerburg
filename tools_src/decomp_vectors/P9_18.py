"""Vectors of P9.18 (0x499280-0x49b600): made-up inputs for the procedures that touch memory only.

Read by tools_src/decomp_check.py P9.18. Memory the vectors touch is in tracker/decomp/P9.18.json "ranges".
Records and objects used as inputs are inside those ranges (window 0x2219bf0..0x2219ef0 for objects).
Only the leaf procedures without calls to library, import or other-module code have vectors (L2 possible).
The rest are L1: their callees are library code, imports or indirect calls (bridge_*).
"""
import random
import struct

STUBS = {}


def _u32(v):
    return struct.pack("<I", v & 0xFFFFFFFF)


def _blob(rnd, n):
    return bytes(rnd.getrandbits(8) for _ in range(n))


def cases(m):
    rnd = random.Random(20261227)
    # 0x499280 / 0x499450 / 0x499620 / 0x4997e0: the option block and its two backups, random contents
    areas = [(0x22198E8, 0x190), (0x2219738, 0x50), (0x2219810, 0x50)]
    for name in ("f499280", "f499450", "f499620", "f4997e0"):
        for k in range(3):
            setup = [(a, _blob(rnd, n)) for a, n in areas]
            yield {"name": name, "args": [], "ret": "void", "setup": setup, "label": "random block %d" % k}
    # 0x499a40 static string member init of 0x22198e8 (through 0x499ac0)
    for k in range(2):
        yield {"name": "f499a40", "args": [], "ret": "void", "setup": [(0x22198E8 + 0xD8, _blob(rnd, 0x10))],
               "label": "static init %d" % k}
    # 0x499ac0 string member init (thiscall, self in ECX): the byte at +0xd8 is the top byte of self
    for self_ in (0x2219C58, 0x2219D10, 0x2219E00, 0x22198E8):
        yield {"name": "f499ac0", "args": [self_], "ecx": self_, "ret": "void",
               "setup": [(self_, _blob(rnd, 0x100))], "label": "init self %x" % self_}
    # 0x499b40 control push: the record gets next = old head and prev = 0; the head is the record
    for k in range(3):
        rec = 0x2219BF0 + 0x80 * k
        setup = [(0x2219B2C, _u32(rnd.getrandbits(32) & 0xFFFFFFF0)), (rec, _blob(rnd, 0x4C))]
        yield {"name": "f499b40", "args": [rec], "ret": "void", "setup": setup, "label": "push %d" % k}
    # 0x49ac70 player record reset, players 0..3
    for p in range(4):
        yield {"name": "f49ac70", "args": [p], "ret": "void",
               "setup": [(0x2219B58 + 0x48 * p, _blob(rnd, 0x48))], "label": "player %d" % p}


def _selfcheck():
    """Counts the vectors per function (the numbers the notes report); no game bytes are read or printed."""
    counts = {}
    for c in cases(None):
        counts[c["name"]] = counts.get(c["name"], 0) + 1
    expect = {"f499280": 3, "f499450": 3, "f499620": 3, "f4997e0": 3, "f499a40": 2, "f499ac0": 4,
              "f499b40": 3, "f49ac70": 4}
    assert counts == expect, counts
    assert sum(counts.values()) == 25, sum(counts.values())
    print("P9_18 vectors selfcheck OK: %d functions, %d vectors" % (len(counts), sum(counts.values())))


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        _selfcheck()
    else:
        print(__doc__.strip().split("\n")[0])
