"""Vectors of P9.15 (0x4873d0-0x4880f0): made-up inputs for the 40 functions of this module (two counters, 38 slot entries).

Read by tools_src/decomp_check.py P9.15. Memory the vectors touch is in tracker/decomp/P9.15.json "ranges".
The 38 slot entries divide the byte k (0..0x12) by the dword divisor at 0x52bbec. The vectors use only nonzero
divisors: a zero divisor makes IDIV raise a divide error in the original (kept, see P9.15 in ballerburg-og).
Entries B (odd addresses) call FUN_00498c30 (other module): they run here but stay at L1 (no L2 without that module).
"""
import random
import struct

DIVISOR, SIGNED_BYTE, COUNT_BYTE, STATE, FLAG = 0x52BBEC, 0x534E9B, 0x2378CA2, 0x534E84, 0x2378C75
STUBS = {}


def _i32(v):
    return struct.pack("<i", v)


def cases(m):
    rnd = random.Random(20261227)
    # 0x4873d0 counter byte: below, at and above the clamp at 10; signed range edges
    for v in (-128, -1, 0, 5, 9, 10, 11, 127):
        yield {"name": "f4873d0", "args": [], "ret": "u32", "setup": [(SIGNED_BYTE, bytes([v & 0xFF]))],
               "label": "counter %d" % v}
    # 0x487400 state reset; the byte at 0x2378ca2 is read and +1 is stored (wraps at 127)
    for v in (-128, -1, 0, 5, 127):
        yield {"name": "f487400", "args": [], "ret": "u32", "setup": [(COUNT_BYTE, bytes([v & 0xFF]))],
               "label": "count byte %d" % v}
    # slot entries: A (even address, ret 0) and B (odd address, ret 1) for each k; divisors of both signs
    divisors = [1, -1, 2, 7, 18, 19, 0x7FFFFFFF, -0x7FFFFFFF, -2]
    divisors += [rnd.choice([1, -1]) * rnd.randint(1, 0x7FFFFFFF) for _ in range(12)]
    entries = ["487440", "487490", "4874f0", "487540", "4875a0", "4875f0", "487650", "4876a0", "487700",
               "487750", "4877b0", "487800", "487860", "4878b0", "487910", "487960", "4879c0", "487a10",
               "487a70", "487ac0", "487b20", "487b70", "487bd0", "487c20", "487c80", "487cd0", "487d30",
               "487d80", "487de0", "487e30", "487e90", "487ee0", "487f40", "487f90", "487ff0", "488040",
               "4880a0", "4880f0"]
    for i, name in enumerate(entries):
        k, is_b = i // 2, i % 2 == 1
        for d in divisors:
            yield {"name": "f" + name, "args": [], "ret": "u32", "setup": [(DIVISOR, _i32(d))],
                   "label": "slot %d divisor %d (%s)" % (k, d, "B" if is_b else "A")}


if __name__ == "__main__":
    import sys
    if "--selfcheck" in sys.argv:
        import json
        listed = {int(a, 16) for a in json.load(open("tracker/decomp/P9.15.json"))["functions"]}
        rows = list(cases(None))
        names = {int(r["name"][1:], 16) for r in rows}
        assert names <= listed, sorted(hex(a) for a in names - listed)
        assert len(names) == 40 and all(r["ret"] == "u32" for r in rows)
        print("P9_15 vectors selfcheck OK: %d vectors for %d functions" % (len(rows), len(names)))
