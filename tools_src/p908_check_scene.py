#!/usr/bin/env python3
"""Checks the reconstruction of the battle view drawing function 0x439a70 (P9.08) against the original: the
renderer and game callees are stubs that record their calls and arguments (buffers handed by pointer are compared
by content), and the copied memory must end up equal.

  python3 -I tools_src/p908_check_scene.py --selfcheck

Needs extracted/exe/Ballerburg.exe. No game bytes are printed or stored."""
import os, sys, random, struct, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

SLEEP = 0x25ff000            # stands for Sleep: the import table entry 0x4ed408 is pointed here
HEAP = 0x2600000
# address: (arguments, bytes the callee pops). 'T' marks thiscall ones.
PLAIN = {0x401540: 3, 0x407900: 2, 0x41efb0: 3, 0x430810: 2, 0x431610: 1, 0x4319b0: 1, 0x431a60: 1, 0x438f80: 0,
         0x4390c0: 7, 0x4395a0: 0, 0x43e8c0: 0, 0x44d500: 0, 0x44e300: 2, 0x44e530: 0, 0x45a330: 0, 0x45b5f0: 0,
         0x477db0: 0, 0x47b750: 1, 0x47f470: 2, 0x47f4a0: 2, 0x47f650: 2, 0x49fba0: 0, 0x49fe10: 0, 0x4a0010: 0,
         0x4a1a90: 2, 0x4a1b90: 1, 0x4a1c00: 1, 0x4a1d10: 0, 0x4a1d70: 3, 0x4a1e00: 1, 0x4a1e40: 6, 0x4a1ee0: 1,
         0x4a1f00: 3, 0x4a1f20: 1, 0x4a1f50: 4, 0x4a1f60: 0, 0x4a1f80: 1, 0x4a2030: 1, 0x4a22e0: 1, 0x4a23b0: 1,
         0x4a23d0: 1, 0x4a23e0: 1, 0x4a2410: 2, 0x4a2430: 1, 0x4a2480: 2, 0x4a2490: 1, 0x4a24a0: 4, 0x4a24f0: 1,
         0x4a2500: 1, 0x4a2510: 6, 0x4a2550: 1, 0x4a2570: 1, 0x4a2580: 1, 0x4a2590: 3, 0x4a2620: 0, 0x4a2720: 0,
         0x4a2730: 0}
THIS = {0x4a9cd0: (4, 16), 0x4aa020: (5, 20), 0x4aa8c0: (5, 20), 0x4aa940: (2, 8), 0x4aa970: (2, 8),
        0x4aae40: (5, 20), 0x4aafb0: (2, 8), 0x4ab900: (0, 0), 0x4ab940: (0, 0), 0x4ab980: (1, 4)}
SEED = 0

def ret_fn(ad):
    def fn(k, args, read, write):
        r = random.Random(SEED * 1000003 + k)
        if ad == 0x4a2720: return 0 if r.random() < 0.03 else 1
        if ad == 0x41efb0: return r.getrandbits(32)
        if ad == 0x401540: return r.randrange(-3000, 3000)
        return r.getrandbits(32)
    return fn

callees = {ad: (n, ret_fn(ad)) for ad, n in PLAIN.items()}
callees.update({ad: (n, ret_fn(ad), None, pop) for ad, (n, pop) in THIS.items()})
callees[0x41efb0] = (3, ret_fn(0x41efb0), [0xffffffff, 0xff, 0xffffffff], 0)
for ad in (0x4aa970, 0x4aafb0):                      # first argument: the stack object
    callees[ad] = (2, ret_fn(ad), [0, 0xffffffff], 8)
callees[SLEEP] = (1, None, None, 4)

RANGES = [(0x4ed000, 0x2000), (0x51a500, 0x600), (0x51f700, 0x2000), (0x52bbb0, 0x20), (0x534e90, 0x200),
          (0x535f60, 0x10), (0x536220, 0x10), (0x536480, 0x80), (0x5606c0, 0x8), (0x561210, 4), (0x561218, 0x18),
          (0x561480, 4), (0x53be6c, 4), (0x218f000, 0x300), (0x2191e00, 0x400), (0x21e7100, 0x100),
          (0x2219700, 0x20), (0x221fd40, 0x1000), (0x2378a60, 0x20), (0x2378c00, 0x400), (0x237f000, 0x6500),
          (0x2399800, 0x800), (0x239b370, 0x20), (0x239bd70, 4), (0x23a3830, 0x20),
          (HEAP, 0x8000), (0x2398518, 4), (0x2173a00, 0x100)]

DEFINES = ''.join(l for l in open(cc.R + 'decomp/P9.08/P9_08.c') if l.startswith('#define DAT_'))
text = cc.block('P9.08', 0x439a70)
prelude = ('#include <math.h>\n#include <string.h>\nuint32_t f25ff000(uint32_t);\n'
           'void host_Sleep(uint32_t a){ f25ff000(a); }\n' + DEFINES)

class Scene(cc.Check):
    def _ret(self, log, ad, args, read, write):
        args = list(args)
        if ad == 0x4a1a90:
            args = [b for b in struct.unpack('<12I', read(args[0], 48))] + [args[1]]
        elif ad == 0x4a1c00:
            args = list(struct.unpack('<9I', read(args[0], 36)))
        else:
            return cc.Check._ret(self, log, ad, args, read, write)
        log.append((ad,) + tuple(args))
        return 0

chk = Scene('P9.08', text, callees, RANGES, prelude, this=set(THIS))
chk.u.mem_write(0x4ed408, struct.pack('<I', SLEEP))

from unicorn import x86_const as X
ARG = [0.0]
def st0(uc): return X.UC_X86_REG_FP0 + ((uc.reg_read(X.UC_X86_REG_FPSW) >> 11) & 7)
def acos_in(uc, a, s, _):            # unicorn's FPATAN is too coarse for the CRT's acos: compute it here
    m, e = uc.reg_read(st0(uc))
    ARG[0] = math.ldexp(m, (e & 0x7fff) - 16383 - 63) * (-1 if e & 0x8000 else 1)
def acos_out(uc, a, s, _):
    m, e = math.frexp(math.acos(max(-1.0, min(1.0, ARG[0]))))
    uc.reg_write(st0(uc), (int(math.ldexp(m, 64)), e - 1 + 16383) if m else (0, 0))
for at, fn in ((0x4b9560, acos_in), (0x43fa45, acos_out), (0x43fa77, acos_out), (0x43fa92, acos_out)):
    chk.u.hook_add(chk.unicorn.UC_HOOK_CODE, fn, begin=at, end=at)

def case(n):
    global SEED
    r = random.Random(n); SEED = r.getrandbits(32); chk.reset(); u = chk.u; w = chk.w
    u.reg_write(X.UC_X86_REG_FPCW, 0x27f); u.reg_write(X.UC_X86_REG_FPSW, 0); u.reg_write(X.UC_X86_REG_FPTAG, 0xffff)
    def rb(lo, n): u.mem_write(lo, bytes(r.getrandbits(8) for _ in range(n)))
    def flag(a, p=0.5, fmt='B', v=1): w(a, fmt, v if r.random() < p else 0)
    def f(a, lo, hi): w(a, 'f', r.uniform(lo, hi))
    rb(0x237f000, 0x6500)
    heap = [HEAP]
    def alloc(size=0x200):
        p = heap[0]; heap[0] += size
        rb(p, size)
        for off in range(0x20, 0x100, 4): f(p + off, -50, 50)
        return p
    for g in (0x2191ff8, 0x2192064, 0x219201c, 0x2192020, 0x2192024, 0x2192028, 0x2191eb8, 0x2191ebc, 0x2191ec0,
              0x2191ec4, 0x2191ec8, 0x2191ecc, 0x219206c, 0x2378a6c, 0x2378a70):
        w(g, 'I', alloc())
    w(M(0x219201c) + 0x144, 'I', alloc(0x40))
    for g in [0x219202c + 4 * i for i in range(4)] + [0x219203c + 4 * i for i in range(4)] + \
             [0x219204c + 4 * i for i in range(4)] + [0x219205c]:
        p = alloc(); w(g, 'I', p); flag(p + 0x18, 0.6, 'I', r.getrandbits(31) | 1)
    w(0x2192000, 'I', r.getrandbits(32)); w(0x2192004, 'I', r.getrandbits(32))
    w(0x21e71a0, 'I', alloc() if r.random() < 0.6 else 0); w(0x21e71a4, 'I', r.choice((0, 1, 1)))
    player = r.randrange(4); w(0x2378c6c, 'I', player); w(0x2191ee0, 'I', r.randrange(4))
    slot = r.randrange(8); w(0x23a3838, 'B', slot)
    for i in range(32):
        p = alloc(0x100); w(0x221fd40 + 4 * (player * 0x390 + i), 'I', p) if player * 0x390 + i < 0x400 else None
    flag(0x51a62c, 0.97, 'I')
    w(0x2191e70, 'I', 0); w(0x51a644, 'I', r.choice((0x280, 0x320)))
    for base in (0x51f700, 0x5205b0):
        w(base + 0x488, 'I', r.randrange(8))
        for i in range(0x470, 0x4c0, 4):
            if i != 0x488: w(base + i, 'i', r.randrange(-100, 1000))
    weather = r.random() < 0.6
    for i in range(4):
        w(0x2378c90 + 4 * i, 'i', r.choice((0, r.randrange(1, 100))) if weather else 0)
        lo = r.uniform(1, 40); f(0x51a5dc + 4 * i, lo, lo); f(0x51a5ec + 4 * i, lo + 10, 99)
        w(0x51a5fc + 12 * i, '3i', *(r.randrange(256) for _ in range(3)))
    w(0x2378c58, 'i', r.randrange(0, 1 << 16))
    w(0x239b377, 'B', r.choice((0, 2, 3, 4, 4, 4, 4, 6, 6, 10, 10, 0x10, 0x11, 0x12)))
    w(0x23a383b, 'B', r.choice((0, 1, 2, 3, 4)))
    w(0x239bd72, 'B', r.choice((1, 5, 0x22, 0x2b, 0x2c, 0x2e, 0x2f, 0x30, 0x33)))
    for a in (0x52bbbc, 0x221970c, 0x52bbc0): f(a, -3, 3)
    f(0x52bbc0, 5, 100)
    if r.random() < 0.3:
        for a, b in ((0x52bbbc, 0x52bbc4), (0x221970c, 0x2219710), (0x52bbc0, 0x52bbc8)): u.mem_write(b, bytes(u.mem_read(a, 4)))
    f(0x53be6c, 0.001, 0.2)
    flag(0x561480, 0.1, 'I')
    rec = player * 0x160c
    off = rec + slot * 0x24
    typ = r.choice((0, 1, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x2b, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35))
    w(0x237ff02 + off, 'H', (typ << 10) | (r.randrange(20) << 5) | r.randrange(20))
    for i in range(0x40): w(0x536480 + i, 'b', r.choice((1, 1, 2, -3, 4, 8)))
    if r.random() < 0.5:
        w(0x237ff18 + off, 'h', 0x7fff)
        if r.random() < 0.7: w(0x237ff1a + off, 'h', 0x7fff)
    for i in range(12): f(0x218f218 + 4 * i * 4, -5, 5)
    for i in range(0x218f218, 0x218f2f0, 4): f(i, -5, 5)
    flag(0x2378caa, 0.6); f(0x51a9bc, -1, 3)
    cur = r.randrange(4); w(0x2378c77, 'B', cur)
    flag(0x2399974 + cur * 0x144, 0.2); flag(0x2378c84 + player, 0.2)
    w(0x2399975 + cur * 0x144, 'B', r.randrange(6))
    w(0x2399880 + cur * 0x144, 'B', r.randrange(0x18))
    flag(0x237ff1c + off, 0.15)
    dl = r.choice((0xff, 0, 1, 2)); w(0x23a3836, 'B', dl)
    if dl != 0xff and r.random() < 0.85:
        w(0x237f4ee + rec + dl * 12, 'H', (0x1b << 10) | r.getrandbits(10))
    for i in range(4):
        q = i * 0x160c
        w(0x237f47a + q, '5h', *(r.randrange(-8000, 8000) for _ in range(5)))
        w(0x2380a1e + q + 3, 'B', r.randrange(3))
        for k in range(3): w(0x2380a1e + q + k, 'B', r.randrange(4))
        w(0x2380a22 + q, 'B', r.choice((0, 1, 2, 3, 4)))
        w(0x237f486 + q, 'B', r.choice((0, 1, 2, 3, 3, 9)))
    for i in range(4): flag(0x2378c88 + i)
    w(0x2378c60, 'i', r.randrange(0, 3000))
    w(0x2378c54, 'i', r.choice((0, r.randrange(1, 3000))))
    w(0x2191fec, 'I', r.choice((0, 1)))
    w(0x2399868, '2i', r.randrange(-500, 500), r.randrange(-500, 500))
    rb(0x2384c60, 0x800)
    w(0x2378c5c, 'I', r.getrandbits(32))
    w(0x51a83d, 'B', r.getrandbits(8))
    for a in (0x51a684, 0x51a688, 0x51a68c, 0x51a690, 0x2173af0, 0x51a824, 0x51a828, 0x51a82c, 0x51a830, 0x51a634,
              0x51a638, 0x51a9c4, 0x51a9c8, 0x21920ec, 0x5606c0, 0x5606c4, 0x21e7130, 0x535f68, 0x535f6c, 0x536228):
        w(a, 'I', r.getrandbits(32))
    for i in range(8): w(0x21920e8 + 4 * i if i != 1 else 0x21920ec, 'I', r.getrandbits(32))
    w(0x239b37a, 'b', r.choice((0, 1, 2, 3, 4)))
    w(0x534e99, 'B', r.choice((0, 1))); w(0x2378c44, 'B', r.choice((0, 0, 1)))
    w(0x2378c7c, 'I', r.choice((0, 1, 2, 3)))
    if r.random() < 0.2: w(0x239b377, 'B', 1)
    fade = r.choice((0xff, r.randrange(256)))
    if r.random() < 0.3:                     # a light height between the fade limits
        cam = M(0x2191ff8)
        for i in range(3):
            for j in range(3): w(cam + 0x80 + 16 * i + 4 * j, 'f', 0.0)
        w(cam + 0xc4, 'f', r.uniform(-10, 300))
    return chk.run(0x439a70, [fade], ret_mask=0xffffffff), chk

def M(a): return struct.unpack('<I', chk.u.mem_read(a, 4))[0]

assert sys.argv[1:] == ['--selfcheck']
sys.exit(cc.report('0x439a70', 600, case))
