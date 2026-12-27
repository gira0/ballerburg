"""L2 vectors of module P9.21 (made-up inputs, seeded; no game bytes are stored).

Only the functions that call nothing outside the module run here: f49fa90 (list insert), f4a02d0 (angle of a
vector, reads its table from the original's memory), f4a1600 (initial tables). The rest call other modules,
library code or DLL slots and stay L1.
"""
import random
import struct

STUBS = {}

OBJ = 0x2600000          # scratch objects of the list vectors (inside the module ranges)


def _set(addr, data):
    return (addr, bytes(data))


def cases(m):
    rnd = random.Random(0x921)
    for _ in range(64):
        setup = []
        setup.append(_set(0x22229A4, struct.pack("<i", rnd.choice([-1, 0, 1, 2, 3, 4, 5, 6, 7]))))
        for i in range(8):
            setup.append(_set(0x22277E0 + i * 0x58, struct.pack("<ii", rnd.randrange(-1, 8), rnd.randrange(-1, 8))))
            setup.append(_set(0x22277F0 + i * 0x58, struct.pack("<I", OBJ + i * 0x100)))
            setup.append(_set(OBJ + i * 0x100 + 0xD8, struct.pack("<I", rnd.getrandbits(32))))
        yield {"name": "f49fa90", "args": [rnd.randrange(8)], "ret": "void", "setup": setup}
    for _ in range(512):
        x = rnd.randrange(-2000, 2001)
        y = rnd.randrange(-2000, 2001)
        if rnd.random() < 0.1:
            x = 0
        if rnd.random() < 0.1:
            y = 0
        yield {"name": "f4a02d0", "args": [x, y], "ret": "u32", "setup": []}
    for _ in range(16):
        yield {"name": "f4a1600", "args": [], "ret": "u32",
               "setup": [_set(0x21E71EC, struct.pack("<I", rnd.getrandbits(8)))]}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        counts = {}
        for case in cases(None):
            counts[case["name"]] = counts.get(case["name"], 0) + 1
        expected = {"f49fa90": 64, "f4a02d0": 512, "f4a1600": 16}
        assert counts == expected, counts
        assert sum(counts.values()) == 592
        print("P9.21 vectors selfcheck OK: %s" % counts)
    else:
        print(__doc__.strip().splitlines()[0])
