#!/usr/bin/env python3
"""Checks the reconstruction of the main game loop 0x40d413 (P9.02) against the original: every callee is a stub
that records its arguments, returns a value and changes some of the globals the loop reads (the same change on
both sides), and the calls and the copied memory must be equal. The stack frame the loop inherits from 0x40d060
is placed at the same arena address on both sides.

  python3 -I tools_src/p902_check_mainloop.py --selfcheck

Needs extracted/exe/Ballerburg.exe. No game bytes are printed or stored."""
import os, sys, random, struct, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

FRAME = 0x26e0000
HEAP = 0x2600000
IMPORTS = {'host_timeGetTime': (0x25ff000, 0x4ed800, 0, 0), 'host_Sleep': (0x25ff010, 0x4ed408, 1, 4),
           'AIM_INIT_LIBRARY': (0x25ff020, 0x4ed034, 0, 0)}
ARC = {'arc_ReleaseContainer': 0x4ac560, 'arc_ReleaseFile': 0x4ac566, 'arc_Read': 0x4ac56c, 'arc_CreateFile': 0x4ac572}

src = open(cc.R + 'decomp/P9.02/P9_02.c').read()
text = cc.block('P9.02', 0x40d413)
text = text[:text.index('#undef ')]
body = text[text.index('\nuint32_t f40d413(uint32_t ebp)\n'):]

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
for m in re.finditer(r'\b(f[0-9a-f]{6}|arc_\w+|host_\w+|AIM_INIT_LIBRARY)\s*\(', body):
    if m[1] == 'f40d413': continue
    counts.setdefault(m[1], set()).add(argc(body, m.end() - 1))
counts['f465d00'] = {0}             # the pushed 1 at its call belongs to the following sprintf
assert all(len(v) == 1 for v in counts.values()), {k: v for k, v in counts.items() if len(v) > 1}

def address(name):
    return IMPORTS[name][0] if name in IMPORTS else ARC[name] if name in ARC else int(name[1:], 16)

# globals of the loop: every DAT_ define and the tables it indexes
spans = [(int(a, 16), 8) for a in re.findall(r'\*\)\(arena \+ (0x[0-9a-f]+)\)\)', text)]
spans += [(0x237f000, 0x6500), (0x2398700, 0x2000), (0x2219b80, 0x200), (0x218fd00, 0x200), (0x5364a0, 0x100),
          (FRAME - 0x60, 0x68), (HEAP, 0x10000), (0x2191e70, 8), (0x4edab4, 4)]
RANGES = []
for lo, n in sorted(spans):
    if RANGES and lo <= RANGES[-1][0] + RANGES[-1][1]:
        RANGES[-1] = (RANGES[-1][0], max(RANGES[-1][1], lo + n - RANGES[-1][0]))
    else:
        RANGES.append((lo, n))

SEED, LIMIT = 0, 0
# globals a stub may change, with the values that steer the loop: (address, format, choices)
STEER = [(0x2378c7c, 'I', (0, 0, 0, 1, 2)), (0x2378c75, 'B', (1, 3, 4, 5, 6, 7, 8)), (0x2378c76, 'B', (0, 1, 5, 8, 9, 10)),
         (0x221d38c, 'I', (0, 0, 0, 0, 1)), (0x221d364, 'I', (0, 0, 1, 2)), (0x534e84, 'B', (0, 0, 0, 0, 1, 2, 3)),
         (0x534e99, 'B', (0, 1, 1)), (0x51a63c, 'I', (640, 800)), (0x51a640, 'I', (640, 800)),
         (0x51a634, 'I', (640, 800)), (0x518e2c, 'I', (16, 32)), (0x2378c44, 'B', (0, 0, 0, 1)),
         (0x2378c46, 'B', (0, 1)), (0x2378c47, 'B', (0, 1, 1)), (0x2378ca2, 'B', (0, 1)), (0x53c38c, 'I', (0, 1)),
         (0x221d384, 'I', (0, 1, 2, 3)), (0x221d388, 'I', (20, 40, 80, 4000)), (0x52f078, 'I', (1, 5, 20)),
         (0x2399b08, 'B', (0, 1, 2, 3)), (0x2219b0c, 'B', (0, 0, 1)), (0x21e7154, 'I', (0, 1)),
         (0x239992c, 'B', (0, 1, 255)), (0x2399975, 'B', (0, 1, 4)), (0x2378c77, 'B', (0, 0, 0, 1)),
         (0x2191e50, 'I', (0, 1, 1)), (0x2380a1d, 'B', (0, 1)), (0x2191e74, 'I', (0, 1, 2)),
         (0x218fdcc, 'I', (0, 1)), (0x218fdd0, 'I', (0, 1)), (0x2378c6c, 'I', (0, 1, 2, 3))]

def ret_fn(name):
    ad = address(name)
    def fn(k, args, read, write):
        r = random.Random(SEED * 1000003 + k)
        def put(a, fmt, v): write(a, struct.pack('<' + fmt, v))
        for _ in range(r.choice((0, 0, 1, 2))):
            a, fmt, vals = r.choice(STEER); put(a, fmt, r.choice(vals))
        if ad == 0x40e900:                                   # the frame timer
            put(0x53be6c, 'f', r.uniform(0.2, 1.5)); put(0x53c378, 'I', r.choice((0, 5, 33, 66, 200)))
        if ad == 0x438ae0: put(0x52bbcc, 'f', r.choice((-1.0, 0.0, 0.5, 1.0)))
        if ad == 0x4b8b92 or ad == 0x4d0315: pass
        if k >= LIMIT:                                       # ask the loop to end
            put(0x53c374, 'I', 1); put(0x2378c47, 'B', 1); put(0x53c388, 'f', 100.0); put(0x218f07c, 'f', 100.0)
            put(0x52bbcc, 'f', -1.0)
        if ad == 0x4d2b3f: return HEAP + 0x8000 * (args[0] == 0x1000)
        if ad in (0x42da40, 0x4a20d0): return 0 if r.random() < 0.04 else 1
        if ad == 0x465d00: return r.randrange(0, 9)
        if ad in (0x49ad40, 0x49aeb0, 0x4a2720, 0x49b110): return r.choice((0, 1, 1))
        if ad == 0x4ac572: return r.choice((0, 7, 9))
        if name == 'host_timeGetTime': return r.getrandbits(32)
        return r.getrandbits(16)
    return fn

callees = {}
for name, n in counts.items():
    n = n.pop()
    masks, pop = None, IMPORTS[name][3] if name in IMPORTS else 0
    callees[address(name)] = (n, ret_fn(name), masks, pop)

prelude = '#include <math.h>\n#include <string.h>\n'
for name, (stub, iat, n, pop) in IMPORTS.items():
    if name in counts:
        ps = ', '.join('uint32_t a%d' % i for i in range(n))
        prelude += 'uint32_t f%x(%s);\n' % (stub, ps or 'void')
        prelude += 'uint32_t %s(%s){ return f%x(%s); }\n' % (name, ps or 'void', stub, ', '.join('a%d' % i for i in range(n)))
for name, ad in ARC.items():
    prelude += '#define %s f%x\n' % (name, ad)
prelude += '#define f465d00(...) f465d00()\n'
for name in counts:                      # stubs are int-returning; drop the module's declarations of them
    pass
code = re.sub(r'^(uint32_t f\w+\(\), .*|void f4b8b92\(.*)$', '', text, flags=re.M)
code = code.replace('f4d0315((uint32_t *)(arena + ebp - 0x1c), ', 'f4d0315(ebp - 0x1c, ').replace('f4b8b92(arena + ebp - 0x58,', 'f4b8b92(ebp - 0x58,')

class Loop(cc.Check):
    def _o_call(self, uc, addr, size, _):
        if addr != 0x4d2e04:
            return cc.Check._o_call(self, uc, addr, size, _)
        X = self.X                                        # thiscall: the object is in ECX
        esp = uc.reg_read(X.UC_X86_REG_ESP)
        v = self._ret(self.olog, addr, [uc.reg_read(X.UC_X86_REG_ECX)], lambda a, k: bytes(uc.mem_read(a, k)),
                      lambda a, b: uc.mem_write(a, b))
        uc.reg_write(X.UC_X86_REG_EAX, v)
        uc.reg_write(X.UC_X86_REG_EIP, struct.unpack('<I', uc.mem_read(esp, 4))[0]); uc.reg_write(X.UC_X86_REG_ESP, esp + 4)

chk = Loop('P9.02', code, callees, RANGES, prelude)
for name, (stub, iat, n, pop) in IMPORTS.items():
    chk.u.mem_write(iat, struct.pack('<I', stub))
from unicorn import x86_const as X

def case(n):
    global SEED, LIMIT
    r = random.Random(n); SEED = r.getrandbits(32); LIMIT = r.choice((100, 400, 1500)); chk.reset(); u = chk.u; w = chk.w
    u.reg_write(X.UC_X86_REG_FPCW, 0x27f); u.reg_write(X.UC_X86_REG_FPSW, 0); u.reg_write(X.UC_X86_REG_FPTAG, 0xffff)
    for lo, size in ((0x237f000, 0x6500), (0x2398700, 0x2000), (0x2219b80, 0x200), (0x5364a0, 0x100)):
        u.mem_write(lo, bytes(r.getrandbits(8) for _ in range(size)))
    for a, fmt, vals in STEER: w(a, fmt, r.choice(vals))
    w(0x518de0, 'I', 66); w(0x51a62c, 'I', r.choice((0, 1)))
    w(0x239ab9a, 'B', r.getrandbits(8))
    for i in range(5):                       # the start-up table of the four computer or network players
        w(0x2219b98 + 0x48 * i, 'b', r.choice((-1, 0, 1, 2, 3))); w(0x2219b98 + 0x48 * i + 4, 'b', r.choice((-1, 0, 3)))
    for i in range(0x2399dfc, 0x2399e04): w(i, 'B', r.getrandbits(8))
    w(0x53736c, 'I', r.getrandbits(32))
    w(FRAME - 0x14, 'I', HEAP + 0x1000); w(HEAP + 0x101c, 'I', r.getrandbits(32))
    w(FRAME - 0x28, 'I', r.choice((0, 1))); w(FRAME - 0x2c, 'I', r.choice((0, 1)))
    w(FRAME, 'I', 0); w(FRAME + 4, 'I', chk.m.STOP)
    u.reg_write(X.UC_X86_REG_EBP, FRAME)
    return chk.run(0x40d413, [], ret_mask=0xffffffff) if False else run(), chk

def run():
    """Like Check.run, but the C function takes the frame address."""
    import ctypes
    for lo, size in chk.ranges:
        ctypes.memmove(chk.base + lo, bytes(chk.u.mem_read(lo, size)), size)
    chk.olog, chk.clog = [], []
    try:
        chk.m.call(0x40d413)
        o = chk.u.reg_read(X.UC_X86_REG_EAX)
    except (chk.unicorn.UcError, AssertionError) as e:
        return cc.STOPPED
    f = chk.lib.f40d413; f.restype = ctypes.c_uint32
    c = f(ctypes.c_uint32(FRAME))
    if chk.olog != chk.clog:
        k = next((i for i, (a, b) in enumerate(zip(chk.olog, chk.clog)) if a != b), min(len(chk.olog), len(chk.clog)))
        show = lambda l: [hex(v) for v in l[k]] if k < len(l) else None
        return 'call %d of %d/%d: %s != %s (after %s)' % (k, len(chk.olog), len(chk.clog), show(chk.olog), show(chk.clog),
                                                          [hex(v[0]) for v in chk.olog[max(0, k - 4):k]])
    if o != c: return 'return %x != %x' % (o, c)
    for lo, size in chk.ranges:
        x = bytes(chk.u.mem_read(lo, size)); y = ctypes.string_at(chk.base + lo, size)
        if x != y:
            return 'memory ' + str([(hex(lo + i), x[i], y[i]) for i in range(size) if x[i] != y[i]][:8])

assert sys.argv[1:] == ['--selfcheck']
sys.exit(cc.report('0x40d413', 600, case))
