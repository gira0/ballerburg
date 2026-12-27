"""P9.10 vectors: made-up inputs for the L2 check (tools_src/decomp_check.py). Random bytes, no game data.
Only functions that call no other module. The block at BLOCK is the per-player record that 0x52dcb4 points to;
its range is listed in tracker/decomp/P9.10.json."""
import random
import struct

STUBS = {}
BLOCK = 0x02400000

def _rb(r, n, lo=0, hi=255):
    return bytes(r.randint(lo, hi) for _ in range(n))

def _base(r):
    return [
        (0x0052dcb4, struct.pack("<I", BLOCK)),
        (BLOCK, _rb(r, 0x300)),
        (0x021e7154, bytes([r.randint(0, 1)])),
        (0x02191e94, bytes([r.randint(0, 1)])),
        (0x02191e90, bytes([r.randint(0, 1)])),
    ]

def cases(m):
    yield from _cases_fixed()

def _cases_fixed():
    for seed in range(24):
        r = random.Random(900 + seed)
        setup = _base(r)
        setup.append((BLOCK + 0x10, struct.pack("<i", r.choice([4, 3, 5, 0]))))
        setup.append((BLOCK + 0xB0, struct.pack("<i", r.randint(0, 9))))
        yield {"name": "f465d00", "args": [], "ecx": None, "ret": "i32", "setup": setup}
    for seed in range(40):
        r = random.Random(950 + seed)
        setup = _base(r)
        arg = r.choice([0x12, 0x14, 0x16, 0x18, 0x1A, 0x1B, 0x22, 0x2E, 0x05, 0x13])
        yield {"name": "f465d40", "args": [arg], "ecx": None, "ret": "u32", "setup": setup}
    for seed in range(8):
        r = random.Random(1000 + seed)
        for name, arg in (("f466720", r.randint(0, 1)), ("f4668a0", r.randint(0, 1))):
            yield {"name": name, "args": [arg], "ecx": None, "ret": "void", "setup": _base(r)}
    for seed in range(8):
        r = random.Random(1100 + seed)
        for name in ("f466a20", "f466bb0", "f466d40"):
            yield {"name": name, "args": [], "ecx": None, "ret": "void", "setup": _base(r)}

if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        counts = {}
        for c in _cases_fixed():
            counts[c["name"]] = counts.get(c["name"], 0) + 1
        assert counts == {"f465d00": 24, "f465d40": 40, "f466720": 8, "f4668a0": 8,
                          "f466a20": 8, "f466bb0": 8, "f466d40": 8}, counts
        assert sum(counts.values()) == 104
        print("P9_10 vectors selfcheck OK:", sum(counts.values()), "vectors,", len(counts), "functions")
