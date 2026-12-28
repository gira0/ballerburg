#!/usr/bin/env python3
"""0x4889e0 (menu page draw): the calls of the C, with their arguments, and the globals equal those of the
original.

  python3 -I tools_src/p916_check_page.py --selfcheck

The renderer and string calls are stubs. Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

M = 0xffffffff
OBJ = 0x2600000
PAGE = 0x2601000
MPAGE = 0x26ff600
def num(k, v, r, w): return (k * 2654435761 + SEED) % 200
def page(k, v, r, w): return PAGE
SEED = 0
CALLEES = {0x4819d0: (0, page), 0x471240: (0, None), 0x471250: (0, num), 0x4d2e04: (0, None),
           0x4d0315: (3, None), 0x4b8b92: (2, None), 0x4a8ae0: (0, None), 0x492e00: (0, None),
           0x458ae0: (7, None), 0x459cc0: (4, None), 0x482760: (2, None), 0x499c20: (0, None),
           0x4a2500: (1, None), 0x4a1e40: (6, None), 0x4a23b0: (1, None), 0x4a25c0: (8, None),
           0x4a2550: (1, None), 0x4a1f00: (3, None), 0x4a2430: (1, None), 0x4a1f50: (4, None),
           0x4a1fb0: (1, None), 0x4a2100: (2, num), 0x4a25d0: (1, num)}

class Check(cc.Check):
    def _ret(self, log, ad, args, read, write):
        if ad in (0x471240, 0x471250, 0x4d2e04):     # the CString is a local
            log.append((ad,)); return self.callees[ad][1](len(log), args, read, write) if self.callees[ad][1] else 0
        if ad == 0x4d0315:                           # ... and so is the table of picture names
            name = int.from_bytes(read(args[2], 16).split(b'\0')[0], 'little')
            log.append((ad, args[1], name)); return 0
        if ad == 0x4a1f00:                           # the text at the time of the call
            log.append((ad, args[0], args[1], int.from_bytes(read(args[2], 24).split(b'\0')[0], 'little'))); return 0
        return super()._ret(log, ad, args, read, write)

RANGES = [(0x218f000, 0x1000), (0x2191000, 0x2000), (0x21e7000, 0x1000), (0x2219000, 0x3000),
          (0x2378000, 0x1000), (0x2399000, 0x3000), (0x23a3000, 0x1000), (OBJ, 0x2000),
          (0x51a000, 0x1000), (0x51f000, 0x3000), (0x52a000, 0x4000), (0x535000, 0x2000),
          (0x53b000, 0x1000), (0x4ee000, 0x1000)]
protos = ''.join('uint32_t f%x();\n' % a for a in CALLEES)
text = cc.block('P9.16', 0x4889e0, until='/* ---- not written yet')
prelude = protos + '''#include <string.h>
#define MI16(a) (*(int16_t *)(arena + (a)))'''
chk = Check('P9.16', text, CALLEES, RANGES, this=(0x471240, 0x471250, 0x4d2e04), prelude=prelude)

def case(n):
    global SEED
    r = random.Random(n); chk.reset(); u = chk.u; w = chk.w; SEED = r.getrandbits(32)
    def b(a, *vals): w(a, 'B', r.choice(vals) & 0xff)
    def d(a, *vals): w(a, 'I', r.choice(vals) & M)
    b(0x23a383f, -1, 0, 1, 3, 5, 6, 7, 9, 0xd, 0x11, 0x12, 0x16, 0x18, 0x19, 0x19, 0x19, 0x19, 0x1a, 0x1b,
      0x1f, 0x20, 2)
    b(0x239bd71, 0, 1, 2, 3, 4, 4, 5)
    b(0x22196f3, 0, 1, 2)
    for i in range(12): b(0x22196ec + i, -1, 0, 1, 2, 3, 5)
    d(0x53be6c, struct.unpack('<I', struct.pack('<f', r.uniform(0, 2)))[0])
    w(0x2219714, 'ff', r.uniform(0, 100), r.uniform(0, 100))
    d(0x2191e74, 0, 1, 2); d(0x2191e70, 0); d(0x51a644, 0x280, 0x400)
    w(0x51a634, 'II', *r.choice([(640, 480), (1024, 768)]))
    w(0x52bbb8, 'h', r.choice([-1, 0, 1, 3, 6]))
    b(0x218fe48, 0, 1, 3, 4, 0x1f, 0x20, 0x21, 0xff)
    b(0x23a383a, 0, 6, 7, 9, 200)
    d(0x2219708, 0, 1, 3)
    b(PAGE + 3, 0, 0, 1, 5, 40, 70)
    d(0x22196f4, 0, 1, 5, 40); d(0x2192104, 0, 0x1234)
    b(0x2399d40, 0, 1, 2, 3)
    for i in range(64): w(0x2399d41 + i, 'B', r.choice([0, 65, 66, 97]))
    for i in range(16):                          # the button objects
        o = OBJ + 0x80 * i
        w(o, 'II', r.choice([0, 1, 3, 5]), r.choice([0, 1, 2, 3, 4, 0x80000001, 0x80000007]))
    cells = [0x2219654, 0x2219658, 0x221965c, 0x2219650, 0x2219648, 0x221964c, 0x221967c, 0x2219678, 0x2219674]
    for i, c in enumerate(cells): w(c, 'I', OBJ + 0x80 * i)
    for i in range(6): w(0x2219680 + 4 * i, 'I', OBJ + 0x80 * r.randrange(16))
    for line in range(12):                       # the text lines with their colour codes
        parts = [r.choice([b'ab', b' ', b'@W', b'@@', b'@B', b'@G', b'@R', b'@V', b'@Y', b'@n', b'@A', b'@z', b'xyz'])
                 for _ in range(r.randrange(9))]
        u.mem_write(0x2219078 + 0x40 * line, b''.join(parts)[:60] + b'\0\0')
    for i in range(16):
        w(0x239bd80 + i, 'b', r.randrange(-3, 6))
    return chk.run(0x4889e0, ()), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x4889e0', 3000, case))
