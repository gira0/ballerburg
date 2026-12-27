"""Vectors of module P9.06 (see tools_src/decomp_check.py). Made-up inputs, seeded; no game bytes stored.
Scratch memory the vectors write (inside the emulator image's free data): deque 0x2600000, map 0x2600100,
scratch 0x2600200, blocks 0x2610000 (8 blocks of 0x1000). Thiscall: "ecx" is the object, "args" the stack."""
import random
import struct

DEQUE, MAP, SCR, BLK = 0x2600000, 0x2600100, 0x2600200, 0x2610000
STUBS = {}


def blk(k):
    return BLK + k * 0x1000


def base(rng):
    out = [(DEQUE, bytes(rng.randrange(256) for _ in range(0x400))),
           (BLK, bytes(rng.randrange(256) for _ in range(0x8000)))]
    for k in range(8):
        out.append((MAP + 4 * k, struct.pack("<I", blk(k))))
    return out


def it(addr, first, cur, node):
    return (addr, struct.pack("<4I", first, first + 0x1000, cur, node))


def cases(m):
    for i in range(64):
        rng = random.Random(906 * 1000 + i)
        k = rng.randrange(1, 7)
        cur = blk(k) + rng.randrange(0, 0x1000)
        node = MAP + 4 * k
        r = rng.randrange(-0x1800, 0x1800)
        a_c = blk(k) + rng.randrange(0, 0x80)
        d = rng.randrange(0, 0x40)
        c_c = blk(k) + 0x200 + rng.randrange(0, 0x100)
        ai = [blk(k), blk(k) + 0x1000, a_c, node]
        bi = [blk(k), blk(k) + 0x1000, a_c + d, node]
        ci = [blk(k), blk(k) + 0x1000, c_c, node]
        other = (blk(rng.randrange(0, 8)), blk(rng.randrange(0, 8)) + rng.randrange(0, 0x1000))
        B = base(rng)
        obj = DEQUE + 0x40
        yield {"name": "f42f580", "ecx": obj, "args": [SCR + 0x40, r], "ret": "u32",
               "setup": B + [it(obj, blk(k), cur, node)]}
        yield {"name": "f42f6a0", "ecx": obj, "args": [r], "ret": "void",
               "setup": B + [it(obj, blk(k), cur, node)]}
        yield {"name": "f42f840", "ecx": obj, "args": [], "ret": "void",
               "setup": B + [it(obj, blk(k), cur, node)]}
        yield {"name": "f42f870", "ecx": obj, "args": [], "ret": "void",
               "setup": B + [it(obj, blk(k), cur, node)]}
        yield {"name": "f42f5f0", "ecx": obj, "args": [DEQUE + 0x20], "ret": "i32",
               "setup": B + [it(obj, blk(k), cur, node),
                             it(DEQUE + 0x20, other[0], other[1], 0)]}
        yield {"name": "f42f710", "ecx": obj, "args": [cur, node], "ret": "void", "setup": B}
        yield {"name": "f42f550", "ecx": obj, "args": [], "ret": "void", "setup": B}
        yield {"name": "f42f560", "ecx": obj, "args": [SCR + 0x80], "ret": "void", "setup": B}
        yield {"name": "f42fd40", "ecx": DEQUE, "args": [], "ret": "u32",
               "setup": B + [it(DEQUE + 0x14, blk(k), cur, node)]}
        yield {"name": "f42fd20", "args": [SCR + 0x100, SCR + 0x104], "ret": "void", "setup": B}
        yield {"name": "f42ff80", "args": [SCR + 0x200, SCR + 0x200 + 4 * rng.randrange(0, 8), SCR + 0x300],
               "ret": "u32", "setup": B}
        yield {"name": "f42ef00", "ecx": DEQUE, "args": [SCR + 0x10], "ret": "void", "setup": B}
        yield {"name": "f42ffb0", "ecx": obj, "args": [SCR + 0x40, r], "ret": "u32",
               "setup": B + [it(obj, blk(k), cur, node)]}
        yield {"name": "f42f740", "args": [SCR + 0x40] + ai + bi + ci, "ret": "void", "setup": B}
        yield {"name": "f42f7c0", "args": [SCR + 0x40] + ai + bi + ci, "ret": "void", "setup": B}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        names = {}
        for c in cases(None):
            names[c["name"]] = names.get(c["name"], 0) + 1
            assert c["args"] is not None and len(c["setup"]) >= 2
        assert len(names) == 15, len(names)
        assert all(v == 64 for v in names.values()), names
        assert sum(names.values()) == 960
        print("P9_06 vectors selfcheck OK: 15 functions, 960 vectors")
    else:
        sys.exit(__doc__)
