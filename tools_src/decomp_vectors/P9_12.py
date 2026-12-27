"""Vectors of P9.12 (0x477f30-0x47ec10): made-up inputs for the functions that run without bridges.

Read by tools_src/decomp_check.py P9.12. Memory the vectors touch is in tracker/decomp/P9.12.json "ranges".
The CString of 0x47e4a0 lives in the scratch area SELF (its data is BUF); both are in the ranges.
"""
import random
import struct

SELF = 0x23f0800
BUF = 0x23f0900
STUBS = {}


def cases(m):
    rnd = random.Random(20261227)
    # 0x47ec10 table init (no arguments)
    yield {"name": "f47ec10", "args": [], "ret": "void", "label": "table init"}
    # 0x47e890 maximum length (returns 0xfffffffd)
    yield {"name": "f47e890", "ecx": SELF, "args": [], "ret": "u32", "label": "max length"}
    # 0x47e4a0 set length and terminator; the buffer is the scratch BUF
    for n in (0, 1, 5, 31, 200):
        buf = bytes(rnd.randrange(1, 256) for _ in range(256))
        obj = struct.pack("<IIII", 0, BUF, 7, 256)
        yield {"name": "f47e4a0", "ecx": SELF, "args": [n], "ret": "void",
               "setup": [(SELF, obj), (BUF, buf)], "label": "set length %d" % n}
    # 0x47e3f0 find: text and pattern over a two-letter alphabet, so that matches happen
    for k in range(60):
        n = rnd.randrange(0, 40)
        text = bytes(rnd.choice(b"ab") for _ in range(n)) + b"\x00"
        pn = rnd.randrange(0, 4)
        pat = bytes(rnd.choice(b"ab") for _ in range(pn)) + b"\x00"
        obj = struct.pack("<IIII", 0, BUF, n, 63)
        yield {"name": "f47e3f0", "ecx": SELF, "args": [BUF + 0x80, rnd.randrange(0, n + 3), pn], "ret": "u32",
               "setup": [(SELF, obj), (BUF, text), (BUF + 0x80, pat)], "label": "find %d" % k}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        rows = list(cases(None))
        assert len(rows) == 1 + 1 + 5 + 60, len(rows)
        print("P9_12 vectors selfcheck OK: %d vectors" % len(rows))
