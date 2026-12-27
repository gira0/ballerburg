"""P9.16 vectors: made-up inputs for the L2 check (tools_src/decomp_check.py). Random bytes, no game data.
Only functions that call no other module are checked here (the others stay at L1 until their callees run).
Scratch memory for the vectors is at 0x02400000 and up (the original's data is not read there by these
functions). The module's ranges are in tracker/decomp/P9.16.json."""
import random
import struct

STUBS = {}
SCRATCH = 0x02400000
DST = 0x02410000
REC = 0x02420000   # list record, its item table and the bar item used by FUN_00492400


def _rb(r, n, lo=1, hi=255):
    return bytes(r.randint(lo, hi) for _ in range(n))


def cases(m):
    yield from _cases_fixed()


def _cases_fixed():
    for seed in range(16):                       # divisor globals of the menu marks (no zero: the original would trap)
        r = random.Random(1600 + seed)
        for name in ("f488150", "f488200", "f4882b0"):
            setup = [(0x0052BBEC, struct.pack("<i", r.randint(1, 40)))]
            yield {"name": name, "args": [], "ecx": None, "ret": "u32", "setup": setup}
    for seed in range(32):                       # byte-indexed tables, index 0..255
        r = random.Random(1700 + seed)
        idx = r.randint(0, 255)
        table = _rb(r, 0x100, 0, 255)
        base = [(0x022196F3, bytes([idx])), (0x022196EC, table), (0x022196EE, table),
                (0x0052BBD0, _rb(r, 0x100, 0, 255)), (0x0052BBD2, _rb(r, 0x100, 0, 255))]
        for name in ("f48b340", "f48b380", "f48b4a0", "f48b4e0"):
            yield {"name": name, "args": [], "ecx": None, "ret": "u32", "setup": list(base)}
    for seed in range(4):
        for name in ("f48eb00", "f48eb10", "f48eb20", "f48eb30"):
            yield {"name": name, "args": [], "ecx": None, "ret": "u32", "setup": []}
    for seed in range(16):                       # byte copy
        r = random.Random(1800 + seed)
        yield {"name": "f490cb0", "args": [SCRATCH, SCRATCH + 0x100], "ecx": None, "ret": "void",
               "setup": [(SCRATCH + 0x100, _rb(r, 1, 0, 255))]}
    for seed in range(32):                       # strlen: a zero byte at a random place
        r = random.Random(1900 + seed)
        n = r.randint(0, 60)
        s = _rb(r, n) + b"\x00" + _rb(r, 0x40 - n - 1)
        yield {"name": "f490cc0", "args": [SCRATCH], "ecx": None, "ret": "i32", "setup": [(SCRATCH, s)]}
    for seed in range(32):                       # memcpy of 0..40 bytes, returns the destination
        r = random.Random(2000 + seed)
        n = r.randint(0, 40)
        yield {"name": "f490ce0", "args": [DST, SCRATCH, n], "ecx": None, "ret": "u32",
               "setup": [(SCRATCH, _rb(r, 0x40, 0, 255)), (DST, _rb(r, 0x40, 0, 255))]}
    for seed in range(16):                       # FUN_00492400: count down the bar of one list item
        r = random.Random(2100 + seed)
        a = r.randint(1, 30)
        b = a + r.choice([-5, -1, 1, 3, 9])
        rec, item, iv, bar = REC, REC + 0x100, REC + 0x200, REC + 0x300
        setup = [
            (0x02219728, struct.pack("<I", item)),
            (rec, _rb(r, 0x40, 0, 255)),              # the random record first: the index field is set after it
            (item + 0x24, struct.pack("<I", iv)),
            (iv + 0x14, struct.pack("<i", r.randint(0, 6))),
            (iv + 0x18, struct.pack("<i", r.randint(1, 50))),
            (iv + 0x10, struct.pack("<i", a)),
            (iv + 0x1C, struct.pack("<i", b)),
            (iv + 0x30, struct.pack("<i", r.randint(-20, 20))),
            (iv + 0x20, struct.pack("<I", bar)),
            (bar + 0x14, struct.pack("<i", 0)),
            (rec + 0x2C, struct.pack("<I", 0)),
        ]
        yield {"name": "f492400", "args": [rec], "ecx": None, "ret": "u32", "setup": setup}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        counts = {}
        for c in _cases_fixed():
            counts[c["name"]] = counts.get(c["name"], 0) + 1
        assert counts == {"f488150": 16, "f488200": 16, "f4882b0": 16, "f48b340": 32, "f48b380": 32,
                          "f48b4a0": 32, "f48b4e0": 32, "f48eb00": 4, "f48eb10": 4, "f48eb20": 4,
                          "f48eb30": 4, "f490cb0": 16, "f490cc0": 32, "f490ce0": 32, "f492400": 16}, counts
        print("P9_16 vectors selfcheck OK:", sum(counts.values()), "vectors,", len(counts), "functions")
