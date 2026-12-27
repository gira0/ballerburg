"""Vectors of P9.19 (0x49b690-0x49d9a0): made-up inputs for the free and active lists of the event pool.

Read by tools_src/decomp_check.py P9.19. Memory the vectors touch is in tracker/decomp/P9.19.json "ranges".
Only five functions call nothing outside this module (0x49b710, 0x49b750, 0x49b790, 0x49b7e0, 0x49b880), so only
they have vectors and can reach L2. The other 35 call f49b580 (send), the library (lib_*) or other modules and stay L1.

The list has 0x40 entries of 12 bytes at 0x2219c80: prev int16 at +0, next int16 at +2, stamp int32 at +4, bytes at
+8..+11. Heads and tails are 16-bit words: 0x52f084 (head), 0x52f086 (tail), 0x221d398 (free head).
"""
import random
import struct

LIST, HEAD, TAIL, FREE, TICK = 0x2219C80, 0x52F084, 0x52F086, 0x221D398, 0x2378C54
STUBS = {0x49B880: None}   # the shared emulator stubs 0x49b880 as a bare ret; run the real code here


def _s16(v):
    return struct.pack("<h", v)


def _u16(v):
    return struct.pack("<H", v & 0xFFFF)


def _i32(v):
    return struct.pack("<i", v)


def _lists(rnd, n=16):
    """Random split of entries 0..n-1 into an active list and a free list, with the links set."""
    order = list(range(n))
    rnd.shuffle(order)
    k = rnd.randint(0, n)
    active, free = order[:k], order[k:]
    setup = []
    for chain, is_active in ((active, True), (free, False)):
        for pos, e in enumerate(chain):
            prev = chain[pos - 1] if pos > 0 else -1
            nxt = chain[pos + 1] if pos + 1 < len(chain) else -1
            base = LIST + 12 * e
            setup.append((base, _s16(prev) + _s16(nxt) + _i32(rnd.randint(-200, 0x7FFFFFFF)) + bytes(rnd.randrange(256) for _ in range(4))))
    head = active[0] if active else -1
    tail = active[-1] if active else -1
    setup.append((HEAD, _s16(head)))
    setup.append((TAIL, _s16(tail)))
    setup.append((FREE, _s16(free[0] if free else -1)))
    return setup


def cases(m):
    rnd = random.Random(20261227)
    # 0x49b710: rebuilds the free list and sets the heads to -1 (write only; the old state does not matter)
    for i in range(6):
        yield {"name": "f49b710", "args": [], "ret": "void", "setup": _lists(rnd),
               "label": "rebuild %d" % i}
    # 0x49b750: pops the free head; -1 when the list is empty
    for i in range(40):
        yield {"name": "f49b750", "args": [], "ret": "i32", "setup": _lists(rnd),
               "label": "pop %d" % i}
    # 0x49b790: appends entry idx to the active list (idx 0..15, as the callers use it)
    for i in range(40):
        idx = rnd.randrange(16)
        setup = [s for s in _lists(rnd) if s[0] != LIST + 12 * idx]
        yield {"name": "f49b790", "args": [idx], "ret": "void", "setup": setup,
               "label": "append %d idx %d" % (i, idx)}
    # 0x49b7e0: drops the entries at the head whose stamp is older than tick - 0x40
    for i in range(60):
        setup = _lists(rnd)
        tick = rnd.randint(0x40, 0x400)
        setup.append((TICK, _i32(tick)))
        for e in range(16):
            setup.append((LIST + 12 * e + 4, _i32(rnd.randint(0, tick + 0x40))))
        yield {"name": "f49b7e0", "args": [], "ret": "void", "setup": setup, "label": "age %d" % i}
    # 0x49b880: takes a free entry, stamps it with the tick and four bytes, and appends it
    for i in range(40):
        a, b, c, d = (rnd.randrange(256) for _ in range(4))
        yield {"name": "f49b880", "args": [a, b, c, d], "ret": "void",
               "setup": _lists(rnd) + [(TICK, _i32(rnd.randint(0, 0x7FFFFFFF)))],
               "label": "emit %d" % i}


if __name__ == "__main__":
    import json
    import sys
    if "--selfcheck" in sys.argv:
        listed = {int(a, 16) for a in json.load(open("tracker/decomp/P9.19.json"))["functions"]}
        rows = list(cases(None))
        names = {int(r["name"][1:], 16) for r in rows}
        assert names <= listed, sorted(hex(a) for a in names - listed)
        assert names == {0x49B710, 0x49B750, 0x49B790, 0x49B7E0, 0x49B880}, sorted(hex(a) for a in names)
        assert len(rows) == 186, len(rows)
        assert all(r["ret"] in ("void", "i32") for r in rows)
        print("P9_19 vectors selfcheck OK: %d vectors for %d functions" % (len(rows), len(names)))
