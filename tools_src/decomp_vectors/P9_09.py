"""L2 vectors of module P9.09 (0x44d3a0-0x45f760): made-up inputs, seeded; no game bytes are stored.

Only functions that call nothing outside the module are run here (the runner skips the others).
f44d3a0 returns a float that the x87 leaves in ST0, which the runner does not compare: its vectors check
the record memory only (ret "void"). Memory the vectors touch is in tracker/decomp/P9.09.json "ranges".
"""
import random
import struct

STUBS = {}
COUNT, RECORDS = 0x21D6118, 0x2192120


def _f(v):
    return struct.pack("<f", v)


def cases(m):
    rnd = random.Random(0x909)
    # 0x44e300: per-channel add with clamp (alpha kept)
    for _ in range(200):
        color = rnd.getrandbits(32)
        add = rnd.randrange(-300, 300)
        yield {"name": "f44e300", "args": [color, add & 0xFFFFFFFF], "ret": "u32",
               "label": "add %d" % add}
    # 0x45a330: empty procedure
    for _ in range(4):
        yield {"name": "f45a330", "args": [], "ret": "void"}
    # 0x44d3a0: culling loop over up to 16 records of 0x44 bytes (x, y, count at +16)
    for _ in range(120):
        n = rnd.randrange(0, 17)
        p1 = rnd.randrange(-20000, 20000)
        p2 = rnd.randrange(-20000, 20000)
        p3 = rnd.randrange(0, 400)
        p4 = rnd.randrange(0, 8)
        recs = bytearray()
        for i in range(16):
            x = rnd.uniform(p1 - 600, p1 + 600) * 0.01953125
            y = rnd.uniform(p2 - 600, p2 + 600) * 0.01953125
            c = rnd.randrange(-5, 30)
            rec = bytearray(0x44)
            rec[8:12] = _f(x)           # pf - 8 .. pf - 4 is x
            rec[0:4] = _f(y)            # pf .. pf + 4 is y
            rec[16:20] = struct.pack("<f", float(c))
            recs += rec
        yield {"name": "f44d3a0", "args": [p1 & 0xFFFFFFFF, p2 & 0xFFFFFFFF, p3, p4], "ret": "void",
               "setup": [(COUNT, struct.pack("<I", n)), (RECORDS, bytes(recs))],
               "label": "culling n=%d" % n}


def _selfcheck():
    """Counts the vectors of each function (the numbers the PR reports) and checks the setup sizes."""
    vs = list(cases(None))
    by = {}
    for v in vs:
        by[v["name"]] = by.get(v["name"], 0) + 1
    assert by == {"f44e300": 200, "f45a330": 4, "f44d3a0": 120}, by
    for v in vs:
        for addr, data in v.get("setup", []):
            assert 0 <= addr < 0x2700000 and len(data) > 0
    print("P9_09 selfcheck OK:", by, "vectors", len(vs))


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        _selfcheck()
