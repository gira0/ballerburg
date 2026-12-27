"""Vectors of P9.07 (0x430330-0x4390c0): made-up inputs for the functions that run without bridges.

Read by tools_src/decomp_check.py P9.07. Memory the vectors touch is in tracker/decomp/P9.07.json "ranges":
the trail record pool (0x53c6b0, 1024 records of 0x90 bytes), the four list words (0x5606b0 tails,
0x5606b8 heads), the free head (0x21e71b0) and the tick (0x2378c54).

Covered here: 0x4305b0 (pool reset), 0x430600 (free), 0x4306b0 and 0x4306ee (alloc, steal),
0x430740 (append), 0x4307a0 (tick). Not covered: 0x430330..0x4303c0 (they call constructors and atexit),
0x430810 (calls renderer), 0x4319b0 and 0x431a60 (call renderer), 0x4390c0 (float arguments, the
integer-only argument path cannot pass them).
"""
import random
import struct

POOL, TAILS, HEADS, FREE, TICK = 0x53C6B0, 0x5606B0, 0x5606B8, 0x21E71B0, 0x2378C54
REC = 0x90
STUBS = {}


def _state(rnd):
    """A random valid trail state: lists 0..3 hold time-ordered chains, the rest is the free chain."""
    recs = list(range(1024))
    rnd.shuffle(recs)
    tick = rnd.randint(2000, 9000)
    buf = bytearray(rnd.getrandbits(8) for _ in range(REC * 1024))
    tails, heads = [0xFFFF] * 4, [0xFFFF] * 4
    used = 0
    chains = []
    for l in range(4):
        n = rnd.randint(0, 12)
        chain = recs[used:used + n]
        used += n
        chains.append(chain)
    free = recs[used:]
    # time-ordered chains: oldest first (the tick walk starts at the head)
    for l, chain in enumerate(chains):
        times = sorted((tick - rnd.randint(0, 1500) for _ in chain))
        for k, (r, t) in enumerate(zip(chain, times)):
            p = REC * r
            struct.pack_into("<i", buf, p, t)
            struct.pack_into("<hh", buf, p + 4, chain[k - 1] if k > 0 else -1,
                             chain[k + 1] if k + 1 < len(chain) else -1)
            struct.pack_into("<ii", buf, p + 8, 0xFF, rnd.randint(0, 1))
            struct.pack_into("<ii", buf, p + 0xC, rnd.randint(0, 1), rnd.randint(0, 1023))
        if chain:
            heads[l], tails[l] = chain[0], chain[-1]
    for k, r in enumerate(free):
        p = REC * r
        struct.pack_into("<hh", buf, p + 4, -1, free[k + 1] if k + 1 < len(free) else -1)
    head_free = free[0] if free else -1
    setup = [
        (POOL, bytes(buf)),
        (TAILS, struct.pack("<4h", *[t if t != 0xFFFF else -1 for t in tails]) +
         struct.pack("<4h", *[h if h != 0xFFFF else -1 for h in heads])),
        (FREE, struct.pack("<i", head_free)),
        (TICK, struct.pack("<i", tick)),
    ]
    return setup, chains, free, tick


def _cases_base(m):
    rnd = random.Random(20261227)
    for _ in range(3):
        setup, _c, _f, _t = _state(rnd)
        yield {"name": "f4305b0", "args": [], "ret": "void", "setup": setup, "label": "pool reset"}
    for _ in range(30):                                   # 0x430600 free: a record of a list
        setup, chains, free, tick = _state(rnd)
        nonempty = [l for l in range(4) if chains[l]]
        if not nonempty:
            continue
        l = rnd.choice(nonempty)
        r = rnd.choice(chains[l])
        yield {"name": "f430600", "args": [l, r], "ret": "void", "setup": setup, "label": "free %d/%d" % (l, r)}
    for _ in range(30):                                   # 0x4306b0 alloc (free head or steal)
        setup, chains, free, tick = _state(rnd)
        yield {"name": "f4306b0", "args": [], "ret": "i32", "setup": setup, "label": "alloc"}
    for _ in range(20):                                   # 0x4306ee steal: needs a used list
        setup, chains, free, tick = _state(rnd)
        if not any(chains):
            continue
        yield {"name": "f4306ee", "args": [], "ret": "i32", "setup": setup, "label": "steal"}
    for _ in range(30):                                   # 0x430740 append a free record to a list
        setup, chains, free, tick = _state(rnd)
        if not free:
            continue
        l = rnd.randint(0, 3)
        r = rnd.choice(free)
        yield {"name": "f430740", "args": [l, r], "ret": "void", "setup": setup, "label": "append %d/%d" % (l, r)}
    for _ in range(30):                                   # 0x4307a0 tick: ages and frees
        setup, chains, free, tick = _state(rnd)
        yield {"name": "f4307a0", "args": [], "ret": "void", "setup": setup, "label": "tick"}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        import json
        rows = list(_cases_base(None))
        names = {r["name"] for r in rows}
        assert names <= {"f4305b0", "f430600", "f4306b0", "f4306ee", "f430740", "f4307a0"}, names
        print("P9_07 vectors selfcheck OK: %d vectors for %d functions" % (len(rows), len(names)))


# ---- float-argument procedures (the runner passes a float parameter as a float since the cross-module pass) ----
# Inputs are made up: random floats in [-100, 100], small random integers. The kinds string gives one letter
# per C parameter after self: f float, i integer (0..63). self, when present, is the object at FLOAT_OBJ.
FLOAT_SPEC = [("f4390c0", False, "iiifff", "void")]


def _float_cases(m):
    rnd = random.Random(20261227 + 7)
    for name, self_obj, kinds, ret in FLOAT_SPEC:
        for i in range(24):
            args = []
            for k in kinds:
                if k == "f":
                    args.append(struct.unpack("<I", struct.pack("<f", rnd.uniform(-100, 100)))[0])
                else:
                    args.append(rnd.randrange(0, 64))
            case = {"name": name, "args": args, "ret": ret, "label": "%s %d" % (name, i)}
            if self_obj:
                case["ecx"] = FLOAT_OBJ
                case["setup"] = [(FLOAT_OBJ, bytes(rnd.randrange(256) for _ in range(0x80)))]
            yield case


def cases(m):
    yield from _cases_base(m)
    yield from _float_cases(m)
