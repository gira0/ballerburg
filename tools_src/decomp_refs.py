#!/usr/bin/env python3
"""List the data addresses a module's functions touch, as suggested snapshot ranges for its L2 vectors.

Game-derived input (extracted_out/decomp/functions/); prints addresses only. Suggestions, not proof: Ghidra
names a data address where the code starts reading, not how far it reads. A worker must widen each range to
the table size from the explanation (notes/P1.18*) before the vectors trust it. The known gap of the pilot
was a read beyond the first 0x100 bytes of a table.

  python3 -I tools_src/decomp_refs.py P9.03              # print the suggested ranges
  python3 -I tools_src/decomp_refs.py P9.03 --write      # store them as "ranges" ("0xSTART+0xLEN" per line) in tracker/decomp/P9.03.json
  python3 -I tools_src/decomp_refs.py --selfcheck

A module keeps its snapshot ranges in one place: the "ranges" key of its own tracker/decomp/P9.NN.json
(owned by the module's PR, as its function list). The module's vectors use only those ranges.
"""
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import decomp_skeleton as ds  # noqa: E402

DATA_MIN = 0x200000
CODE = (0x400000, 0x4c0000)   # the EXE text section (approximate): code addresses are not data
GAP = 0x40
WIDTH = 4
REF = re.compile(r"\b(?:DAT_0*|0x0*)([0-9a-f]{6,8})\b")


def references(module):
    found = set()
    for addr in ds.load_module(module):
        text = ds.read_function(addr)
        if text is None:
            raise SystemExit("missing dump file for " + addr)
        for m in REF.finditer(text):
            value = int(m.group(1), 16)
            if DATA_MIN <= value < ds.ARENA_SIZE and not CODE[0] <= value < CODE[1]:
                found.add(value)
    return sorted(found)


def ranges(addresses):
    out = []
    for a in addresses:
        if out and a - (out[-1][0] + out[-1][1]) <= GAP:
            start, length = out[-1]
            out[-1] = (start, max(length, a + WIDTH - start))
        else:
            out.append((a, WIDTH))
    return out


def write(module, rs):
    path = os.path.join(ds.TRACKER, module + ".json")
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    data["ranges"] = ["0x%07x+0x%x" % (s, n) for s, n in rs]
    with open(path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1)
        f.write("\n")
    return path


def selfcheck():
    rs = ranges([0x2378c00, 0x2378c04, 0x2378c08, 0x2380000])
    assert rs == [(0x2378c00, 0xc), (0x2380000, 4)], rs
    total = 0
    for module in ds.all_modules():
        total += len(references(module))
    assert total > 0
    print("decomp_refs selfcheck OK: modules %d, data references %d" % (len(ds.all_modules()), total))


if __name__ == "__main__":
    argv = sys.argv[1:]
    if "--selfcheck" in argv:
        selfcheck()
    else:
        mods = [a for a in argv if re.match(r"^P9\.\d\d$", a)]
        if len(mods) != 1:
            raise SystemExit(__doc__)
        rs = ranges(references(mods[0]))
        if "--write" in argv:
            print("wrote", write(mods[0], rs))
        else:
            for s, n in rs:
                print("(0x%07x, 0x%x)" % (s, n))
