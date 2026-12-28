#!/usr/bin/env python3
"""0x414010 (one game tick): the calls with their arguments, the player records, the men and the globals of the
C equal those of the original on random game states.

  python3 -I tools_src/p903_check_tick.py --selfcheck

Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

SEED = 0
def mix(k, a):
    x = (SEED ^ (k * 2654435761) ^ sum((v + 1) * 40503 * (i + 1) for i, v in enumerate(a))) & 0xffffffff
    x ^= x >> 13; x = (x * 1274126177) & 0xffffffff
    return x ^ (x >> 16)
def rnd(k, a, r, w): return mix(k, a)
def small(k, a, r, w): return mix(k, a) % 6
def man(k, a, r, w): return 0xff if mix(k, a) % 3 == 0 else mix(k, a) % 8
M = 0xffffffff
CALLEES = {0x412e50: (0, None), 0x4a02d0: (2, rnd), 0x401540: (3, rnd), 0x403630: (6, None), 0x402f30: (6, None),
           0x483320: (4, None), 0x406220: (2, None, [M, 0xff]), 0x423f10: (2, None, [M, 0xff]), 0x4182f0: (1, None),
           0x4210e0: (3, small), 0x483460: (1, None), 0x4857c0: (0, None), 0x485ba0: (0, None), 0x42a6a0: (0, None),
           0x4180a0: (1, None), 0x42cd40: (1, None, [0xff]), 0x4163f0: (0, None), 0x4275e0: (1, None),
           0x418fc0: (1, None), 0x418c20: (3, man), 0x41f9d0: (1, None), 0x41fde0: (1, None), 0x415880: (1, None),
           0x418130: (1, None), 0x422960: (2, None, [M, 0xff]), 0x4241f0: (2, None, [M, 0xff]), 0x419af0: (1, None),
           0x41f780: (1, None), 0x426fa0: (1, None, [0xff]), 0x417770: (1, None), 0x417e30: (0, None),
           0x421380: (0, None), 0x498cc0: (1, None)}
RANGES = [(0x2378000, 0x1200), (0x237f000, 0x7000), (0x2397000, 0x3000), (0x2386000, 0x2400), (0x239b000, 0x1000),
          (0x23a3000, 0x1000), (0x534000, 0x3000), (0x519000, 0x1000)]
protos = ''.join('uint32_t f%x(%s);\n' % (a, ','.join(['uint32_t'] * c[0]) or 'void') for a, c in CALLEES.items())
chk = cc.Check('P9.03', cc.block('P9.03', 0x414010), CALLEES, RANGES, prelude=protos)
SINE = 0x2386000

def case(n):
    global SEED
    r = random.Random(n); SEED = r.getrandbits(32)
    chk.reset(); u = chk.u; w = chk.w
    def fill(lo, size): u.mem_write(lo, r.getrandbits(8 * size).to_bytes(size, 'little'))
    for lo, size in ((0x2378000, 0x1200), (0x237f000, 0x6000), (0x2399000, 0x1000), (SINE, 0x2400)):
        fill(lo, size)
    w(0x2385498, 'I', SINE)
    mode = r.randrange(2); w(0x2378c77, 'B', mode)
    w(0x2378c6c, 'i', r.randrange(4))
    w(0x534e80, 'i', r.choice([0, 1, 2, 3, 4]))
    w(0x2378c54, 'i', r.choice([r.randrange(1 << 20), r.randrange(64) * 16 + r.choice([0, 1, 3, 5]),
                               r.randrange(1 << 12) * 64 + 3, r.randrange(1 << 10) * 256]))
    w(0x2378c75, 'B', r.choice([0, 5, 6, 7])); w(0x2378c76, 'B', r.choice([0, 9, 200]))
    w(0x2378c7c, 'I', r.choice([0, 1, 2, 0x100])); w(0x2378c80, 'B', r.randrange(4)); w(0x2378c81, 'B', r.choice([0, 0x31, 200]))
    w(0x2378c8c, 'h', r.choice([0, 0, 5, -1])); w(0x239b377, 'B', r.randrange(5))
    w(0x23a383f, 'B', r.choice([0, 255])); w(0x536a55, 'B', r.choice([1, 4, 30]))
    t = struct.unpack('<i', u.mem_read(0x2378c54, 4))[0]
    div = u.mem_read(0x536a55, 1)[0]
    w(0x2378fd4, 'h', (t >> 4) // div - 1 if r.random() < 0.5 and (t >> 4) // div < 30000 else r.randrange(100))
    w(0x534e98, 'B', r.randrange(256))
    for i in range(8): w(0x519292 + i, 'B', r.randrange(1, 9))
    for i in range(256): w(0x239792a + i * 0xc, 'B', r.choice([0, 0, 1, 8]))
    for m in (0, 0x144):
        for p in range(4):
            w(0x2399882 + m + p, 'B', r.choice([0, 1, 2]))
            w(0x239992c + m + p, 'B', r.choice([0, 255]))
    for p in range(4):
        rec = p * 0x160c
        for a in (0x2380a14, 0x2380a16, 0x2380a18, 0x2380a1a):
            w(a + rec, 'H', r.choice([0, 1, 500]))
        w(0x2380a1d + rec, 'B', r.choice([0, 255]))
        w(0x2380a22 + rec, 'B', r.choice([0, 3]))
        w(0x237f498 + rec, 'B', r.choice([0, 1]))
        for a in (0x237f420, 0x237f424):
            w(a + rec, 'i', r.choice([r.randrange(-100, 3000), r.randrange(0, 200000), 2000, 100000, 100001]))
        w(0x237f4aa + rec, 'h', r.randrange(-400, 2000)); w(0x237f4a8 + rec, 'h', r.randrange(-50, 100))
        ids = r.sample(range(8), r.randrange(0, 6))
        w(0x237f493 + rec, 'B', ids[0] if ids else 0xff)
        for i, s in enumerate(ids):
            m = 0x237ff00 + s * 0x24 + rec
            w(m + 1, 'B', ids[i + 1] if i + 1 < len(ids) else 0xff)
            w(m + 2, 'H', (r.choice([0x34, 0x34, 0x35, 0x2b, 0x2c, 9]) << 10) | r.randrange(1024))
            w(m + 4, 'H', r.choice([0, 1, 2, 3]) << 14 | r.choice([0, 1, 2, r.randrange(0x4000)]))
            x, z = r.choice([-32760, 0, 32760, r.randrange(-32000, 32000)]), r.randrange(-32768, 32767)
            w(m + 0xc, 'hhh', x, r.randrange(-500, 500), z)
            near = lambda v: max(-32768, min(32767, v + r.choice([0, 50, 100, 150, 151, -100, -101, -150, 4000, -4000])))
            w(m + 0x18, 'hh', r.choice([near(x), 0x7fff]), near(z))
            base = r.randrange(4096)
            w(m + 0x1e, 'H', r.randrange(16) << 12 | base)
            w(m + 6, 'H', r.randrange(16) << 12 | (base + r.choice([0, 5, -5, 16, -16, 100, 3000, -3000, 4090, -4090])) % 4096)
            w(m + 0x14 + 0, 'h', r.randrange(-500, 500))
    return chk.run(0x414010, ()), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x414010', 20000, case))
