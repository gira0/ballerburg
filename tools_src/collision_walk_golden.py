#!/usr/bin/env python3
"""P8.3ab: counts of the captured collision-walk vectors (tools_src/golden/collision_walk.json). --selfcheck asserts them."""
import collections
import json
import os
import sys

PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "golden", "collision_walk.json")


def selfcheck():
    d = json.load(open(PATH))
    kind = collections.Counter("none" if r[7] == 0 else "terrain" if r[7] == 0x10000000 else "object" for r in d["rows"])
    assert all(len(r) == len(d["columns"]) == 11 for r in d["rows"])
    assert (d["captured_calls"], kind["terrain"], kind["object"]) == (6244, 131, 8), kind
    for r in d["rows"]:                       # every hit point lies on the step, within one unit of rounding
        if r[7]:
            assert all(min(a, b) - 1 <= h <= max(a, b) + 1 for a, b, h in zip(r[1:4], r[4:7], r[8:11])), r
    print("selfcheck ok: %d rows, %s" % (len(d["rows"]), dict(kind)))


if __name__ == "__main__":
    selfcheck() if "--selfcheck" in sys.argv else sys.exit(__doc__)
