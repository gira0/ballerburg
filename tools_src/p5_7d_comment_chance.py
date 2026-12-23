#!/usr/bin/env python3
"""Comment chance rule of gate 0x42bc60 (P5.7d), as a table.

Model of the decompiled gate (Ghidra, FUN_0042bc60) and its roll helper FUN_00411ef0.
The gate passes an event id when R < threshold(id, c, b), where
  R = rand15 % 100                       (FUN_00411ef0, 15-bit LCG, then % 100)
  c = DAT_02398520[id]                   (accepted-call counter of this id)
  b = time bucket of (DAT_02378c54 - DAT_0237f3cc) // 0xa0:
      t == 0 -> 0, t in 1..3 -> 1, t in 4..7 -> 2, t >= 8 -> 3
Deterministic rules use threshold 100 (always) or 0 (never), so every rule is "R < T".
Early exits (not modelled here): state 5 with [0x2378c76] > 8, state 6, speech volume 0, flag 0x10.

Usage: python3 -I tools_src/p5_7d_comment_chance.py [--selfcheck] [--table]
No game bytes are read or embedded.
"""
import sys


def bucket(t):
    if t == 0:
        return 0
    if t < 4:
        return 1
    if t < 8:
        return 2
    return 3


def threshold(eid, c, b):
    """Pass when R < threshold. c: counter, b: time bucket 0..3."""
    if eid < 181:  # 0x00..0xb4: no time dependence
        if eid in (3, 6, 9, 13, 17, 20, 24):
            return 100
        if eid in (132, 141, 149, 157):
            return max(0, 100 - 5 * c)
        return 100 if c == 0 else 0
    if b == 0:
        return 0
    if eid in (181, 182):
        return 0
    if 183 <= eid <= 197:
        return 100 // (c + 1)
    if 198 <= eid <= 204:
        return max(0, 100 - 20 * c) if b >= 2 else 0
    if 205 <= eid <= 296:
        return 100 // (c + 1) if b >= 2 else 0
    if 297 <= eid <= 313:
        return (100 if c == 0 else 0) if b == 3 else 0
    if 314 <= eid <= 322:
        return 100 if b == 3 else 0
    if 323 <= eid <= 343:
        return max(0, 100 - 20 * c)
    if 344 <= eid <= 416:
        return 100 // (c + 1)
    if 417 <= eid <= 432:
        return 100
    if 433 <= eid <= 444:
        return 100 // (c + 1)
    if 445 <= eid <= 467:
        return (100 if c == 0 else 0) if b >= 2 else 0
    if 468 <= eid <= 479:
        return 100 // (c + 1) if b >= 2 else 0
    if 480 <= eid <= 498:
        return 100 if b == 3 else 0
    return 0  # 499..: the reader rejects these ids


def selfcheck():
    # Bucket boundaries (ticks / 0xa0).
    assert [bucket(t) for t in (0, 1, 3, 4, 7, 8, 100)] == [0, 1, 1, 2, 2, 3, 3]
    # Spot values, one per rule family.
    assert threshold(3, 5, 0) == 100                 # always
    assert threshold(132, 0, 1) == 100 and threshold(132, 4, 1) == 80
    assert threshold(150, 0, 0) == 100 and threshold(150, 1, 0) == 0  # class <181: c==0 only
    assert threshold(181, 0, 3) == 0                 # never
    assert threshold(190, 1, 1) == 50 and threshold(190, 1, 0) == 0  # 100/(c+1), b!=0
    assert threshold(200, 1, 2) == 80 and threshold(200, 1, 1) == 0  # 100-20c, b>=2
    assert threshold(250, 3, 2) == 25 and threshold(250, 3, 1) == 0 # 100/(c+1), b>=2
    assert threshold(300, 0, 3) == 100 and threshold(300, 0, 2) == 0 # 297-313: c==0 and b==3
    assert threshold(318, 9, 3) == 100                # 314-322: b==3 only
    assert threshold(330, 1, 1) == 80                 # 323-343: 100-20c
    assert threshold(420, 9, 1) == 100                # 417-432: always when b!=0
    assert threshold(450, 0, 2) == 100 and threshold(450, 0, 1) == 0 # 445-467
    assert threshold(470, 1, 2) == 50                 # 468-479: 100/(c+1)
    assert threshold(490, 0, 3) == 100 and threshold(490, 0, 2) == 0 # 480-498: b==3
    assert threshold(499, 0, 3) == 0                  # outside table use
    # Ids (0..498) that always or never pass at c=0, b=3.
    always = [i for i in range(499) if threshold(i, 0, 3) == 100]
    never = [i for i in range(499) if threshold(i, 0, 3) == 0]
    print("selfcheck ok: %d ids always pass at c=0,b=3; %d never" % (len(always), len(never)))


def table():
    for name, c, b in (("c=0 b=3", 0, 3), ("c=1 b=2", 1, 2), ("c=0 b=0", 0, 0)):
        vals = [threshold(i, c, b) for i in range(499)]
        print(name, "ids passing at R<T, nonzero:", sum(1 for v in vals if v))


if __name__ == "__main__":
    if "--selfcheck" in sys.argv:
        selfcheck()
    if "--table" in sys.argv:
        table()
    if not sys.argv[1:]:
        print(__doc__)
