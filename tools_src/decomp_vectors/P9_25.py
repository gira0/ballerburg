"""L2 vectors of module P9.25 (0x4a8c30-0x4aa760): made-up inputs, seeded; no game bytes are stored.

Read by tools_src/decomp_check.py P9.25. Only the functions that call no other module are run here:
the sprite pools (0x4a8c30 init, 0x4a8e60..0x4a8f70 lists), 0x4a8fc0 (calls only 0x4a8f70), 0x4a9580
(byte swap) and the vtable helpers 0x4aa450, 0x4aa480, 0x4aa700. The rest of the module is L1.
Pool records: pool A at 0x2249e2c + i*0x7c (used head 0x2378a74, free head 0x2378a78, record next at +4,
used-list prev at +0x44, free-list next at +0x44). Pool B at 0x222b9cc + i*0x7c (heads 0x2378a7c, 0x2378a80).
Objects for 0x4a8c30 and 0x4a8fc0 at 0x2640000 and 0x2640200; thiscall objects at 0x2650000.
"""
import struct
import random

STUBS = {0x4a8f70: None}  # removal_callees.py stubs it by default, so the original returned at once

POOL_A = 0x2249E2C
POOL_B = 0x222B9CC
REC = 0x7C
OBJ1, OBJ2 = 0x2640000, 0x2640200
SELF = 0x2650000


def _u32(v):
    return (v & 0xFFFFFFFF).to_bytes(4, "little")


def _list(recs, next_off, prev_off=None):
    """Writes a doubly or singly linked list of records; returns the (addr, bytes) setup pairs."""
    out = []
    for i, r in enumerate(recs):
        nxt = recs[i + 1] if i + 1 < len(recs) else 0
        out.append((r + next_off, _u32(nxt)))
        if prev_off is not None:
            prv = recs[i - 1] if i > 0 else 0
            out.append((r + prev_off, _u32(prv)))
    return out


def _cases_base(m):
    rnd = random.Random(20261227)
    # 0x4a8c30 sprite_pools_init: all of the pools and both objects are rewritten, whatever was there
    for k in range(3):
        setup = [(0x2378A6C, _u32(OBJ1)), (0x2378A70, _u32(OBJ2))]
        setup.append((OBJ1 + 0xD8, _u32(rnd.getrandbits(32))))
        setup.append((OBJ2 + 0xD8, _u32(rnd.getrandbits(32))))
        setup.append((POOL_A + 0x7C * 5 + 0x44, _u32(rnd.getrandbits(32))))
        yield {"name": "f4a8c30", "args": [], "ret": "void", "setup": setup, "label": "pool init %d" % k}

    # 0x4a8e60 sprite_a_take and 0x4a8f10 sprite_b_take: pop the free head (or nothing)
    for k in range(4):
        n = rnd.randint(0, 4)
        idx = rnd.sample(range(1000), n)
        recs = [POOL_A + REC * i for i in idx]
        setup = [(0x2378A78, _u32(recs[0] if recs else 0))] + _list(recs, 0x44)
        yield {"name": "f4a8e60", "args": [], "ret": "void", "setup": setup, "label": "take A %d" % n}
        recsb = [POOL_B + REC * i for i in idx]
        setup = [(0x2378A80, _u32(recsb[0] if recsb else 0))] + _list(recsb, 0x44)
        yield {"name": "f4a8f10", "args": [], "ret": "void", "setup": setup, "label": "take B %d" % n}

    # 0x4a8e80 / 0x4a8f30 link a record at the head of the used list; 0x4a8ec0 / 0x4a8f70 free a record
    for k in range(6):
        n = rnd.randint(0, 4)
        idx = rnd.sample(range(1, 1000), n + 1)
        recs = [POOL_A + REC * i for i in idx]
        used, rest = recs[:n], recs[n:]
        head_used = used[0] if used else 0
        setup = [(0x2378A74, _u32(head_used)), (0x2378A78, _u32(rest[0] if rest else 0))]
        setup += _list(used, 4, 0x44)
        setup += _list(rest, 0x44)
        target = rest[0]
        yield {"name": "f4a8e80", "args": [target], "ret": "void", "setup": setup, "label": "link A %d" % n}
        pos = rnd.randrange(n) if n else None
        if pos is not None:
            victim = used[pos]
            yield {"name": "f4a8ec0", "args": [victim], "ret": "void", "setup": setup,
                   "label": "free A %d pos %d" % (n, pos)}
        bidx = rnd.sample(range(1, 1000), n + 1)
        brecs = [POOL_B + REC * i for i in bidx]
        bused, brest = brecs[:n], brecs[n:]
        bsetup = [(0x2378A7C, _u32(bused[0] if bused else 0)), (0x2378A80, _u32(brest[0] if brest else 0))]
        bsetup += _list(bused, 4, 0x44)
        bsetup += _list(brest, 0x44)
        yield {"name": "f4a8f30", "args": [brest[0]], "ret": "void", "setup": bsetup, "label": "link B %d" % n}
        if n:
            yield {"name": "f4a8f70", "args": [bused[rnd.randrange(n)]], "ret": "void", "setup": bsetup,
                   "label": "free B %d" % n}

    # 0x4a8fc0 sweeps pool B: frees the used records whose field +0x70 is 0..15 and <= the limit
    for k in range(6):
        n = rnd.randint(0, 5)
        idx = rnd.sample(range(1, 1000), n)
        recs = [POOL_B + REC * i for i in idx]
        setup = [(OBJ2 + 0x140, _u32(0)), (0x2378A7C, _u32(recs[0] if recs else 0)),
                 (0x2378A80, _u32(0x222B9CC + REC * 0))]
        setup += _list(recs, 4, 0x44)
        for r in recs:
            setup.append((r + 0x70, (rnd.randint(-3, 20) & 0xFFFFFFFF).to_bytes(4, "little")))
        setup.append((0x2378A70, _u32(OBJ2)))
        limit = rnd.randint(-2, 18)
        yield {"name": "f4a8fc0", "args": [limit & 0xFFFFFFFF], "ret": "void", "setup": setup,
               "label": "sweep %d limit %d" % (n, limit)}

    # 0x4a9580 byte swap: the value is in and out only
    for v in (0, 1, 0x01020304, 0xFFFFFFFF, 0x80000000) + tuple(rnd.getrandbits(32) for _ in range(16)):
        yield {"name": "f4a9580", "args": [v], "ret": "u32", "label": "bswap %x" % v}

    # 0x4aa450 / 0x4aa480 set vtable 0x4ee228; 0x4aa700 sets vtable 0x4ee238 and clears +4, +8
    for k in range(3):
        self_addr = SELF + 0x10 * k
        setup = [(self_addr + 4, _u32(rnd.getrandbits(32))), (self_addr + 8, _u32(rnd.getrandbits(32)))]
        yield {"name": "f4aa450", "args": [], "ecx": self_addr, "ret": "void", "setup": setup, "label": "vt228 %d" % k}
        yield {"name": "f4aa480", "args": [], "ecx": self_addr, "ret": "void", "setup": setup, "label": "vt228b %d" % k}
        yield {"name": "f4aa700", "args": [], "ecx": self_addr, "ret": "void", "setup": setup, "label": "vt238 %d" % k}

    # 0x4a9530 sine table at 0x2378fd8 (5120 words, flag byte 0x237b7d8): filled once, then the flag is set.
    # Filled with junk first, so a missing write shows up; the second call must leave the table alone.
    junk = [(0x2378FD8, bytes(rnd.getrandbits(8) for _ in range(0x2800)))]
    yield {"name": "f4a9530", "args": [], "ret": "void", "setup": [(0x237B7D8, b"\x00")] + junk, "label": "sine fill"}
    yield {"name": "f4a9530", "args": [], "ret": "void", "setup": [(0x237B7D8, b"\x01")] + junk, "label": "sine kept"}


def _selfcheck():
    """Counts the vectors per function (the numbers the notes report); no game bytes are read or printed."""
    counts = {}
    for c in _cases_base(None):
        counts[c["name"]] = counts.get(c["name"], 0) + 1
    assert len(counts) == 13, counts
    assert sum(counts.values()) == 71, sum(counts.values())
    print("P9_25 vectors selfcheck OK: %d functions, %d vectors" % (len(counts), sum(counts.values())))


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        _selfcheck()
    else:
        print(__doc__.strip().split("\n")[0])
FLOAT_OBJ = 0x2650000


# ---- float-argument procedures (the runner passes a float parameter as a float since the cross-module pass) ----
# Inputs are made up: random floats in [-100, 100], small random integers. The kinds string gives one letter
# per C parameter after self: f float, i integer (0..63). self, when present, is the object at FLOAT_OBJ.
FLOAT_SPEC = [("f4aa020", True, "fffii", "void"), ("f4aa3b0", True, "iiiif", "void")]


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
