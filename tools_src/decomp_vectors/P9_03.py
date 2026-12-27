"""L2 vectors of module P9.03 (made-up inputs, seeded; no game bytes are stored).

Only functions that call nothing outside the module are run here (the runner skips the others).
Memory is set up per vector; the runner compares the return value and the module's ranges.
"""
import random
import struct

STUBS = {}


def _set(addr, data):
    return (addr, bytes(data))


def _list_setup(rnd, head_addr, base, stride, nodes):
    """Random 1-byte doubly linked list (next, prev) with 0xff as the end, head at head_addr."""
    order = list(range(nodes))
    rnd.shuffle(order)
    out = [_set(head_addr, bytes([order[0] if order else 0xFF]))]
    for i, n in enumerate(order):
        nxt = order[i + 1] if i + 1 < len(order) else 0xFF
        prv = order[i - 1] if i > 0 else 0xFF
        out.append(_set(base + n * stride, bytes([n, nxt, prv, 0, 0, 0, 0, 0, 0, 0])))
    return out


def cases(m):
    rnd = random.Random(0x903)
    for _ in range(32):
        yield {"name": "f411e90", "args": [], "ret": "void"}
    for _ in range(64):
        yield {"name": "f411ee0", "args": [rnd.getrandbits(32)], "ret": "void"}
    for _ in range(64):
        seed = rnd.getrandbits(32)
        yield {"name": "f411ef0", "args": [], "ret": "u32",
               "setup": [_set(0x53C3B8, struct.pack("<I", seed))]}
    for _ in range(64):
        seed = rnd.getrandbits(32)
        yield {"name": "f412630", "args": [], "ret": "i32",
               "setup": [_set(0x53C3B8, struct.pack("<I", seed))]}
    for _ in range(8):
        yield {"name": "f412650", "args": [], "ret": "void"}
    for g in range(4):
        for _ in range(4):
            yield {"name": "f4126a0", "args": [], "ret": "void",
                   "setup": [_set(0x2378C77, bytes([g])),
                             _set(0x2399880, bytes(rnd.getrandbits(8) for _ in range(0x51 * 4 * 4)))]}
    for _ in range(8):
        yield {"name": "f412700", "args": [], "ret": "void"}
    for _ in range(4):
        yield {"name": "f412710", "args": [], "ret": "void"}
    for _ in range(128):
        head = rnd.choice([0xFF] + list(range(50)))
        yield {"name": "f412cd0", "args": [], "ret": "u32",
               "setup": _list_setup(rnd, 0x534E9D, 0x2399B20, 10, 50)[:1]
                        + [_set(0x2399B20, bytes([rnd.getrandbits(8)]))]
                        + [_set(0x534E9D, bytes([head]))]}
    for _ in range(128):
        p = rnd.randrange(50)
        yield {"name": "f412d10", "args": [p], "ret": "void",
               "setup": _list_setup(rnd, 0x534E9D, 0x2399B20, 10, 50)
                        + [_set(0x534E9E, bytes([rnd.randrange(50)]))]}
    for _ in range(128):
        p = rnd.randrange(50)
        yield {"name": "f412dd0", "args": [p], "ret": "void",
               "setup": _list_setup(rnd, 0x534E9E, 0x2399B20, 10, 50)}
    for _ in range(128):
        yield {"name": "f412fc0", "args": [], "ret": "u32",
               "setup": [_set(0x534E9F, bytes([rnd.choice([0xFF] + list(range(50)))]))]}
    for _ in range(128):
        p = rnd.randrange(50)
        yield {"name": "f413000", "args": [p], "ret": "void",
               "setup": _list_setup(rnd, 0x534E9F, 0x239B160, 10, 50)}
    for _ in range(128):
        p = rnd.randrange(50)
        yield {"name": "f4130c0", "args": [p], "ret": "void",
               "setup": _list_setup(rnd, 0x534EA0, 0x239B160, 10, 50)}
    for _ in range(128):
        g = rnd.randrange(4)
        yield {"name": "f413140", "args": [g], "ret": "u32",
               "setup": [_set(0x237F48D + g * 0x160C, bytes([rnd.choice([0xFF] + list(range(200)))]))]}
    for _ in range(128):
        g = rnd.randrange(4)
        s = rnd.randrange(200)
        yield {"name": "f413450", "args": [g, s], "ret": "void"}
    for _ in range(128):
        g = rnd.randrange(4)
        yield {"name": "f413af0", "args": [g], "ret": "u32",
               "setup": [_set(0x237F494 + g * 0x160C, bytes([rnd.choice([0xFF] + list(range(13)))]))]}
    for _ in range(128):
        g = rnd.randrange(4)
        s = rnd.randrange(13)
        yield {"name": "f413ee0", "args": [g, s], "ret": "void"}
    for _ in range(128):
        g = rnd.randrange(4)
        yield {"name": "f416270", "args": [g, rnd.choice([0x13, 0x14, 0x1A, 0x1B, 0x1D, 0x10])], "ret": "u32"}
    for _ in range(16):
        yield {"name": "f417e30", "args": [], "ret": "void",
               "setup": [_set(0x534E80, struct.pack("<I", rnd.randrange(4)))]}
