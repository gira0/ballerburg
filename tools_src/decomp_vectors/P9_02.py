"""L2 vectors of module P9.02 (0x4071e8-0x411860): made-up inputs, the original runs in the emulator.

Synthetic event-queue states only (no game bytes): a random sorted list of 40-byte-style records of
0x40 bytes in a 1024-record pool, a free chain, and small random values for the flags, kinds and players.
"""
import random
import struct

POOL = 0x23A4300
POOL_SIZE = 0x10000
QHEAD, QFREE = 0x51849C, 0x51849E
TICK, SEQ = 0x2378C54, 0x2378C68
BUSY, BUSY2 = 0x2378C7C, 0x2378CA0


def pool_setup(recs, head, free, tick=0, seq=0, busy=0, busy2=0):
    buf = bytearray(POOL_SIZE)
    for i, r in recs.items():
        b = 0x40 * i
        struct.pack_into("<i", buf, b + 0x00, r.get("key", 0))
        struct.pack_into("<i", buf, b + 0x04, r.get("key2", r.get("key", 0)))
        struct.pack_into("<i", buf, b + 0x08, r.get("seq", 0))
        buf[b + 0x0C] = r.get("kind", 0) & 0xFF
        buf[b + 0x0E] = r.get("flags", 0) & 0xFF
        buf[b + 0x0F] = r.get("arg", 0) & 0xFF
        struct.pack_into("<h", buf, b + 0x10, r["prev"])
        struct.pack_into("<h", buf, b + 0x12, r["next"])
        struct.pack_into("<h", buf, b + 0x14, r.get("val", 0))
        buf[b + 0x15] = r.get("player", 0) & 0xFF
        struct.pack_into("<h", buf, b + 0x1C, r.get("player", 0))
    return [
        (POOL, bytes(buf)),
        (QHEAD, struct.pack("<h", head)),
        (QFREE, struct.pack("<h", free)),
        (TICK, struct.pack("<i", tick)),
        (SEQ, struct.pack("<i", seq)),
        (BUSY, bytes([busy & 0xFF])),
        (BUSY2, bytes([busy2 & 0xFF])),
    ]


def make_state(rng, n_list, n_free):
    idx = rng.sample(range(1024), n_list + n_free)
    lst, fre = idx[:n_list], idx[n_list:]
    lst.sort(key=lambda i: rng.randrange(0, 200))
    recs = {}
    keys = sorted(rng.randrange(0, 200) for _ in lst)
    for pos, i in enumerate(lst):
        recs[i] = {
            "key": keys[pos], "key2": rng.randrange(0, 300), "seq": pos,
            "kind": rng.randrange(0, 13), "flags": rng.randrange(0, 0x80),
            "arg": rng.randrange(0, 256), "val": rng.randrange(0, 40), "player": rng.randrange(0, 4),
            "prev": lst[pos - 1] if pos > 0 else -1,
            "next": lst[pos + 1] if pos + 1 < len(lst) else -1,
        }
    for pos, i in enumerate(fre):
        recs[i] = {
            "key": rng.randrange(0, 200), "kind": 0, "flags": 0, "arg": 0,
            "prev": fre[pos + 1] if pos + 1 < len(fre) else -1, "next": -1,
        }
    head = lst[0] if lst else -1
    free = fre[0] if fre else -1
    return recs, head, free, lst, fre


def cases(m):
    rng = random.Random(902)
    # 0x407620: builds the pool
    yield {"name": "f407620", "args": [], "ret": "void", "setup": []}
    # 0x407660: pops the first free record
    for k in range(20):
        recs, head, free, lst, fre = make_state(rng, rng.randrange(0, 12), rng.randrange(1, 30))
        yield {"name": "f407660", "args": [], "ret": "void", "setup": pool_setup(recs, head, free)}
    # 0x407680: inserts a free record (the caller has set its key) into the sorted list
    for k in range(60):
        recs, head, free, lst, fre = make_state(rng, rng.randrange(0, 12), rng.randrange(1, 30))
        n = fre[rng.randrange(len(fre))]
        yield {"name": "f407680", "args": [n], "ret": "void", "setup": pool_setup(recs, head, free)}
    # 0x407750: unlinks a record of the list and pushes it on the free list
    for k in range(60):
        recs, head, free, lst, fre = make_state(rng, rng.randrange(1, 12), rng.randrange(0, 20))
        n = lst[rng.randrange(len(lst))]
        yield {"name": "f407750", "args": [n], "ret": "void", "setup": pool_setup(recs, head, free)}
    # 0x407900 / 0x407950: first record with the given flags and kind / arg (list not empty)
    for k in range(60):
        recs, head, free, lst, fre = make_state(rng, rng.randrange(1, 14), rng.randrange(0, 10))
        p1 = rng.randrange(0, 8)
        p2 = rng.randrange(-1, 13)
        yield {"name": "f407900", "args": [p1, p2], "ret": "i32", "setup": pool_setup(recs, head, free)}
        yield {"name": "f407950", "args": [p1, rng.randrange(-1, 256)], "ret": "i32",
               "setup": pool_setup(recs, head, free)}
    # 0x40cb10: empty
    yield {"name": "f40cb10", "args": [], "ret": "void", "setup": []}
    # 0x40cb30: toggles bits along a line in the grid at 0x23a3b00 (points inside 0..127)
    for k in range(60):
        args = [rng.randrange(0, 128) for _ in range(4)]
        yield {"name": "f40cb30", "args": args, "ret": "void", "setup": []}
    # 0x40cba0: clips a line to 0..127 and calls 0x40cb30 for the visible part
    for k in range(80):
        args = [rng.randrange(-20, 150) for _ in range(4)]
        yield {"name": "f40cba0", "args": args, "ret": "void", "setup": []}


def selfcheck():
    """Counts and shapes only (no game bytes): 402 vectors over 9 functions, pool setups of the right size."""
    vs = list(cases(None))
    assert len(vs) == 402, len(vs)
    names = sorted({v["name"] for v in vs})
    assert len(names) == 9, names
    for v in vs:
        for addr, data in v["setup"]:
            assert isinstance(data, (bytes, bytearray)) and len(data) > 0, addr
    pool = [d for a, d in pool_setup({}, -1, -1) if a == POOL][0]
    assert len(pool) == POOL_SIZE
    print("decomp_vectors P9_02 selfcheck OK:", len(vs), "vectors,", len(names), "functions")


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        selfcheck()
