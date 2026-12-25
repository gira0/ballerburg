#!/usr/bin/env python3
"""Run the weapon-removed counter decrement of FUN_004077d0 on a made-up record (P4.14b).

  python3 -I tools_src/weapon_removed_counter.py [EXE]              print the cases
  python3 -I tools_src/weapon_removed_counter.py --selfcheck [EXE]  assert them (needs: pip install unicorn)

The removal function walks the record list at 0x23a4300 (stride 0x40, head index at 0x51849c) and, for each record
that matches the mask arguments, decrements WEAPON_REMOVED (0x237f495 + p*0x160c) when the record state is 1 and the
type is not 0x35 (type 0x35 clears 0x237f4a7 instead). Then it calls the record remover 0x407750, which is run as
it is in the EXE. Nothing is embedded from the game; the record is made up in emulator memory.

The start value of the counter is 0 by the reset at 0x4129e6 (static, see notes/P4.14b-weapon-counters-emulated.md).
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from support_transfer import Exe, Machine  # noqa: E402

REMOVED = 0x237F495  # player 0; player stride 0x160c
FLAG35 = 0x237F4A7
HEAD = 0x51849C
REC = 0x23A4300
DECREMENT_SITE = 0x4078BD
DECREMENT_BYTES = bytes.fromhex("fe0c8595f43702")  # dec byte [eax*4+0x237f495]

# name, start value of the counter, record state, record type, expected counter after, expected 0x237f4a7 after
CASES = [
    ("placed weapon removed", 3, 1, 0x22, 2, 1),
    ("start 0, placed removed", 0, 1, 0x22, 0xFF, 1),
    ("state 0 record", 3, 0, 0x22, 3, 1),
    ("type 0x35 transporter", 3, 1, 0x35, 3, 0),
]


def run(exe, start, state, rtype):
    m = Machine(exe)
    m.put("H", HEAD, 0)
    m.put("B", REMOVED, start)
    m.put("B", FLAG35, 1)  # set, so the type 0x35 clear is visible
    rec = REC  # index 0
    m.put("B", rec + 0x0C, state)
    m.put("B", rec + 0x0E, 1)      # mask byte, matched by a5 = 1 and a4 = 1
    m.put("B", rec + 0x0F, 0)      # second mask byte, matched by a7 = 0 and a6 = 0
    m.put("h", rec + 0x12, -1)     # next index: end of list
    m.put("H", rec + 0x14, rtype)  # type
    m.put("h", rec + 0x1C, 0)      # player 0
    # args: a1, a2, a3, a4 (mask value), a5 (mask), a6, a7
    m.call(0x4077D0, 0, 0, 0, 1, 1, 0, 0)
    return m.get("B", REMOVED), m.get("B", FLAG35)


def main(argv):
    check = "--selfcheck" in argv
    paths = [a for a in argv if not a.startswith("--")]
    here = os.path.dirname(os.path.abspath(__file__))
    exe = Exe(paths[0] if paths else os.path.join(here, "..", "extracted", "exe", "Ballerburg.exe"))
    assert exe.read(DECREMENT_SITE, len(DECREMENT_BYTES)) == DECREMENT_BYTES
    print("ok   0x4078bd is the byte decrement of 0x237f495")
    try:
        import unicorn  # noqa: F401
    except ImportError:
        print("emulation SKIPPED: unicorn is not installed")
        return 0
    for name, start, state, rtype, want_cnt, want_flag in CASES:
        cnt, flag = run(exe, start, state, rtype)
        print("%-26s counter %d -> %d, flag 0x237f4a7 %d" % (name, start, cnt, flag))
        if check:
            assert (cnt, flag) == (want_cnt, want_flag), (name, cnt, flag)
    if check:
        print("selfcheck ok: 1 static fact, %d emulated removals" % len(CASES))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
