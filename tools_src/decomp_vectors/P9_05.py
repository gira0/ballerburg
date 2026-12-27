"""P9.05 vectors: made-up inputs for the L2 check (tools_src/decomp_check.py). Random bytes, no game data."""
import random

STUBS = {}

def _rng(seed):
    return random.Random(seed)

def _rb(r, n, lo=0, hi=255):
    return bytes(r.randint(lo, hi) for _ in range(n))

def cases(m):
    yield from _f429f40()
    yield from _f42a490()
    yield from _f42cdd0()
    yield from _f42ce30()
    yield from _f42d5f0()
    yield from _f42d600()
    yield from _f42d650()
    yield from _f42d790()

def _f429f40():
    for seed in range(4):
        r = _rng(100 + seed)
        setup = []
        for k in range(4):
            s = bytes(r.randint(1, 255) for _ in range(15)) + b"\x00"
            setup.append((0x0237f3e0 + k * 0x10, s))
            setup.append((0x02380a1c + k * 0x160c, bytes([r.randint(0, 255)])))
        for p1 in range(4):
            for p2 in range(4):
                for p3 in range(4):
                    yield {"name": "f429f40", "args": [p1, p2, p3], "ecx": None, "ret": "void", "setup": setup}

def _f42a490():
    for seed in range(40):
        r = _rng(200 + seed)
        setup = [
            (0x02378c75, bytes([r.choice([5, 6, 7, 8, 9])])),
            (0x02378c76, bytes([r.randint(0, 15)])),
            (0x02378ca2, bytes([r.randint(0, 3)])),
            (0x02378ca4, _rb(r, 4, 0, 8)),
            (0x02399880, _rb(r, 0x18)),
            (0x02399934, _rb(r, 0x10)),
            (0x023999a4, _rb(r, 0x10)),
        ]
        yield {"name": "f42a490", "args": [], "ecx": None, "ret": "void", "setup": setup}

def _f42cdd0():
    for p1 in range(4):
        r = _rng(300 + p1)
        yield {"name": "f42cdd0", "args": [p1], "ecx": None, "ret": "void",
               "setup": [(0x02397920, _rb(r, 0xc00))]}

def _f42ce30():
    for seed in range(40):
        r = _rng(400 + seed)
        flags = bytearray(_rb(r, 0xc00))
        if seed == 0:
            flags = bytearray(b"\x07" * 0xc00)
        yield {"name": "f42ce30", "args": [], "ecx": None, "ret": "i32",
               "setup": [(0x02397920, bytes(flags))]}

def _f42d5f0():
    yield {"name": "f42d5f0", "args": [], "ecx": None, "ret": "void", "setup": []}

def _f42d600():
    for p1 in range(4):
        for seed in range(6):
            r = _rng(500 + 10 * p1 + seed)
            yield {"name": "f42d600", "args": [p1], "ecx": None, "ret": "void",
                   "setup": [(0x02399886 + p1 * 0x144, _rb(r, 4)),
                             (0x00519240, _rb(r, 0x100))]}

def _f42d650():
    for p1 in range(4):
        for seed in range(12):
            r = _rng(600 + 20 * p1 + seed)
            base = p1 * 0x160c
            blk = bytearray(_rb(r, 0xc90))
            # Lists: empty or one record with next = 0xff, so the chain walks end.
            ha = 0xff if seed % 3 == 0 else r.randint(0, 3)
            hb = 0xff if seed % 4 == 0 else r.randint(0, 3)
            setup = [
                (0x0237f480 + base, bytes(blk)),
                (0x0237f493 + base, bytes([ha])),
                (0x0237f48c + base, bytes([hb])),
            ]
            if ha != 0xff:
                setup.append((0x0237ff01 + ha * 0x24 + base, bytes([0xff])))
            if hb != 0xff:
                setup.append((0x0237f4ed + hb * 0xc + base, bytes([0xff])))
            setup.append((0x00534f88, _rb(r, 0x80, 0, 0x3f)))
            setup.append((0x0053516c, _rb(r, 0x40, 1, 255)))
            yield {"name": "f42d650", "args": [p1], "ecx": None, "ret": "i32", "setup": setup}

def _f42d790():
    for seed in range(30):
        r = _rng(700 + seed)
        src = bytearray(r.randint(1, 255) for _ in range(0x18))
        if seed % 3 == 0:
            src[r.randint(0, 0x17)] = 0
        yield {"name": "f42d790", "args": [0x02399880, 0x023987f0], "ecx": None, "ret": "void",
               "setup": [(0x02399880, bytes(src)), (0x023987f0, _rb(r, 0x24))]}


def _selfcheck():
    """Counts of the vectors per C function (the numbers reported in the PR)."""
    class _M:
        pass
    per = {}
    for case in cases(_M()):
        per[case["name"]] = per.get(case["name"], 0) + 1
    expect = {"f429f40": 256, "f42a490": 40, "f42cdd0": 4, "f42ce30": 40, "f42d5f0": 1,
              "f42d600": 24, "f42d650": 48, "f42d790": 30}
    assert per == expect, per
    assert sum(per.values()) == 443, sum(per.values())
    print("P9_05 selfcheck OK:", sum(per.values()), "vectors for", len(per), "functions")


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        _selfcheck()
