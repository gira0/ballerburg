"""Vectors of P9.24 (0x4a3b40-0x4a8c10): made-up inputs for the sound state and the candidate table.

Read by tools_src/decomp_check.py P9.24. Memory the vectors touch is in tracker/decomp/P9.24.json "ranges".
Only three functions of this module call nothing outside it, so only they have vectors and can reach L2:
0x4a3f20 (state reset), 0x4a4d90 (nothing), 0x4a7ae0 (voice request). The others call the Miles library (lib_*),
the archive, or other modules and stay L1.

Candidate table: six 2-byte voice pairs at 0x222b5b4 (entry, followed) and 32 entries of 12 bytes at 0x222b5c0 whose
byte at +0 is the "wanted" flag (0x222b5c4 is the flag of entry 0).
"""
import random

VOICE = 0x222B5B4
FLAG = 0x222B5C4
STUBS = {}


def _voices(rnd):
    setup = []
    for k in range(6):
        setup.append((VOICE + 2 * k, bytes([rnd.choice([0xFF] + list(range(32)))])))
        setup.append((VOICE + 2 * k + 1, bytes([rnd.randrange(256)])))
    for e in range(32):
        setup.append((FLAG + 12 * e, bytes([rnd.randrange(2)])))
    return setup


def cases(m):
    rnd = random.Random(20261227)
    for i in range(4):
        yield {"name": "f4a3f20", "args": [], "ret": "u32", "setup": _voices(rnd), "label": "reset %d" % i}
    for i in range(2):
        yield {"name": "f4a4d90", "args": [], "ret": "void", "setup": [], "label": "nothing %d" % i}
    for i in range(120):
        idx = rnd.randrange(32)
        yield {"name": "f4a7ae0", "args": [idx], "ret": "void", "setup": _voices(rnd),
               "label": "voice %d entry %d" % (i, idx)}


if __name__ == "__main__":
    import json
    import sys
    if "--selfcheck" in sys.argv:
        listed = {int(a, 16) for a in json.load(open("tracker/decomp/P9.24.json"))["functions"]}
        rows = list(cases(None))
        names = {int(r["name"][1:], 16) for r in rows}
        assert names <= listed, sorted(hex(a) for a in names - listed)
        assert names == {0x4A3F20, 0x4A4D90, 0x4A7AE0}, sorted(hex(a) for a in names)
        assert len(rows) == 126, len(rows)
        print("P9_24 vectors selfcheck OK: %d vectors for %d functions" % (len(rows), len(names)))
