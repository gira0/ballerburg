"""Vectors of P9.26 (0x4aa7d0-0x4b9fd8): the procedures that call no other module and take no float argument.

Read by tools_src/decomp_check.py P9.26. Memory the vectors touch is in tracker/decomp/P9.26.json "ranges".
The runner passes every argument as a 32-bit integer, so the float-argument procedures (0x4aa8c0, 0x4aae40,
0x4aaeb0) and the procedures that call other modules or the library (0x4aa7d0, 0x4aacc0, 0x4aacb0, 0x4aae20,
0x4aabd0, 0x4aac10, 0x4abb50, 0x4abc00, 0x4abd30, 0x4ac1c0, 0x4ac1f0, 0x4ab4f0, 0x4ab920, 0x4abf20, 0x4ab980,
0x4ab900, 0x4ab940, 0x4ab950, 0x4aabb0, 0x4aaba0, 0x4aabf0, 0x4ac5f0) have no vectors: see the notes.
The object used by the vectors is OBJ (a free part of the arena); globals are the streak colour block,
the flake sine block, the flare table and its flag.
"""
import random
import struct

OBJ = 0x2650000
STUBS = {}


def _u32(v):
    return struct.pack("<I", v & 0xFFFFFFFF)


def _obj(rnd):
    return (OBJ, bytes(rnd.randrange(256) for _ in range(0x80)))


def _cases_base(m):
    rnd = random.Random(20261227)
    # 0x4aa940 streaks_set_colours(self, c0, c1): object +0x50, +0x54 and four globals
    for i in range(40):
        yield {"name": "f4aa940", "ecx": OBJ, "args": [rnd.getrandbits(32), rnd.getrandbits(32)],
               "ret": "void", "setup": [_obj(rnd)], "label": "colours %d" % i}
    # 0x4ab510 / 0x4abd50 / 0x4ac1e0: vtable setters
    for name, vt in (("f4ab510", 0x4EE274), ("f4abd50", 0x4EE288), ("f4ac1e0", 0x4EE290)):
        for i in range(4):
            yield {"name": name, "ecx": OBJ, "args": [], "ret": "void", "setup": [_obj(rnd)],
                   "label": "vtable %x %d" % (vt, i)}
    # 0x4abca0 flare_table_init(self): the table copy runs only while the flag 0x237cec0 is 0
    for i in range(16):
        flag = i & 1
        yield {"name": "f4abca0", "ecx": OBJ, "args": [], "ret": "void",
               "setup": [_obj(rnd), (0x237CEC0, bytes([flag]))], "label": "flag %d #%d" % (flag, i)}
    # 0x4ac0e0 lens_flare_ctor(self): the default quad table runs only while the flag 0x237cfa0 is 0
    for i in range(16):
        flag = i & 1
        yield {"name": "f4ac0e0", "ecx": OBJ, "args": [], "ret": "void",
               "setup": [_obj(rnd), (0x237CFA0, bytes([flag]))], "label": "flag %d #%d" % (flag, i)}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        class _M:  # cases() only reads the machine for the API; the vectors use no emulator state here
            pass
        vs = list(_cases_base(_M()))
        names = [c["name"] for c in vs]
        counts = {n: names.count(n) for n in sorted(set(names))}
        expected = {"f4aa940": 40, "f4ab510": 4, "f4abd50": 4, "f4ac1e0": 4, "f4abca0": 16, "f4ac0e0": 16}
        assert counts == expected, counts
        assert len(vs) == 84 and all(c["ecx"] == OBJ for c in vs)
        assert all(0 <= OBJ and OBJ + 0x80 <= 0x2700000 for _ in [0])
        print("P9_26 vectors selfcheck OK: %d vectors for %d functions" % (len(vs), len(counts)))
    else:
        print(__doc__.strip().splitlines()[0])
FLOAT_OBJ = 0x2650000


# ---- float-argument procedures (the runner passes a float parameter as a float since the cross-module pass) ----
# Inputs are made up: random floats in [-100, 100], small random integers. The kinds string gives one letter
# per C parameter after self: f float, i integer (0..63). self, when present, is the object at FLOAT_OBJ.
FLOAT_SPEC = [("f4aa8c0", True, "fffii", "void"), ("f4aa970", True, "if", "void"), ("f4aae40", True, "ffffi", "void"), ("f4aaeb0", True, "f", "void")]


def _float_cases(m):
    rnd = random.Random(20261227 + 7)
    for name, self_obj, kinds, ret in FLOAT_SPEC:
        for i in range(24):
            args = []
            for k in kinds:
                if k == "f":
                    args.append(struct.unpack("<I", struct.pack("<f", rnd.uniform(-100, 100)))[0])
                else:
                    args.append(rnd.randrange(0, 64))
            case = {"name": name, "args": args, "ret": ret, "label": "%s %d" % (name, i)}
            if self_obj:
                case["ecx"] = FLOAT_OBJ
                case["setup"] = [(FLOAT_OBJ, bytes(rnd.randrange(256) for _ in range(0x80)))]
            yield case


def cases(m):
    yield from _cases_base(m)
    yield from _float_cases(m)
