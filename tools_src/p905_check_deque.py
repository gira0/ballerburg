#!/usr/bin/env python3
"""0x42e100 (empty the typed-text byte queue): the calls of the game's free (0x4d2b68) and the queue memory of
the C equal those of the original on random queues of several 0x1000-byte blocks.

  python3 -I tools_src/p905_check_deque.py --selfcheck

The deque helpers run as their C from P9.06 on one side and as the original code on the other. No game bytes are
printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, random
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
sys.path.insert(0, R + 'tools_src')
import p9_callcheck as cc

Q, MAP, HEAP, BLOCK = 0x53c3d0, 0x25f0000, 0x2600000, 0x1000

def text():
    src = open(R + 'decomp/P9.06/P9_06.c').read()
    types = src[src.index('/* ---- iterator of the byte deque'):src.index('/* ============================================================ matcher messages')]
    deque = src[src.index('/* ============================================================ byte deque'):
                src.index('/* ============================================================ static initialisers')]
    return types + deque + cc.block('P9.05', 0x42d880) + '\n' + cc.block('P9.05', 0x42e100)

def main():
    prelude = ('#define BLOCK 0x1000u\nextern uint32_t f4d2b3f(uint32_t);\nextern void f4d2b68(uint32_t);\n'
               '#include "%sdecomp/P9.06/protos.h"\n' % R)
    chk = cc.Check('P9.05', text(), {0x4d2b3f: (1, None), 0x4d2b68: (1, None)},
                   [(Q, 0x40), (MAP, 0x100), (HEAP, 6 * BLOCK)], prelude=prelude)
    seen = {'empty': 0, 'one block': 0, 'more blocks': 0}

    def case(n):
        rng = random.Random(n)
        chk.reset()
        start = rng.choice([0, 1, BLOCK - 1, rng.randrange(BLOCK)])
        count = rng.choice([0, 1, BLOCK - start, rng.randrange(1, 40), rng.randrange(1, 4 * BLOCK)])
        for b in range(6):
            chk.w(HEAP + b * BLOCK, '%dB' % BLOCK, *rng.randbytes(BLOCK))
            chk.w(MAP + 4 + 4 * b, 'I', HEAP + b * BLOCK)
        if count:
            end = start + count                      # offset of the byte after the last one
            last = (end - 1) // BLOCK
            lb = HEAP + last * BLOCK
            chk.w(Q + 4, '4I', HEAP, HEAP + BLOCK, HEAP + start, MAP + 4)
            chk.w(Q + 0x14, '4I', lb, lb + BLOCK, HEAP + end, MAP + 4 + 4 * last)
            chk.w(Q + 0x24, '3I', MAP, 16, count)
            seen['one block' if last == 0 else 'more blocks'] += 1
        else:
            seen['empty'] += 1
        res = chk.run(0x42e100, [])
        if res is None and count:
            left = int.from_bytes(bytes(chk.u.mem_read(Q + 0x2c, 4)), 'little')
            if left:
                res = 'queue not empty: %d left' % left
        return res, chk

    rc = cc.report('0x42e100', 200, case, max_skip=0)
    print('queues:', seen)
    return rc

if __name__ == '__main__':
    sys.exit(main())
