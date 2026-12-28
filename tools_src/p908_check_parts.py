#!/usr/bin/env python3
"""0x44af70 (moving parts of a building model): the node calls with their arguments and the node fields of the
C equal those of the original for every type and both values of the shadow flag.

  python3 -I tools_src/p908_check_parts.py --selfcheck

The renderer calls are stubs that hand out fresh records. Needs extracted/exe/Ballerburg.exe."""
import os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

NODES = 0x2600000
def node(k, args, read, write):
    return NODES + 0x200 * k
chk = cc.Check('P9.08', cc.block('P9.08', 0x44af70),
               {0x4a1c90: (6, node), 0x4a1d80: (1, node), 0x4a1c10: (7, node)},
               [(0x221d900, 0x400), (NODES - 0x1000, 0x10000)],
               prelude='uint32_t f4a1c90(uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t);\n'
                       'uint32_t f4a1d80(uint32_t);\n'
                       'uint32_t f4a1c10(uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t);')

def case(n):
    r = random.Random(n)
    chk.reset()
    chk.u.mem_write(0x221d900, r.getrandbits(8 * 0x400).to_bytes(0x400, 'little'))
    chk.u.mem_write(NODES - 0x1000, r.getrandbits(8 * 0x10000).to_bytes(0x10000, 'little'))
    args = (0x21 + n % 22, r.randrange(64), NODES - 0x1000, NODES - 0x800, (n // 22) % 3)
    return chk.run(0x44af70, args), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x44af70', 660, case))
