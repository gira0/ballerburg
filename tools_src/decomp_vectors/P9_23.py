"""P9.23 vectors: made-up inputs for the L2 check (tools_src/decomp_check.py). Random floats, no game data.
Checked: the object and vector matrix helpers, the three pair rotations, and the two matrix-to-angles copies.
The renderer thunks (0x4a2340..0x4a2730) jump through the renderer table, which is not on the emulator: they
stay at L1 (no vectors). The two MFC/atexit start-up helpers call library code: L1 too.
Scratch memory is 0x02400000 (ranges in tracker/decomp/P9.23.json: 0x2400000+0x400)."""
import random
import struct

STUBS = {}
X = 0x02400000


def _floats(r, n, lo=-1.0, hi=1.0, zero_at=()):
    vals = [r.uniform(lo, hi) for _ in range(n)]
    for i in zero_at:
        vals[i] = 0.0
    return struct.pack("<%df" % n, *vals)


def cases(m):
    yield from _object_matrix()
    yield from _vector_matrix()
    yield from _rotations()
    yield from _angles()


def _object_matrix():
    for seed in range(64):
        r = random.Random(4200 + seed)
        block = bytearray(_floats(r, 0x100 // 4))                 # object at X: matrix at +0x80..+0xa8
        vec = _floats(r, 3)
        setup = [(X, bytes(block)), (X + 0x200, vec)]
        yield {"name": "f4a27c0", "args": [X, X + 0x200, X + 0x204, X + 0x208], "ecx": None,
               "ret": "void", "setup": setup}
    for seed in range(32):
        r = random.Random(4300 + seed)
        setup = [(X, _floats(r, 0x100 // 4))]
        yield {"name": "f4a2840", "args": [X + 0x300, X], "ecx": None, "ret": "void", "setup": setup}


def _vector_matrix():
    for seed in range(64):
        r = random.Random(4400 + seed)
        setup = [(X, _floats(r, 9)), (X + 0x200, _floats(r, 3))]
        yield {"name": "f4a2fb0", "args": [X + 0x200, X + 0x204, X + 0x208, X], "ecx": None,
               "ret": "void", "setup": setup}


def _rotations():
    for seed in range(64):
        r = random.Random(4500 + seed)
        zero = (1,) if seed % 5 == 0 else ()                      # y = 0 now and then (the pi-branch test)
        pair = _floats(r, 2, zero_at=zero)
        yield {"name": "f4a30d0", "args": [0, X + 0x200, X + 0x204], "ecx": None, "ret": "void",
               "setup": [(X + 0x200, pair)]}
        yield {"name": "f4a3180", "args": [X + 0x200, 0, X + 0x204], "ecx": None, "ret": "void",
               "setup": [(X + 0x200, pair)]}
        yield {"name": "f4a3230", "args": [X + 0x200, X + 0x204], "ecx": None, "ret": "void",
               "setup": [(X + 0x200, pair)]}


def _angles():
    for seed in range(96):
        r = random.Random(4600 + seed)
        zero = []
        if seed % 3 == 1:
            zero += [2, 8]                                         # M6 and M8 zero: branch 2 of angle 2
        if seed % 3 == 2:
            zero += [5, 8]                                         # M7 and M8 zero: branch 2 of angle 3
        m = _floats(r, 9, zero_at=zero)
        for name in ("f4a3500", "f4a3800"):
            yield {"name": name, "args": [X, X + 0x300, X + 0x304, X + 0x308], "ecx": None,
                   "ret": "void", "setup": [(X, m)]}


def selfcheck():
    """The vector counts the PR reports (no game bytes): 544 vectors over 8 functions."""
    counts = {}
    for case in cases(None):
        counts[case["name"]] = counts.get(case["name"], 0) + 1
    want = {"f4a27c0": 64, "f4a2840": 32, "f4a2fb0": 64, "f4a30d0": 64, "f4a3180": 64,
            "f4a3230": 64, "f4a3500": 96, "f4a3800": 96}
    assert counts == want, counts
    assert sum(counts.values()) == 544
    print("P9_23 vectors selfcheck OK: %d vectors, %d functions" % (sum(counts.values()), len(counts)))


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        selfcheck()
