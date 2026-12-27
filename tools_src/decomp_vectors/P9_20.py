"""L2 vectors of module P9.20 (made-up inputs, seeded; no game bytes are stored).

Only functions that call nothing outside the module run here (10 of 40: their bodies touch memory only). The
other functions call other modules or library code and stay L1. The scratch text of the line readers is at
0x2600400 (inside the image's free data, listed in the module ranges). Lists use 0x2c-byte entries (free and
used lists of 200 entries at 0x2228ff0) and 0x58-byte entries (70 entries at 0x22277e0), see notes/P9.20-*.md.
"""
import random
import struct

STUBS = {}

TEXT = 0x2600400
BLK_A = 0x2219B58          # records of 0x48 bytes (flags of the slots)
TBL_PARTS = [0x221D3C0, 0x221D840, 0x221D950, 0x221DDD0, 0x221E250, 0x221E6D0, 0x221EB50]
TBL_LEN = {0x221D3C0: 0x47C, 0x221D840: 0x88, 0x221D950: 0x47C, 0x221DDD0: 0x47C,
           0x221E250: 0x47C, 0x221E6D0: 0x47C, 0x221EB50: 0x47C}
BLOCK_NS = 0x221EFD0       # per-slot blocks (DAT_00534e80 of them, stride 0xe40)
BLOCK_LEN = 0x3908
LIST_A = 0x2228FF0         # 0x2c-byte entries, 200 of them
LIST_B = 0x22277E0         # 0x58-byte entries, 70 of them, plus globals up to 0x222b258
LIST_B_LEN = 0x3A78
HEADS = 0x22229A0


def _set(addr, data):
    return (addr, bytes(data))


def _links(rnd, base, stride, count, field, values):
    """Dword 'field' of each entry (base + i*stride + field) set to a value from 'values'."""
    out = []
    for i in range(count):
        out.append(_set(base + i * stride + field, struct.pack("<i", rnd.choice(values))))
    return out


def _lists(rnd):
    out = [_set(LIST_A, rnd.randbytes(0x2268)), _set(LIST_B, rnd.randbytes(LIST_B_LEN))]
    out += _links(rnd, LIST_A, 0x2c, 200, 0, list(range(200)) + [-1])
    out += _links(rnd, LIST_A, 0x2c, 200, 4, list(range(200)) + [-1])
    out += _links(rnd, LIST_B, 0x58, 70, 0, list(range(70)) + [-1])
    out += _links(rnd, LIST_B, 0x58, 70, 4, list(range(70)) + [-1])
    out.append(_set(HEADS, struct.pack("<iiii", rnd.randrange(-1, 200), rnd.randrange(-1, 200),
                                       rnd.randrange(0, 200), rnd.randrange(-1, 70))))
    out.append(_set(0x22229A0, struct.pack("<i", rnd.randrange(0, 70))))
    out.append(_set(0x22229A8, struct.pack("<i", rnd.randrange(0, 200))))
    out.append(_set(0x22229AC, struct.pack("<i", rnd.randrange(-1, 200))))
    out.append(_set(0x222B228, struct.pack("<i", rnd.randrange(-1, 200))))
    out.append(_set(0x2228F9C, struct.pack("<i", rnd.randrange(-1, 70))))
    return out


def _text(rnd, alphabet):
    n = rnd.randrange(0, 60)
    s = bytes(rnd.choice(alphabet) for _ in range(n)) + b"\x00"
    ptr = TEXT + rnd.randrange(0, len(s))
    return [_set(TEXT, s), _set(0x22277D8, struct.pack("<I", ptr)), _set(0x22277D4, struct.pack("<I", TEXT))]


def cases(m):
    # 0x49e8f0: bool over the slot flags (dword at p-0x19 == 1 counts, byte '{' counts)
    for i in range(64):
        rnd = random.Random(920 * 1000 + i)
        setup = [_set(BLK_A, rnd.randbytes(0x168))]
        for k in range(4):
            p = 0x2219BE5 + 0x48 * k
            setup.append(_set(p - 0x19, struct.pack("<I", rnd.choice([0, 1, 1, 2]))))
            setup.append(_set(p, bytes([rnd.choice([0x7B, 0x41, 0])])))
        yield {"name": "f49e8f0", "args": [], "ret": "bool", "setup": setup}

    # 0x49e9a0: clears the working tables
    for i in range(16):
        rnd = random.Random(920 * 2000 + i)
        setup = [_set(a, rnd.randbytes(TBL_LEN[a])) for a in TBL_LEN]
        yield {"name": "f49e9a0", "args": [], "ret": "void", "setup": setup}

    # 0x49ea10: clears the per-slot blocks (count in DAT_00534e80)
    for i in range(64):
        rnd = random.Random(920 * 3000 + i)
        n = rnd.randrange(0, 4)
        setup = [_set(0x534E80, struct.pack("<i", n)), _set(BLOCK_NS, rnd.randbytes(BLOCK_LEN))]
        yield {"name": "f49ea10", "args": [], "ret": "void", "setup": setup}

    # 0x49f4d0 and 0x49f520: line and token readers on the scratch text
    for i in range(128):
        rnd = random.Random(920 * 4000 + i)
        yield {"name": "f49f4d0", "args": [], "ret": "void",
               "setup": _text(rnd, b"ab\r\n\x00")}
    for i in range(128):
        rnd = random.Random(920 * 5000 + i)
        yield {"name": "f49f520", "args": [], "ret": "void", "setup": _text(rnd, b"ab  \x00")}

    # 0x49f870: builds both free lists
    for i in range(16):
        rnd = random.Random(920 * 6000 + i)
        yield {"name": "f49f870", "args": [], "ret": "void",
               "setup": [_set(LIST_A, rnd.randbytes(0x2268)), _set(LIST_B, rnd.randbytes(LIST_B_LEN))]}

    # 0x49f950: pops the free list head
    for i in range(64):
        rnd = random.Random(920 * 7000 + i)
        yield {"name": "f49f950", "args": [], "ret": "i32", "setup": _lists(rnd)}

    # 0x49f980: appends an entry
    for i in range(64):
        rnd = random.Random(920 * 8000 + i)
        yield {"name": "f49f980", "args": [rnd.randrange(0, 200)], "ret": "void", "setup": _lists(rnd)}

    # 0x49f9e0: unlinks an entry and pushes it on the free list
    for i in range(64):
        rnd = random.Random(920 * 9000 + i)
        yield {"name": "f49f9e0", "args": [rnd.randrange(0, 200)], "ret": "void", "setup": _lists(rnd)}

    # 0x49fa50: pops the free list of the 0x58 entries
    for i in range(64):
        rnd = random.Random(920 * 10000 + i)
        yield {"name": "f49fa50", "args": [], "ret": "i32", "setup": _lists(rnd)}


def _selfcheck():
    """Counts the vectors per function (the numbers the notes report); no game bytes are read or printed."""
    counts = {}
    for c in cases(None):
        counts[c["name"]] = counts.get(c["name"], 0) + 1
    expect = {"f49e8f0": 64, "f49e9a0": 16, "f49ea10": 64, "f49f4d0": 128, "f49f520": 128, "f49f870": 16,
              "f49f950": 64, "f49f980": 64, "f49f9e0": 64, "f49fa50": 64}
    assert counts == expect, counts
    assert sum(counts.values()) == 672, sum(counts.values())
    print("P9_20 vectors selfcheck OK: %d functions, %d vectors" % (len(counts), sum(counts.values())))


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        _selfcheck()
    else:
        print(__doc__.strip().split("\n")[0])
