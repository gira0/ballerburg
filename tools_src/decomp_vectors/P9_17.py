"""Vectors of P9.17 (0x492470-0x499270): made-up inputs for the leaf procedures (no calls out of the module).

Read by tools_src/decomp_check.py P9.17. Memory the vectors touch is in tracker/decomp/P9.17.json "ranges".
Scratch records (parameter records, control records, grid cells) are at SCR, inside the ranges.
Only the 16 leaves have vectors; the others are L1 (their callees are other modules or blocked bodies).
"""
import random
import struct

SCR = 0x2680000
STUBS = {}


def _u32(v):
    return struct.pack("<I", v & 0xFFFFFFFF)


def cases(m):
    rnd = random.Random(20261227)
    P, C, E, F = SCR, SCR + 0x40, SCR + 0x80, SCR + 0xC0
    # 0x492470 drop list scroll down: one step while the top line is below total minus visible
    for total, count, visible, step, offset, idx in (
            (10, 0, 2, 100, 5, 0), (10, 7, 2, 100, 5, 0), (10, 8, 2, 100, 5, 0), (10, 9, 2, 7, 0, 0),
            (3, 0, 3, 50, 9, 0), (5, 1, 1, 33, 11, 0), (12, 4, 3, 1, 2, 0)):
        rec = (_u32(0) * 11)
        setup = [
            (P, bytes(0x2c) + _u32(idx)),
            (0x2219728 + 4 * idx, _u32(C)),
            (C, bytes(0x24) + _u32(E)),
            (E, _u32(0) * 4 + _u32(total) + _u32(count) + _u32(step) + _u32(visible) + _u32(F) + _u32(0)
             + _u32(0) + _u32(0) + _u32(offset)),
            (F, bytes(0x14) + _u32(0)),
        ]
        yield {"name": "f492470", "args": [P], "ret": "u32", "setup": setup,
               "label": "scroll down total %d count %d" % (total, count)}
    # 0x497830..0x497880 selection_set_0..5: store the index, whatever was there before
    for k, name in enumerate(("f497830", "f497840", "f497850", "f497860", "f497870", "f497880")):
        yield {"name": name, "args": [], "ret": "u32",
               "setup": [(0x2219700, _u32(rnd.getrandbits(32)))], "label": "selection %d" % k}
    # 0x4984e0 / 0x498510 picture number down and up (byte, wrap at 0 and 15)
    for v in (0, 1, 7, 14, 15):
        yield {"name": "f4984e0", "args": [], "ret": "u32", "setup": [(0x22196EC, bytes([v]))], "label": "picture down %d" % v}
        yield {"name": "f498510", "args": [], "ret": "u32", "setup": [(0x22196EC, bytes([v]))], "label": "picture up %d" % v}
    # 0x498890 / 0x498930 list scroll back and on: six controls get the handlers of the new lines
    for top, frac, limit in ((3, 0.5, 20), (0, 0.5, 20), (5, 0.1, 20), (8, 0.9, 12), (1, 0.9, 12)):
        recs = [SCR + 0x100 + 0x80 * i for i in range(6)]
        setup = [(0x2219708, _u32(top)), (0x2219714, struct.pack("<f", frac)),
                 (0x23A383A, bytes([limit]))]
        for i in range(6):
            setup.append((0x2219680 + 4 * i, _u32(recs[i])))
            setup.append((recs[i], bytes(0x50)))
        yield {"name": "f498890", "args": [], "ret": "u32", "setup": setup, "label": "list back %d" % top}
        yield {"name": "f498930", "args": [], "ret": "u32", "setup": setup, "label": "list on %d" % top}
    # 0x4989e0 .. 0x498ba0 highlight grid: page and place wrap and step
    for page, place, pages, per, limit in ((0, 0, 4, 4, 13), (3, 2, 4, 4, 13), (1, 3, 3, 5, 12),
                                             (2, 0, 4, 3, 9), (0, 1, 2, 6, 16)):
        setup = [(0x2219734, bytes([page & 0xFF])), (0x2219730, bytes([place & 0xFF])),
                 (0x52BBEC, bytes([per])), (0x52BBF0, bytes([pages])),
                 (0x52BBB8, struct.pack("<H", limit)), (0x239BD71, bytes([0]))]
        for name in ("f4989e0", "f498a80", "f498b00", "f498ba0"):
            yield {"name": name, "args": [], "ret": "void", "setup": setup,
                   "label": "grid %s page %d place %d" % (name, page, place)}
    # 0x499270 empty procedure
    yield {"name": "f499270", "args": [], "ret": "void", "label": "empty"}


if __name__ == "__main__":
    import json
    import os
    import sys
    if "--selfcheck" in sys.argv:
        here = os.path.dirname(os.path.abspath(__file__))
        ranges = []
        for item in json.load(open(os.path.join(here, "..", "..", "tracker", "decomp", "P9.17.json")))["ranges"]:
            a, n = item.split("+")
            ranges.append((int(a, 16), int(n, 16)))

        def inside(addr, size):
            return any(a <= addr and addr + size <= a + n for a, n in ranges)

        vs = list(cases(None))
        names = sorted({v["name"] for v in vs})
        assert len(vs) == 54, len(vs)
        assert len(names) == 16, len(names)
        for v in vs:
            assert all(v["name"] in names for _ in [0])
            for addr, data in v.get("setup", []):
                assert inside(addr, len(data)), (v["label"], hex(addr), len(data))
        print(json.dumps({"vectors": len(vs), "functions": len(names), "setup_inside_ranges": True}))
        sys.exit(0)
