"""L2 vectors of module P9.11 (0x468880-0x477db0). Made-up inputs (seeded); addresses only, no game bytes.

Only the functions whose callees are all written in the module's folder can reach L2 (decomp_check.py).
The vectors below cover the eleven functions that call nothing outside this module. Each vector writes random
bytes over the module's snapshot ranges (tracker/decomp/P9.11.json) and runs the original and the C on them.
"""
import json
import os
import random

SEED = 0x911
HERE = os.path.dirname(os.path.abspath(__file__))
RANGES_JSON = os.path.join(HERE, "..", "..", "tracker", "decomp", "P9.11.json")
STUBS = {}
NO_ARGS = ("f468e20", "f469ab0", "f469da0", "f4723f0", "f473730")
ONE_ARG = ("f472610", "f472c10", "f473140")
TWO_ARG = ("f472c80",)
SELF_ARG = ("f471240", "f471250")


def ranges():
    out = []
    with open(RANGES_JSON) as fh:
        for item in json.load(fh)["ranges"]:
            start, length = item.split("+")
            out.append((int(start, 16), int(length, 16)))
    return out


def cases(m):
    rng = random.Random(SEED)
    rs = ranges()
    for name in NO_ARGS + ONE_ARG + TWO_ARG + SELF_ARG:
        for trial in range(4):
            setup = [(a, rng.randbytes(n)) for a, n in rs]
            if name in NO_ARGS:
                args, ret = [], "void"
            elif name in ONE_ARG:
                args, ret = [rng.randrange(0, 4)], "void"
            elif name in TWO_ARG:
                args, ret = [rng.randrange(0, 4), rng.randrange(0, 4)], "void"
            else:
                args, ret = [0x2191E70], ("void" if name == "f471240" else "u32")
            ecx = args[0] if name in SELF_ARG else None
            yield {"name": "f" + name[1:], "args": args, "ecx": ecx, "ret": ret,
                   "setup": setup, "label": "trial=%d" % trial}
