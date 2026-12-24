#!/usr/bin/env python3
"""P8.3bb: the height and flag tables in the running game against the level files.

--selfcheck asserts, for the five captured levels, that the tables built from the extracted files (cpr_extract.py) have the
SHA-256 of the memory at [0x2398518] (0x8000 bytes) and [0x2399870] (0x1000 bytes) after the level load.
"""
import array
import glob
import hashlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# level: (sha256 of heights in memory, sha256 of flags in memory, non-zero flags), first 16 hex digits
CAPTURED = {0: ("dec49e98b7715e96", "2a1fea6f19c0601a", 248), 3: ("d3015cb58df1bcfd", "46750fefbe28ee66", 448),
            5: ("b57783e0c44fc0a5", "b78fb57e6997013d", 340), 8: ("0e8e179528987a0b", "45ca89f8d3950b0d", 610),
            9: ("e0e52b874899aa23", "336b9680537e11dd", 115)}


def entry(level, ext):
    hits = glob.glob(os.path.join(HERE, "..", "extracted_out", "cpr", "Main*", "entries", "*_Level%02d.%s.bin" % (level, ext)))
    if not hits:
        sys.exit("no Level%02d.%s: run tools_src/cpr_extract.py on Main.cpr first" % (level, ext))
    return open(hits[0], "rb").read()


def selfcheck():
    for level, (heights, flags, nonzero) in CAPTURED.items():
        pln, hmm = entry(level, "pln"), entry(level, "hmm")
        assert (len(pln), len(hmm), len(entry(level, "him"))) == (65540, 4096, 6144), level
        neg = array.array("h", [-v for v in array.array("h", pln[4:0x8004])]).tobytes()
        assert hashlib.sha256(neg).hexdigest()[:16] == heights, ("heights", level)
        assert hashlib.sha256(hmm).hexdigest()[:16] == flags, ("flags", level)
        assert sum(1 for b in hmm if b) == nonzero, level
    print("selfcheck ok: heights and flags of levels %s equal the captured memory" % sorted(CAPTURED))


if __name__ == "__main__":
    selfcheck() if "--selfcheck" in sys.argv else sys.exit(__doc__)
