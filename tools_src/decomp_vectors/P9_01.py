"""Vectors of P9.01 (0x401000-0x4071c0): made-up inputs for the functions that run without bridges.

Read by tools_src/decomp_check.py P9.01. Memory the vectors touch is in tracker/decomp/P9.01.json "ranges".
Scratch areas (inputs and outputs of the grid and height functions) are inside those ranges.
"""
import random

GRID, SUMS, HEIGHTS = 0x2500000, 0x2510000, 0x2520000
STUBS = {}


def _grid(rnd):
    return bytes(rnd.getrandbits(8) if rnd.random() < 0.5 else 0 for _ in range(4096))


def cases(m):
    rnd = random.Random(20261227)
    # 0x401820 isqrt: edge values and random 32-bit numbers
    for n in (0, 1, 2, 3, 4, 5, 15, 16, 17, 0xFFFF, 0x10000, 0x7FFFFFFF, 0x80000000, 0xFFFFFFFF):
        yield {"name": "f401820", "args": [n], "ret": "u32", "label": "isqrt %d" % n}
    for _ in range(100):
        n = rnd.getrandbits(32)
        yield {"name": "f401820", "args": [n], "ret": "u32", "label": "isqrt %d" % n}
    # 0x401360 running sums of a 64 x 64 grid
    for _ in range(6):
        yield {"name": "f401360", "args": [GRID, SUMS], "ret": "i32", "setup": [(GRID, _grid(rnd))],
               "label": "running sums"}
    # 0x401540 height lookup on a 128 x 128 int16 grid
    heights = b"".join(int(rnd.randint(-32000, 32000)).to_bytes(2, "little", signed=True) for _ in range(16384))
    for _ in range(60):
        x, z = rnd.randint(-32768, 32767), rnd.randint(-32768, 32767)
        yield {"name": "f401540", "args": [x & 0xFFFFFFFF, z & 0xFFFFFFFF, HEIGHTS], "ret": "i32",
               "setup": [(HEIGHTS, heights)], "label": "height at %d,%d" % (x, z)}
    # 0x401850 shot grid reset (no arguments)
    yield {"name": "f401850", "args": [], "ret": "void", "label": "reset"}
    # 0x4018b0 insert into a cell list: free node taken at the head
    for cell in (0, 1, 63, 4095):
        yield {"name": "f4018b0", "args": [cell], "ret": "void", "label": "insert cell %d" % cell}
    # 0x4018f0 remove: id present (first, later) and absent (error message, nothing changes)
    lst = [(0x23B43A0 + 4 * 7, b"\x00\x00\x00\x00"), (0x23B83C0, b"\xff\xff\x00\x00\x00\x00\x00\x00\x00\x00\x00\x00\xff\xff\xff\xff")]
    yield {"name": "f4018f0", "args": [7, 77], "ret": "void", "setup": lst, "label": "remove present"}
    yield {"name": "f4018f0", "args": [7, 78], "ret": "void", "label": "remove absent"}
    yield {"name": "f4018f0", "args": [9, 77], "ret": "void", "label": "remove from empty cell"}
    # 0x406720 does nothing
    yield {"name": "f406720", "args": [], "ret": "void", "label": "noop"}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        import json
        listed = {int(a, 16) for a in json.load(open(__file__.replace("tools_src/decomp_vectors", "tracker/decomp")
                                                     .replace("P9_01.py", "P9.01.json")))["functions"]}
        rows = list(cases(None))
        names = {int(r["name"][1:], 16) for r in rows}
        assert len(rows) == 189, len(rows)                    # 114 isqrt, 6 sums, 60 heights, 1 reset, 4+3 cell lists, 1 noop
        assert names <= listed, sorted(hex(a) for a in names - listed)
        assert all(len(r["args"]) >= 0 and r["ret"] in ("u32", "i32", "void") for r in rows)
        print("P9_01 vectors selfcheck OK: %d vectors for %d functions" % (len(rows), len(names)))
