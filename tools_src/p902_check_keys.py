#!/usr/bin/env python3
"""Checks the reconstruction of the key handling 0x40e970 (P9.02) against the original: every callee is a stub that
records its arguments, and the calls and the copied memory must be equal.

  python3 -I tools_src/p902_check_keys.py --selfcheck

Needs extracted/exe/Ballerburg.exe. No game bytes are printed or stored."""
import os, sys, random, struct, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

INDIRECT, HEAP = 0x25ff000, 0x2600000
text = cc.block('P9.02', 0x40e970)
text = text[:text.index('#undef ')]
body = text[text.index('\nvoid f40e970(void)\n'):]

def argc(s, i):
    """Number of arguments of the call whose '(' is at s[i]."""
    depth, n, j = 0, 0, i
    while True:
        c = s[j]
        if c == '(': depth += 1
        elif c == ')':
            depth -= 1
            if depth == 0: break
        elif c == ',' and depth == 1: n += 1
        j += 1
    return n + 1 if s[i + 1:j].strip() else 0

counts = {}
for m in re.finditer(r'\b(f[0-9a-f]{6})\s*\(', body):
    if m[1] != 'f40e970': counts.setdefault(int(m[1][1:], 16), set()).add(argc(body, m.end() - 1))
assert all(len(v) == 1 for v in counts.values()), counts
# widths of the arguments, from the module's prototypes
protos = open(cc.R + 'decomp/P9.02/protos.h').read() + open(cc.R + 'decomp/P9.02/P9_02.c').read()
def masks(ad, n):
    m = re.search(r'^[\w ]+\bf%x\(([^)]*\w_t[^)]*)\);' % ad, protos, re.M)
    if not m: return None
    w = [0xff if 'int8_t' in p else 0xffff if 'int16_t' in p else 0xffffffff for p in m[1].split(',')]
    return (w + [0xffffffff] * n)[:n]

SEED = 0
def ret_fn(ad):
    def fn(k, args, read, write):
        r = random.Random(SEED * 1000003 + k)
        if ad == 0x42e000: return 0 if k > 40 else r.choice((0, 0, 8, 13, 65, 66, 67))
        if ad == 0x4210e0: return r.choice((0, 1, 1))
        return r.getrandbits(8)
    return fn

callees = {ad: (n.pop(), ret_fn(ad)) for ad, n in counts.items()}
for ad, (n, f) in list(callees.items()):
    mk = masks(ad, n)
    if ad == 0x4241f0: mk = [0xffffffff, 0xff]
    if ad == 0x4071c0: mk = [0xffffffff, 0xff, 0xff, 0xffffffff]
    if ad == 0x4075a0: mk = [0xffffffff, 0xff, 0xffff]
    callees[ad] = (n, f, mk)
callees[INDIRECT] = (1, None)

spans = [(int(a, 16), 8) for a in re.findall(r'\*\)\(arena \+ (0x[0-9a-f]+)\)\)', text)]
spans += [(0x237f000, 0x6700), (0x2399800, 0x800), (0x53bc00, 0xa00), (0x21e7100, 0x200), (0x2191e00, 0x400),
          (0x536400, 0x500), (0x535200, 0x200), (0x535100, 0x100), (0x560700, 0x80), (HEAP, 0x1000),
          (0x4ed000, 0x100)]
RANGES = []
for lo, n in sorted(spans):
    if RANGES and lo <= RANGES[-1][0] + RANGES[-1][1]:
        RANGES[-1] = (RANGES[-1][0], max(RANGES[-1][1], lo + n - RANGES[-1][0]))
    else:
        RANGES.append((lo, n))

prelude = ('#include <math.h>\n#include <string.h>\nuint32_t f%x(uint32_t);\n'
           'void host_call1(uint32_t fn, uint32_t arg){ f%x(arg); }\n' % (INDIRECT, INDIRECT))
code = re.sub(r'^(uint32_t f\w+\(\), .*)$', '', text, flags=re.M).replace('void host_call1(uint32_t fn, uint32_t arg);', '')

class Keys(cc.Check):
    def _ret(self, log, ad, args, read, write):
        if ad != 0x4a27c0:
            return cc.Check._ret(self, log, ad, args, read, write)
        # (camera, &x, &y, &z): the vector is turned in place; the pointers differ (stack), the values must not
        log.append((ad, args[0]) + tuple(struct.unpack('<I', read(p, 4))[0] for p in args[1:4]))
        r = random.Random(SEED * 7919 + len(log))
        for p in args[1:4]: write(p, struct.pack('<f', r.uniform(-100, 100)))
        return 0

chk = Keys('P9.02', code, callees, RANGES, prelude)
from unicorn import x86_const as X
import ctypes

FIXED = [0x53c439 + i for i in range(6)] + [0x53c462, 0x53c450, 0x53c45f, 0x53c45d, 0x53c451, 0x53c457, 0x53c459, 0x53c43f]

def case(n):
    global SEED
    r = random.Random(n); SEED = r.getrandbits(32); chk.reset(); u = chk.u; w = chk.w
    u.reg_write(X.UC_X86_REG_FPCW, 0x27f); u.reg_write(X.UC_X86_REG_FPSW, 0); u.reg_write(X.UC_X86_REG_FPTAG, 0xffff)
    rb = lambda lo, k: u.mem_write(lo, bytes(r.getrandbits(8) for _ in range(k)))
    rb(0x237f000, 0x6700); rb(0x2399800, 0x800); rb(0x536400, 0x500); rb(0x535200, 0x200); rb(0x535100, 0x100)
    # scan codes: every action has its own key, 1..127
    codes = list(range(1, 128)); r.shuffle(codes)
    for i, a in enumerate(range(0x21e7200, 0x21e7298)): w(a, 'B', codes[i % 127])
    press = r.choice((0.15, 0.5, 0.9))
    for i in range(256):
        w(0x53c408 + i - 128 if i < 128 else 0x53c408 + i - 128, 'B', r.choice((1, 0x80, 0x81, 2)) if r.random() < press else 0)
    for i in range(128): w(0x53c408 + i, 'B', r.choice((1, 0x80, 0x81, 2)) if r.random() < press else 0)
    for i in range(128): w(0x53c270 + i, 'B', int(r.random() < 0.3))
    for a in FIXED: w(a, 'B', r.choice((1, 0x80, 0x81)) if r.random() < press else 0)
    for i in range(128): w(0x53be70 + 4 * i, 'i', r.choice((0, 100, 249, 250, 251, 600)))
    w(0x2378c54, 'I', r.choice((0, 1, 100, 100, 100, 5000, 100000)))
    w(0x2191ee4, 'I', r.choice((0, 0, 0, 0, 0, 1))); w(0x2191fe8, 'i', r.choice((0, 1, 5, 253, 254)))
    w(0x239b377, 'B', r.choice((0, 0, 1, 2, 3, 4, 4, 4, 4, 6, 6, 6, 9, 10, 10, 11, 0x10, 0x10, 0x12, 0x16)))
    w(0x2378c7c, 'I', r.choice((0, 0, 1, 2))); w(0x2378c44, 'B', r.choice((0, 0, 0, 1)))
    player = r.randrange(4); w(0x2378c6c, 'I', player)
    slot = r.choice((0, 1, 3, 7, 0xfd, 0xff)) if r.random() < 0.3 else r.randrange(12)
    if slot == 0xfd: slot = 29
    w(0x23a3838, 'B', slot); w(0x23a3836, 'B', r.choice((0xff, 0, 1, 2, 5)))
    w(0x2378c74, 'B', r.choice((0, 1))); w(0x2378c75, 'B', r.choice((1, 5, 7, 8))); w(0x2378ca2, 'B', r.choice((0, 1)))
    cur = r.randrange(2); w(0x2378c77, 'B', cur)
    for a in (0x2399977, 0x2399987): w(a + cur * 0x144, 'B', r.choice((0, 1)))
    w(0x239bd72, 'B', r.choice((0x34, 1))); w(0x534ff0, 'i', r.choice((0, 1000, 1 << 30)))
    for a in (0x5608ec, 0x5608dc, 0x5608d4, 0x5608d8, 0x5608e4, 0x5608e0, 0x5608cc, 0x5608c8, 0x5608d0): w(a, 'I', r.choice((0, 1)))
    w(0x560730, 'I', HEAP); w(0x560738, 'I', HEAP + 0x100)
    w(HEAP + 4, 'I', r.choice((0, 3, 3, 1))); w(HEAP + 0x104, 'I', r.choice((0, 3))); w(HEAP + 0x148, 'I', r.choice((0, INDIRECT)))
    w(0x53c514, 'B', r.choice((0, 1)))
    w(0x239ab9a, '3B', *(r.choice((0, 1, 0x7d, 0x7e)) for _ in range(3)))
    for a, lo, hi in ((0x53c3a4, -20, 20), (0x53c3a0, -20, 20), (0x53c394, -500, 500), (0x53c398, -500, 500),
                      (0x53c39c, -500, 500), (0x53be6c, 0.001, 1.5), (0x52bbbc, -0.5, 2.5), (0x52bbc0, 40, 300),
                      (0x221970c, -1, 7), (0x52bbc4, 0, 1), (0x52bbc8, 0, 1), (0x2219710, 0, 1)):
        w(a, 'f', r.uniform(lo, hi))
    w(0x53c378, 'I', r.choice((0, 16, 33, 66)))
    # the selected slot: states of the workshop and of the cannon
    off = player * 0x160c + slot * 0x24
    if off + 0x237ff22 < 0x2385700:
        kind = r.choice((43, 44, 0x34, r.randrange(64)))
        w(0x237ff02 + off, 'H', (kind << 10) | r.getrandbits(10))
        w(0x237ff04 + off, 'H', r.choice((0, 0, 0xc000, r.getrandbits(16))))
        w(0x237ff06 + off, 'H', r.choice((0, 0x1000, 0x5000, 0x2000, r.getrandbits(16))))
        w(0x237ff0c + off, 'B', r.choice((0, 1, 2, 9, 0xf8, 0xfe, 0xff, r.getrandbits(8))))
        w(0x237ff12 + off, 'H', (r.randrange(64) << 10) | r.choice((0, 1, 7, 8, 0x2c8, 0x2ce, 0x2cf, r.randrange(1024))))
    return run(), chk

def run():
    for lo, size in chk.ranges:
        ctypes.memmove(chk.base + lo, bytes(chk.u.mem_read(lo, size)), size)
    chk.olog, chk.clog = [], []
    try:
        chk.m.call(0x40e970)
    except (chk.unicorn.UcError, AssertionError):
        return cc.STOPPED
    chk.lib.f40e970()
    if chk.olog != chk.clog:
        k = next((i for i, (a, b) in enumerate(zip(chk.olog, chk.clog)) if a != b), min(len(chk.olog), len(chk.clog)))
        show = lambda l: [hex(v) for v in l[k]] if k < len(l) else None
        return 'call %d of %d/%d: %s != %s' % (k, len(chk.olog), len(chk.clog), show(chk.olog), show(chk.clog))
    for lo, size in chk.ranges:
        x = bytes(chk.u.mem_read(lo, size)); y = ctypes.string_at(chk.base + lo, size)
        if x != y:
            return 'memory ' + str([(hex(lo + i), x[i], y[i]) for i in range(size) if x[i] != y[i]][:8])

assert sys.argv[1:] == ['--selfcheck']
sys.exit(cc.report('0x40e970', 6000, case))
