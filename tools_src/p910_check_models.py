#!/usr/bin/env python3
"""0x464490 (per-frame update of the building models): the renderer, particle and random-number calls with their
arguments and every byte of the player records, model records and particles of the C equal those of the
original on random game states.

  python3 -I tools_src/p910_check_models.py --selfcheck

Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

POOL = 0x2600000          # particles, then ruin model records
NODE = 0x2620000          # model records
def part(k, args, read, write):
    return 0 if (k * 7 + SEED) % 11 == 0 else POOL + 0x100 * (k % 0x100)
def ruin(k, args, read, write):
    return POOL + 0x10000 + 0x200 * (k % 0x80)
def rnd(k, args, read, write):
    return ((k * 2654435761 + SEED) >> 7) & 0x7fff
SEED = 0
text = cc.block('P9.10', 0x464490, until='\n/* 0x46')
chk = cc.Check('P9.10', text,
               {0x411ef0: (0, rnd), 0x4a8e60: (0, part), 0x4a8e80: (1, None), 0x4a1d80: (1, ruin),
                0x4a1c10: (7, lambda k, a, r, w: a[0]), 0x49ec50: (1, None), 0x4a2250: (1, None), 0x4a2130: (1, None)},
               [(0x2378000, 0x1000), (0x237f000, 0x6000), (0x2384c00, 0x1000), (0x2399000, 0x1000), (0x2191000, 0x2000),
                (0x218f000, 0x100), (0x221d900, 0x6000), (POOL, 0x20000), (NODE, 0x40000),
                (0x51a000, 0x1000), (0x51d000, 0x1000), (0x521000, 0x1000), (0x52f000, 0x1000), (0x535000, 0x2000)],
               prelude='#include <math.h>\nuint32_t f411ef0(void); uint32_t f4a8e60(void); void f4a8e80(uint32_t);\n'
                       'uint32_t f4a1d80(uint32_t); uint32_t f4a1c10(uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t,uint32_t);\n'
                       'void f49ec50(uint32_t); void f4a2250(uint32_t); void f4a2130(uint32_t);\n'
                       '#define MI16(a) (*(int16_t *)(arena + (a)))')

TYPES = []
def case(n):
    global SEED
    r = random.Random(n); SEED = r.getrandbits(32)
    chk.reset(); u = chk.u; w = chk.w
    def fill(lo, size): u.mem_write(lo, r.getrandbits(8 * size).to_bytes(size, 'little'))
    for lo, size in ((0x2378000, 0x1000), (0x237f000, 0x6000), (0x2384c00, 0x1000), (0x2399000, 0x1000), (POOL, 0x20000)):
        fill(lo, size)
    def f(): return r.uniform(-500, 500)
    w(0x2378c77, 'B', r.randrange(2)); w(0x2378c6c, 'i', r.randrange(4))
    w(0x2399975, 'B', r.randrange(4)); w(0x2399975 + 0x144, 'B', r.randrange(4))
    w(0x2399973, 'B', r.randrange(2)); w(0x2399973 + 0x144, 'B', r.randrange(2))
    w(0x2378c58, 'I', r.choice([0x100, 0x1300, 0x1d3f, 0x1d40, r.getrandbits(32)]))
    w(0x2378c54, 'i', r.choice([0, 3, 6, 64, r.randrange(1 << 20)]))
    w(0x2378c75, 'B', r.choice([0, 5, 7, 8])); w(0x2378c76, 'B', r.choice([3, 9, 200])); w(0x2378ca2, 'B', r.randrange(2))
    for i in range(512): w(0x2384c60 + 4 * i, 'i', r.randrange(-3000, 3000))
    w(0x2399868, 'ii', r.randrange(-3000, 3000), r.randrange(-3000, 3000))
    cam = NODE + 0x3f000
    if not TYPES:
        byte = lambda a: u.mem_read(a, 1)[0]
        TYPES.extend(t for t in range(64) if byte(0x53516c + t) and struct.unpack('<h', u.mem_read(0x535090 + 2 * t, 2))[0])
    w(0x2191ff8, 'I', cam)
    for k in range(32): w(cam + 0x80 + 4 * k, 'f', f() / 100)
    for i in range(0x400 // 4): w(0x221d900 + 4 * i, 'I', r.choice([0, 0x1000 + i]))
    for p in range(4):
        rec = p * 0x160c
        slots = r.sample(range(40), r.randrange(0, 12))
        w(0x237f48c + rec, 'B', slots[0] if slots else 0xff)
        for i, s in enumerate(slots):
            c = rec + s * 12
            w(0x237f4ed + c, 'B', slots[i + 1] if i + 1 < len(slots) else 0xff)
            kind = r.choice([k for k in (0xf, 0x10, 0x18, 0x19, 0x1d) if k in TYPES] + [r.choice(TYPES)])
            w(0x237f4ee + c, 'H', (kind << 10) | r.randrange(1024))
            w(0x237f4f0 + c, 'H', r.choice([0x4000, 0, 0x8000, 0xc000]) | r.randrange(0x1000))
            w(0x237f4f2 + c, 'B', r.choice([0, 1, 3, 40, 100, 200, 255]))
        men = r.sample(range(40, 80), r.randrange(0, 6))
        w(0x237f493 + rec, 'B', men[0] if men else 0xff)
        for i, s in enumerate(men):
            w(0x237ff01 + rec + s * 0x24, 'B', men[i + 1] if i + 1 < len(men) else 0xff)
            w(0x237ff02 + rec + s * 0x24, 'H', (r.choice([0x23, 0x25, 0x24, 5]) << 10) | r.randrange(1024))
        for k in (0x159c, 0x159e, 0x15a0, 0x15a2):
            w(0x237f478 + rec + k, 'h', r.choice([0, 0, 1, -1]))
        w(0x237f478 + rec + 0xe, 'B', r.randrange(6))
        used = 0
        for s in slots + men:
            i = p * 0x390 + s
            def node():
                nonlocal used
                used += 1
                return NODE + p * 0x8000 + used * 0x200
            def make(a):
                for off in (0x20, 0x30, 0x40, 0xc0, 0xc4, 0xc8): w(a + off, 'f', f())
                w(a + 8, 'I', r.choice([0xb1ec000 | 0xf8, 0xb1ec000 | 0x100, 0xb1ec000 | r.randrange(64), r.getrandbits(32)]))
                w(a + 0xd8, 'I', r.getrandbits(32)); w(a + 0x18, 'I', 0)
            for table in (0x221efd0, 0x221f2f0, 0x221f610, 0x221fd40):
                if r.random() < 0.85:
                    a = node(); make(a); w(table + 4 * i, 'I', a)
                    if r.random() < 0.7:
                        b = node(); make(b); w(a + 0x18, 'I', b)
                        c = node(); make(c); w(b + 0x18, 'I', c)
                        for off in (0xb0, 0xb4, 0xb8): w(c + off, 'f', f())
                    elif table == 0x221fd40:
                        b = node(); make(b); w(a + 0x18, 'I', b); w(b + 0x18, 'I', cam)
            w(0x221fda8 + 4 * i, 'I', r.choice([0, POOL + 0x18000 + 0x100 * (i % 0x40)]))
    for k in range(64):
        w(0x221efd0 - 4, 'I', 0)
    return chk.run(0x464490, ()), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x464490', 3000, case, max_skip=0.15))
