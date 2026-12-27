"""Vectors of module P9.13 (see tools_src/decomp_check.py). Made-up inputs, seeded; no game bytes stored.
Only the functions whose C calls no other module (the others stay L1 until those modules exist) get vectors.
Each vector writes random bytes over the module's "ranges" (from tracker/decomp/P9.13.json) and then sets the
few cells the function reads as indexes (menu cursor, page, counts) to small values, so every path is exercised.
Scratch memory used by the vectors is outside the ranges: 0x2600200 (destination of string copies)."""
import json
import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
TRACKER = os.path.join(HERE, "..", "..", "tracker", "decomp", "P9.13.json")
SCR = 0x2600200
UNMAPPED = {0x200000, 0x800000, 0x1000000, 0x2000000}
STUBS = {}
N = 24


def ranges():
    out = []
    for item in json.load(open(TRACKER))["ranges"]:
        start, length = item.split("+")
        if int(start, 16) in UNMAPPED:            # not in the emulator's image: cannot be written
            continue
        out.append((int(start, 16), int(length, 16)))
    return out


def noise(rng):
    return [(a, bytes(rng.randrange(256) for _ in range(n))) for a, n in ranges()]


def cell(a, v):
    return (a, bytes([v & 0xFF]))


def cstr(rng, a, n):
    """A nul-terminated string of n-1 letters at a."""
    body = bytes(rng.randrange(0x41, 0x5A) for _ in range(rng.randrange(1, n - 1)))
    return (a, body + b"\x00")


# Functions left at L1 (no vectors) until their ranges or bodies are fixed:
#  0x480190 reads the height map outside the copied ranges (unmapped in the emulator);
#  0x484de0, 0x484ee0, 0x484fd0, 0x4850c0 read the cursor grid outside the copied ranges (unmapped);
#  0x484cf0 differs from the original at 0x2219009 (C 254, original 4): open, see notes.
# the shared emulator stubs these two for the removal checks; this module checks the functions themselves
STUBS = {0x4857C0: None, 0x485BA0: None}
NO_VECTORS = {"f480190", "f484de0", "f484ee0", "f484fd0", "f4850c0", "f484cf0"}


def cases(m):
    for c in _cases(m):
        if c["name"] not in NO_VECTORS:
            yield c


def _cases(m):
    for i in range(N):
        rng = random.Random(913 * 1000 + i)
        base = noise(rng)
        cur = rng.randrange(0, 32)
        col = rng.randrange(0, 24)
        page = rng.randrange(0, 6)
        common = [cell(0x239B378, cur), cell(0x239B379, col), cell(0x239B37C, rng.randrange(1, 25)),
                  cell(0x239B37D, rng.randrange(1, 33)), cell(0x2378C6C, rng.randrange(0, 2))]
        yield {"name": "f47ec70", "args": [0x2378C47, 0x237FF00], "ret": "void",
               "setup": base + [cstr(rng, 0x2378C47, 0x40)]}
        yield {"name": "f47eef0", "args": [], "ret": "void", "setup": base}
        yield {"name": "f47f2a0", "args": [], "ret": "void", "setup": base}
        yield {"name": "f480190", "args": [0x2173AEC, rng.randrange(0, 128), rng.randrange(0, 128)],
               "ret": "void", "setup": base}
        yield {"name": "f481930", "args": [], "ret": "void", "setup": base}
        yield {"name": "f484cb0", "args": [rng.randrange(0, 8)], "ret": "void",
               "setup": base + [cell(0x23A383A, rng.randrange(1, 30))]}
        # the page loop ends at a -2 word; put -2 in the first word so the emulator run ends
        yield {"name": "f484cf0", "args": [], "ret": "void",
               "setup": base + [(0x52AFB8, b"\x00\x00\xfe\xff")]}
        yield {"name": "f484d60", "args": [SCR, 0x2378C47], "ret": "i32",
               "setup": base + [cstr(rng, 0x2378C47, 0x30)]}
        yield {"name": "f484d80", "args": [SCR, rng.randrange(-99999, 9999999)], "ret": "i32", "setup": base}
        for name in ("f484de0", "f484ee0", "f4856e0", "f485710"):
            yield {"name": name, "args": [], "ret": "void", "setup": base + common}
        for name in ("f484fd0", "f4850c0", "f485750", "f485780"):
            yield {"name": name, "args": [], "ret": "void", "setup": base + common}
        # 0x4857c0/0x486140 read the player as a dword and index the map with it: all four bytes, and a
        # building inside the map
        place = [(0x2378C6C, bytes([rng.randrange(0, 2), 0, 0, 0])), cell(0x2378C77, rng.randrange(0, 3)),
                 cell(0x239B378, rng.randrange(2, 12)), cell(0x239B379, rng.randrange(2, 12)),
                 cell(0x239B37C, rng.randrange(1, 4)), cell(0x239B37D, rng.randrange(1, 4))]
        yield {"name": "f486140", "args": [rng.randrange(0, 256)], "ret": "void", "setup": base + common + place}
        yield {"name": "f485710", "args": [], "ret": "void", "setup": base + common + [cell(0x239B378, 0)]}
        yield {"name": "f4857c0", "args": [], "ret": "void", "setup": base + common + place}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        names = {}
        for c in cases(None):
            names[c["name"]] = names.get(c["name"], 0) + 1
        assert len(names) >= 10, names
        print("P9_13 vectors selfcheck OK: %d functions, %d vectors" % (len(names), sum(names.values())))
