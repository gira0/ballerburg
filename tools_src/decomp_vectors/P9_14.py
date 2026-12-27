"""L2 vectors of module P9.14 (made-up inputs, seeded; no game bytes are stored).

Only functions that call nothing outside the module run here (13 of 40: the rest call other modules or library
code and stay L1). Memory is set up per vector; the runner compares the return value and the module's ranges.
Player blocks: stride 0x160c from 0x237f420, the player index is the dword at 0x2378c6c (0..3 used here).
"""
import random
import struct

STUBS = {}

WIN = (0x237F420, 0x8000)     # all per-player fields of players 0..3 and the weapon records (see ranges)
STR = 0x2600000               # scratch string for player_name_is_valid (inside the ranges)


def _set(addr, data):
    return (addr, bytes(data))


def _player(rnd):
    p = rnd.randrange(4)
    return [_set(0x2378C6C, struct.pack("<I", p)), _set(WIN[0], rnd.randbytes(WIN[1]))]


def _opp(rnd):
    """Opponent list of each of the 4 player blocks: 3 entries (player numbers 0..3) and the position 0..2."""
    out = []
    for q in range(4):
        base = q * 0x160C
        out.append(_set(0x2380A1E + base, bytes(rnd.randrange(4) for _ in range(3))))
        out.append(_set(0x2380A21 + base, bytes([rnd.randrange(3)])))
    return out


def cases(m):
    rnd = random.Random(0x914)
    for _ in range(64):
        yield {"name": "f486580", "args": [rnd.randrange(64)], "ret": "void", "setup": _player(rnd)}
    for _ in range(32):
        yield {"name": "f486750", "args": [], "ret": "void", "setup": _player(rnd) + _opp(rnd)}
    for _ in range(32):
        yield {"name": "f4867f0", "args": [], "ret": "void", "setup": _player(rnd) + _opp(rnd)}
    for _ in range(32):
        yield {"name": "f486890", "args": [], "ret": "void", "setup": _player(rnd) + _opp(rnd)}
    for _ in range(32):
        yield {"name": "f486cf0", "args": [], "ret": "void", "setup": _player(rnd)}
    for _ in range(32):
        yield {"name": "f486d30", "args": [], "ret": "void", "setup": _player(rnd)}
    for _ in range(64):
        yield {"name": "f486d70", "args": [], "ret": "u32",
               "setup": _player(rnd) + [_set(0x23A3838, bytes([rnd.randrange(0x40)]))]}
    for _ in range(64):
        sel = rnd.randrange(4)
        table = bytes(rnd.choice([0xFF, 0, 1]) for _ in range(4 * 0x144))
        yield {"name": "f486f30", "args": [], "ret": "void",
               "setup": _player(rnd) + [_set(0x2378C77, bytes([sel])),
                                        _set(0x2191EE0, struct.pack("<i", rnd.randrange(4))),
                                        _set(0x239992C, table)]}
    for _ in range(64):
        sel = rnd.randrange(4)
        table = bytes(rnd.choice([0xFF, 0, 1]) for _ in range(4 * 0x144))
        yield {"name": "f486f70", "args": [], "ret": "void",
               "setup": _player(rnd) + [_set(0x2378C77, bytes([sel])),
                                        _set(0x2191EE0, struct.pack("<i", rnd.randrange(4))),
                                        _set(0x239992C, table)]}
    for _ in range(128):
        n = rnd.randrange(0, 20)
        s = bytes(rnd.choice(b"ab ") for _ in range(n)) + b"\x00"
        yield {"name": "f486fb0", "args": [STR], "ret": "u32", "setup": [_set(STR, s)]}
    for _ in range(32):
        yield {"name": "f487340", "args": [], "ret": "u32",
               "setup": [_set(0x534E9A, bytes([rnd.randrange(5)]))]}
    for _ in range(32):
        yield {"name": "f487370", "args": [], "ret": "u32",
               "setup": [_set(0x534E9A, bytes([rnd.randrange(5)]))]}
    for _ in range(32):
        yield {"name": "f4873a0", "args": [], "ret": "u32",
               "setup": [_set(0x534E9B, bytes([rnd.randrange(5)]))]}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        names = [c["name"] for c in cases(None)]
        counts = {n: names.count(n) for n in sorted(set(names))}
        expected = {"f486580": 64, "f486750": 32, "f4867f0": 32, "f486890": 32, "f486cf0": 32,
                    "f486d30": 32, "f486d70": 64, "f486f30": 64, "f486f70": 64, "f486fb0": 128,
                    "f487340": 32, "f487370": 32, "f4873a0": 32}
        assert counts == expected, counts
        assert len(names) == 640 and all(len(n) == 7 for n in names)
        print("P9_14 vectors selfcheck OK: %d vectors for %d functions" % (len(names), len(counts)))
