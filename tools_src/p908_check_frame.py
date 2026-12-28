#!/usr/bin/env python3
"""0x43d1c0 (one menu frame): the calls with their arguments, the screen bytes, the state records and the built
file names of the C equal those of the original over every screen and mode.

  python3 -I tools_src/p908_check_frame.py --selfcheck

The page and renderer calls are stubs. Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

M = 0xffffffff
NODES = 0x2600000
SLEEP = 0x2590000
RET = {}
def val(k, a, r, w): return 0x1234
NONE = (0, None)
CALLEES = {SLEEP: (1, None, None, 4), 0x4a2720: (0, lambda k, a, r, w: RET['shown']),
           0x49e8f0: (0, lambda k, a, r, w: RET['ready']),
           0x4a2510: (6, None), 0x4a2500: (1, None), 0x4a1e40: (6, None), 0x4a2580: (1, None), 0x4a23d0: (1, None),
           0x4a1fb0: (1, None), 0x4d0315: (3, None), 0x4a2100: (2, val), 0x4d2e04: (0, None), 0x4a23b0: (1, None),
           0x4a1f50: (4, None), 0x4a2730: (0, None), 0x4a2620: (0, None), 0x4a1f80: (1, None)}
for ad in (0x438f80, 0x497cf0, 0x473bf0, 0x47ada0, 0x472cf0, 0x48b8e0, 0x48c1b0, 0x48b530, 0x48b620, 0x48c910,
           0x48cc30, 0x48db40, 0x48dfc0, 0x48ec70, 0x490e00, 0x4889e0, 0x49b2e0, 0x49a300, 0x49d4d0, 0x49e880,
           0x49d530, 0x46baa0, 0x471af0, 0x498cc0, 0x49aff0, 0x49b060, 0x471c20, 0x45a330):
    CALLEES[ad] = (1, None) if ad == 0x498cc0 else (0, None)
THIS = (0x4d2e04,)

class Check(cc.Check):
    def _ret(self, log, ad, args, read, write):
        if ad == 0x4d0315:          # the CString is on the stack there: log format and the text of the argument
            a = args[2]
            text = read(a, 14) if args[1] == 0x529560 else a
            log.append((ad, args[1], text if isinstance(text, int) else int.from_bytes(text, 'little')))
            write(args[0], struct.pack('<I', 0x2500000)); return 0
        return super()._ret(log, ad, args, read, write)

RANGES = [(0x2378000, 0x1000), (0x2384000, 0x2000), (0x218f000, 0x1000), (0x2191000, 0x2000), (0x21e7000, 0x1000),
          (0x2219000, 0x3000), (0x221d000, 0x1000), (0x2399000, 0x1000), (0x239b000, 0x3000), (0x23a3000, 0x1000),
          (0x4ed000, 0x1000), (0x518000, 0x1000), (0x51a000, 0x1000), (0x529000, 0x3000), (0x52d000, 0x1000), (0x52f000, 0x1000),
          (0x534000, 0x3000), (0x53b000, 0x1000), (NODES, 0x2000)]
protos = ''.join('uint32_t f%x();\n' % a for a in CALLEES if a != SLEEP) + '#define host_Sleep f%x\nuint32_t f%x();\n' % (SLEEP, SLEEP)
protos += '#define f4d0315(o, f, a) f4d0315((uint32_t)((uint8_t *)(o) - arena), f, a)\n'
text = cc.block('P9.08', 0x43d1c0, until='/* 0x43e050')
chk = Check('P9.08', text, CALLEES, RANGES, this=THIS,
            prelude=protos + '#define MI16(a) (*(int16_t *)(arena + (a)))\nvoid *memset(void*,int,unsigned long);')

def case(n):
    r = random.Random(n); chk.reset(); u = chk.u; w = chk.w
    def fill(lo, size): u.mem_write(lo, r.getrandbits(8 * size).to_bytes(size, 'little'))
    w(0x4ed408, 'I', SLEEP)
    RET['shown'] = int(r.random() < 0.95); RET['ready'] = r.randrange(2)
    for lo, size in ((0x2219000, 0x3000), (0x239bd00, 0x200), (0x2399c00, 0x200), (NODES, 0x2000)):
        fill(lo, size)
    w(0x51a62c, 'I', int(r.random() < 0.95))
    w(0x239b377, 'B', r.choice([9, 0x13, 0x14, 8, 0xf, 0, 1, 2]))
    w(0x239bd74, 'B', r.choice([0, 0, 1, 2, 3, 4, 5, 6]))
    w(0x218fe48, 'BBB', r.randrange(49), r.choice([0xff, r.randrange(49)]), r.choice([0, 100, 101, 102, 103, 104, 1]))
    w(0x2191e88, 'I', int(r.random() < 0.05)); w(0x2191e8c, 'I', r.choice([0, 0, 0, 1, 2]))
    w(0x21e7154, 'I', r.randrange(3)); w(0x21e7158, 'f', r.choice([0.0, 0.3, 0.49, 0.6]))
    w(0x53be6c, 'f', r.choice([0.01, 0.2])); w(0x52f07c, 'I', r.choice([9, 10]))
    w(0x2378c7c, 'I', r.randrange(3)); w(0x221d38c, 'I', r.choice([0, 0, 1]))
    w(0x221d384, 'I', r.randrange(3))
    for k in range(3):
        w(0x2219b8c + k * 0x48, 'I', r.choice([1, 0]))
        w(0x2219bd0 + k * 0x48, 'I', r.choice([3, 3, 3, 1]))
        w(0x2219bdc + k * 0x48, 'B', r.choice([0xff, 0, 1]))
        w(0x2219bdf + k * 0x48, 'B', r.choice([0xff, 0xff, 0xff, 2]))
    w(0x52dcb4, 'I', NODES)
    w(NODES + 1, 'B', r.randrange(2))
    for off, to in ((0x18, NODES + 0x100), (0x1c, NODES + 0x200)):
        w(NODES + off, 'I', to); w(to + 4, 'I', r.choice([0, 3, 3, 5]))
    w(0x534e90, 'BB', r.randrange(2), r.randrange(2))
    w(0x2399d40, 'b', r.randrange(4))
    for k in range(4): w(0x2399dfc + k, 'B', r.choice([0, 3, 100, 104]))
    w(0x23a383f, 'B', r.randrange(4)); w(0x239bd71, 'B', r.randrange(8))
    for k in range(8):
        w(0x239bda0 + 2 * k, 'h', r.randrange(8)); w(0x239bd80 + k, 'b', r.randrange(8))
    for k in range(16):
        w(0x52afba + 2 * k, 'h', r.randrange(16))
    for k in range(16):
        w(0x52b238 + k, 'B', r.choice([0x21, r.randrange(1, 17)]))
    for k in range(16):
        w(0x52aac2 + 4 * k, 'B', r.randrange(4))
    for k in range(4):
        if struct.unpack('<B', u.mem_read(0x2399dfc + k, 1))[0] > 10: w(0x2399dfc + k, 'B', r.randrange(10))
    w(0x2219b30, 'I', r.choice([0, 0, NODES + 0x300])); w(NODES + 0x32c, 'I', r.choice([3000, 1]))
    w(0x219210c, 'I', r.choice([0, 0x1111])); w(0x2192108, 'I', r.choice([0, 0x2222]))
    w(0x518e30, 'I', r.choice([0x10, 0x20]))
    level = r.choice([0xff, 0, 1, 128, 254, 300])
    return chk.run(0x43d1c0, (level,), ret_mask=M), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x43d1c0', 20000, case))
