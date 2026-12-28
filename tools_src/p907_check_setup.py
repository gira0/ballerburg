#!/usr/bin/env python3
"""0x436330 (match set-up): the calls of the C, with their arguments, and the globals, nodes and level data
equal those of the original, for both screen widths and level numbers of every picture set.

  python3 -I tools_src/p907_check_setup.py --selfcheck

The renderer, archive and string calls are stubs. Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

M = 0xffffffff
NODES = 0x2600000
PICTURE = 0x1000000       # 16 MB of decoded level picture
JPG = False
def node(k, a, r, w): return NODES + 0x200 * (k % 0x200)
def fmt(k, v, r, w):
    w(v[0], struct.pack('<I', 0x2500000 + 8 * (k % 0x1000)))
def desc(k, v, r, w): w(v[1], struct.pack('<I', 0x40 + (v[0] % 3) * 0x40))
def jpg(k, v, r, w):
    w(v[1], struct.pack('<I', PICTURE))
    return 1 if JPG else 0
def arc_open(k, v, r, w): return 0 if v[1] % 7 == 0 else 0x1234
def arc_read(k, v, r, w): w(v[1], bytes((v[1] + i * 7 + v[2]) & 0xff for i in range(v[2])))
def count(k, v, r, w): return COUNT
def alloc(k, v, r, w): return 0x2580000 + (k % 4) * 0x10000
def num(k, v, r, w): return (k * 2654435761) & 0x7fffffff
COUNT = 1
CALLEES = {0x4d0315: (3, fmt), 0x4d2e04: (0, None), 0x4d2e72: (1, None, None, 4), 0x4d3380: (0, None),
           0x4cff8f: (1, lambda k, v, r, w: M if FOUND else 3, None, 4), 0x4d2b3f: (1, alloc), 0x4d2b68: (1, None),
           0x4ac572: (2, arc_open), 0x4ac56c: (3, arc_read), 0x4ac566: (1, None), 0x4a02d0: (2, num),
           0x4a1db0: (3, node), 0x4a2100: (2, node), 0x4a21f0: (6, node), 0x4a21e0: (6, node), 0x4a21d0: (5, node),
           0x4a2430: (1, None), 0x4a2440: (1, None), 0x4a2450: (1, None), 0x4a1fa0: (1, None), 0x4a1fb0: (1, None),
           0x4a2110: (4, node), 0x4a1c10: (7, None), 0x4a1c90: (6, node), 0x4a2640: (3, jpg), 0x4a2650: (1, None),
           0x4a2510: (6, None), 0x4a2180: (1, count), 0x4a2060: (1, num), 0x4a2660: (2, desc), 0x4a22a0: (1, None),
           0x4a1dc0: (4, num), 0x4a22f0: (2, None), 0x4a24f0: (1, None), 0x4a2500: (1, None), 0x4a1e40: (6, None),
           0x4a25c0: (8, None), 0x4a2160: (3, num), 0x4a23b0: (1, None), 0x4a22e0: (1, None), 0x4a1d30: (2, num),
           0x4a20f0: (2, None), 0x4a2540: (1, None), 0x4a2490: (1, None), 0x4a1c60: (5, node), 0x4a2560: (1, None),
           0x4013f0: (3, None), 0x480a40: (1, None), 0x473160: (1, None), 0x438540: (0, None), 0x4305b0: (0, None),
           0x44cf40: (0, None), 0x49ea10: (0, None), 0x49f870: (0, None), 0x4a8c30: (0, None)}
FOUND = True
FORMATS_WITHOUT_ARGUMENT = (0x528d94, 0x528be8, 0x528bcc, 0x528bb0, 0x528b94, 0x528b78)

class Check(cc.Check):
    def _ret(self, log, ad, args, read, write):
        c = self.callees[ad]
        v = list(args)
        # pointers to locals differ between the two sides: log what they point to, not where they are
        if ad == 0x4d0315:
            out = v[0]
            v = [0, v[1], 0 if v[1] in FORMATS_WITHOUT_ARGUMENT else v[2]]
            log.append((ad,) + tuple(v)); fmt(len(log), [out], read, write); return 0
        if ad in (0x4a2440, 0x4a2450):
            log.append((ad,) + struct.unpack('<IBB', read(v[0], 6))); return 0
        if ad in (0x4a2660, 0x4a2640):
            log.append((ad, v[0]))
            return c[1](len(log), v, read, write) or 0
        if ad == 0x4ac56c and (v[1] >= 0x3000000 or v[1] == 0x26ffc20):     # a buffer on the stack
            log.append((ad, v[0], v[2])); read_to = v[1]; arc_read(len(log), v, read, write); return 0
        if ad == 0x4d2e72:
            log.append((ad, v[0])); return 0
        if ad == 0x4cff8f:
            log.append((ad, v[0])); return c[1](len(log), v, read, write)
        return super()._ret(log, ad, args, read, write)

RANGES = [(0x2378000, 0x1000), (0x237f000, 0x7000), (0x2398000, 0x2000), (0x2183000, 0xa000), (0x218a000, 0x9000),
          (0x2192000, 0x1000), (0x21d6000, 0x1000), (0x21e7000, 0x1000), (0x2219000, 0x3000), (0x23a3000, 0x1000),
          (0x518000, 0x1000), (0x51a000, 0x2000), (0x52b000, 0x1000), (0x561000, 0x11000), (0x572000, 0x2000),
          (NODES, 0x50000), (0x4ed000, 0x1000)]
protos = ''.join('uint32_t f%x();\n' % a for a in CALLEES)
THIS = (0x4d2e04, 0x4d2e72, 0x4d3380, 0x4cff8f)
text = cc.block('P9.07', 0x436330)
chk = Check('P9.07', text, CALLEES, RANGES, this=THIS, prelude=protos + '#define MI16(a) (*(int16_t *)(arena + (a)))')
chk.m.MOST = 10**9

def case(n):
    global COUNT, FOUND, JPG
    r = random.Random(n); chk.reset(); u = chk.u; w = chk.w
    def fill(lo, size): u.mem_write(lo, r.getrandbits(8 * size).to_bytes(size, 'little'))
    for lo, size in ((0x2378000, 0x1000), (0x237f000, 0x7000), (0x2399000, 0x1000), (NODES, 0x50000),
                     (0x218aef0, 0x800)):
        fill(lo, size)
    JPG = n < 2
    COUNT = r.choice([1, 5, 17, 40]); FOUND = bool(r.randrange(2))
    w(0x2378c77, 'B', r.randrange(2)); w(0x2378c6c, 'I', r.randrange(4)); w(0x2378c75, 'B', r.choice([0, 6]))
    w(0x2191e70, 'I', 0); w(0x51a644, 'I', 0x400 if n % 8 == 3 else 0x280)
    w(0x2191e5c, 'I', 1 if n == 1 else r.randrange(2))
    w(0x518e30, 'I', r.choice([0x10, 0x20]))
    w(0x218fcb8, 'I', r.choice([0x100, 0x400, 0x800])); w(0x218fc90, 'I', r.getrandbits(32))
    w(0x2192060, 'I', NODES + 0x40000); w(0x2192000, 'I', NODES + 0x41000)
    w(0x561254, '20I', *[r.getrandbits(32) for _ in range(20)])
    ranges = [(lo, size) for lo, size in RANGES]
    if JPG:
        chk.ranges = ranges + [(0x573a10, 0xc00000), (PICTURE, 0x1000000)]
        u.mem_write(PICTURE, r.getrandbits(8 * 0x10000).to_bytes(0x10000, 'little') * 0x100)
    else:
        chk.ranges = ranges
    level = [1, 6, 7, 13, 16, 20, 23, 30][n % 8] if n < 16 else r.randrange(1, 40)
    res = chk.run(0x436330, (level,), ret_mask=M)
    return res, chk

if __name__ == '__main__':
    sys.exit(cc.report('0x436330', 100, case))
