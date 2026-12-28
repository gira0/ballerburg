#!/usr/bin/env python3
"""0x43f790 (spawning the particles of an effect record): the calls of the C, with their arguments, and the
pools it fills equal those of the original, for every record kind and type.

  python3 -I tools_src/p908_check_effects.py --selfcheck

The random numbers, pool allocators and renderer calls are stubs. Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

M = 0xffffffff
NODES = 0x2600000
SEED = 0
def rnd(k, v, r, w):
    x = (k * 2654435761 + SEED) & M
    return x if SEED & 1 else x & 0x7fff
def slot(k, v, r, w): return M if (k + SEED) % 11 == 0 else (k * 7 + SEED) % 0x40
def node(k, v, r, w): return NODES + 0x200 * (k % 0x100)
CALLEES = {0x411ef0: (0, rnd), 0x49f950: (0, slot), 0x49f980: (1, None), 0x49fa50: (0, slot),
           0x49fa90: (1, None), 0x4a1c10: (7, None), 0x4a1d80: (1, node)}
RANGES = [(0x218e000, 0x2000), (0x2192000, 0x1000), (0x2227000, 0x6000), (0x2378000, 0x1000),
          (0x237f000, 0x6000), (0x2399000, 0x3000), (0x23a4000, 0x2000), (NODES, 0x20000),
          (0x51a000, 0x1000), (0x535000, 0x1000), (0x4ed000, 0x2000)]
text = cc.block('P9.08', 0x43f790)
prelude = ''.join('uint32_t f%x();\n' % a for a in CALLEES) + '#include <math.h>\n#include <string.h>'
chk = cc.Check('P9.08', text, CALLEES, RANGES, prelude=prelude)
chk.m.MOST = 10**8
# The emulator's FPATAN is only good to about 1e-8, which shows in the last bit of the stored angles. After
# each call of the CRT acos (0x4b9560) its result is replaced by the accurate one, as a real x87 computes it.
ARG = [0.0]
def st0_index(uc):
    from unicorn import x86_const as X
    return X.UC_X86_REG_FP0 + ((uc.reg_read(X.UC_X86_REG_FPSW) >> 11) & 7)
def acos_in(uc, a, s, _):
    m, e = uc.reg_read(st0_index(uc))
    ARG[0] = math.ldexp(m, (e & 0x7fff) - 16383 - 63) * (-1 if e & 0x8000 else 1)
def acos_out(uc, a, s, _):
    m, e = math.frexp(math.acos(ARG[0]))
    uc.reg_write(st0_index(uc), (int(math.ldexp(m, 64)), e - 1 + 16383) if m else (0, 0))
for at, fn in ((0x4b9560, acos_in), (0x43fa45, acos_out), (0x43fa77, acos_out), (0x43fa92, acos_out)):
    chk.u.hook_add(chk.unicorn.UC_HOOK_CODE, fn, begin=at, end=at)
FLAGS = (0x10000000, 0x20000000, 0x40000000, 0x01000000, 0x02000000, 0x04000000, 0x08000000, 0x80000000)

def case(n):
    global SEED
    r = random.Random(n); chk.reset(); u = chk.u; w = chk.w; SEED = r.getrandbits(32)
    from unicorn import x86_const as X       # an empty x87 stack for every case
    u.reg_write(X.UC_X86_REG_FPCW, 0x27f); u.reg_write(X.UC_X86_REG_FPSW, 0); u.reg_write(X.UC_X86_REG_FPTAG, 0xffff)
    for lo, size in ((0x2227000, 0x6000), (0x237f000, 0x6000), (NODES, 0x20000)):
        u.mem_write(lo, r.getrandbits(8 * size).to_bytes(size, 'little'))
    index = r.randrange(8)
    kind = r.choice([0xffffffff, 0xfffffffe, r.choice(FLAGS) | r.getrandbits(4), r.choice(FLAGS), 1, 0,
                     r.getrandbits(32)])
    pos = [r.randrange(-3000, 3000) for _ in range(3)]
    w(0x23a4314 + 64 * index, 'hHIhhh', r.randrange(0, 26), 0, kind, *pos)
    for c in range(6):                        # castle middles, sometimes around the record
        base = 0x237f47a + 0x160c * c
        if r.randrange(2):
            w(base, 'hhhhh', *[r.randrange(-3000, 3000) for _ in range(5)])
        else:
            w(base, 'hhhhh', pos[0] + r.randrange(-200, 200), pos[1], pos[1], pos[2], pos[2])
    w(0x2378c77, 'b', r.randrange(6))
    for c in range(6): w(0x2399880 + 0x144 * c, 'B', r.choice([0, 0x14, 0x15, 0x1a, 0x1b]))
    for a in (0x222b254, 0x218efe4, 0x218effc, 0x218f000, 0x219200c): w(a, 'I', NODES + 0x1000 * r.randrange(1, 16))
    w(0x2378c54, 'I', r.getrandbits(20))
    return chk.run(0x43f790, (index,), ret_mask=M), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x43f790', 6000, case))
