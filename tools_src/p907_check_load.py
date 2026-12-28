#!/usr/bin/env python3
"""0x431ae0 (loading of the battle view): the calls of the C, with their arguments, and every global and node
equal those of the original.

  python3 -I tools_src/p907_check_load.py --selfcheck

The renderer, archive and string calls are stubs; the random numbers come from the stub too.
Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

M = 0xffffffff
NODES = 0x2600000
def node(k, v, r, w): return NODES + 0x400 * (k % 0x200)
def rnd(k, v, r, w): return (k * 2654435761 + SEED) & M
def arc_open(k, v, r, w): return 0 if (v[1] + SEED) % 3 == 0 else 0x1234
def arc_read(k, v, r, w):
    w(v[1], random.Random(SEED + v[2]).getrandbits(8 * v[2]).to_bytes(v[2], 'little'))
SKDN = 0x2591000
CALLEES = {0x49f560: (0, None), SKDN: (1, None), 0x49e9a0: (0, None), 0x4ac572: (2, arc_open),
           0x4ac56c: (3, arc_read), 0x4ac566: (1, None), 0x406720: (0, None), 0x4a1df0: (0, node),
           0x4a2680: (1, None), 0x4a2560: (1, None), 0x4a94d0: (0, None), 0x4aa7d0: (1, None, None, 4),
           0x4aacc0: (1, None, None, 4), 0x4a2160: (3, rnd), 0x4d2f8d: (1, None, None, 4), 0x4a2110: (4, node),
           0x4a1a00: (1, rnd), 0x411ee0: (1, None), 0x411ef0: (0, rnd), 0x4a1c90: (6, node),
           0x4a2250: (1, None), 0x4a1c10: (7, None), 0x4d2e04: (0, None)}
SEED = 0

class Check(cc.Check):
    def _ret(self, log, ad, args, read, write):
        if ad == 0x4ac56c and (args[1] >= 0x3000000 or args[1] == 0x26ffd00):     # Gradients.raw: a stack buffer
            log.append((ad, args[0], args[2])); arc_read(len(log), args, read, write); return 0
        if ad == 0x4d2f8d:                     # the CString is a local: ECX there, NAMEOBJ in the C
            log.append((ad, args[0]))
            obj = self.u.reg_read(self.X.UC_X86_REG_ECX) if log is self.olog else 0x26ffcf0
            write(obj, struct.pack('<I', args[0])); return 0
        return super()._ret(log, ad, args, read, write)

RANGES = [(0x2173000, 0x1000), (0x2188000, 0xc000), (0x218e000, 0x2000), (0x2191000, 0x2000),
          (0x21d6000, 0x12000), (0x21e7000, 0x1000), (0x221d000, 0x4000), (0x2378000, 0x1000),
          (0x2385000, 0x1000), (NODES, 0x80000), (0x518000, 0x1000), (0x51d000, 0x1000), (0x520000, 0x3000), (0x52d000, 0x1000),
          (0x537000, 0x1000), (0x560000, 0x2000), (0x571000, 0x2000), (0x4ed000, 0x1000)]
RANGES = [x for x in RANGES if x[1]]
protos = ''.join('uint32_t f%x();\n' % a for a in CALLEES if a != SKDN)
text = cc.block("P9.07", 0x431ae0)
prelude = protos + '''#include <math.h>
#include <string.h>
#define imp_SKDN_Init f2591000
uint32_t f2591000();
#define arc_CreateFile f4ac572
#define arc_Read f4ac56c
#define arc_ReleaseFile f4ac566
#define ROWS 0x26ffd00u
#define NAMEOBJ 0x26ffcf0u
#define MI16(a) (*(int16_t *)(arena + (a)))'''
chk = Check('P9.07', text, CALLEES, RANGES, this=(0x4aa7d0, 0x4aacc0, 0x4d2f8d, 0x4d2e04), prelude=prelude)
chk.m.MOST = 10**9

def case(n):
    global SEED
    r = random.Random(n); chk.reset(); u = chk.u; w = chk.w; SEED = r.getrandbits(32)
    for lo, size in ((0x2188000, 0xc000), (0x21d6000, 0x12000), (0x221d000, 0x4000), (NODES, 0x80000)):
        u.mem_write(lo, r.getrandbits(8 * size).to_bytes(size, 'little'))
    for i in range(0x200):                     # +0x110 of a node points to a dword the set-up writes
        w(NODES + 0x400 * i + 0x110, 'I', NODES + 0x400 * i + 0x300)
    w(0x4ed7f0, 'I', SKDN)
    w(0x518e30, 'I', r.choice([0x10, 0x20]))
    names = struct.unpack('<60I', bytes(u.mem_read(0x51d5c8, 240)))
    u.mem_write(0x21e71ec, bytes(u.mem_read(names[r.randrange(60)], 64)).split(b'\0')[0] + b'\0')
    return chk.run(0x431ae0, (), ret_mask=M), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x431ae0', 20, case))
