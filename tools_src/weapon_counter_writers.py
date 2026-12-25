#!/usr/bin/env python3
"""P4.14c: the instructions that write the two weapon counters, checked against the local EXE.

  python3 -I tools_src/weapon_counter_writers.py --selfcheck
The list comes from hardware write watches in a live match (notes/P4.14c-weapon-counters-live.md).
"""
import os
import sys

EXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extracted", "exe", "Ballerburg.exe")
# address of the instruction, its bytes (the address operand is 0x237f495 or 0x237f496), what it does
WRITERS = ((0x40689F, "fe048596f43702", "496 += 1, order placed"),
           (0x413FE2, "889096f43702", "496 -= 1, weapon enters the grid"),
           (0x414003, "889095f43702", "495 += 1, weapon enters the grid"),
           (0x413EA2, "888195f43702", "495 -= 1, weapon lost"))


def selfcheck():
    with open(EXE, "rb") as f:
        d = f.read()
    for va, want, what in WRITERS:
        assert d[va - 0x400000:][:len(want) // 2].hex() == want, (hex(va), what)
    assert d[0x413E97 - 0x400000:][:2] == b"\x2c\x01", "sub al,1 before the loss store"
    assert d[0x413FF7 - 0x400000:][:3] == b"\x80\xc2\x01", "add dl,1 before the gain store"
    print("weapon_counter_writers selfcheck: ok (%d stores)" % len(WRITERS))


if __name__ == "__main__":
    selfcheck() if "--selfcheck" in sys.argv else sys.exit(__doc__)
