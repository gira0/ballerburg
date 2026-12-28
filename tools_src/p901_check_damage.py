#!/usr/bin/env python3
"""0x403820 (damage of a hit): the calls with their arguments and every byte of the records of the C equal
those of the original on 20000 random hits.

  python3 -I tools_src/p901_check_damage.py --selfcheck

The callees are replaced by the same stubs on both sides. No game bytes are printed or stored; needs
extracted/exe/Ballerburg.exe."""
import os, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

# address -> (number of arguments, mask of each argument as far as the callee reads it)
CALLEES = {0x401820: (1, [~0]), 0x4048f0: (0, []), 0x4210e0: (3, [0xff, 0xff, 0xff]), 0x405c20: (3, [~0, 0xffff, ~0]),
           0x406220: (2, [~0, 0xff]), 0x406c10: (2, [~0, ~0]), 0x42c220: (3, [0xff, ~0, 0xffff]),
           0x42bc60: (4, [~0, ~0, ~0, ~0])}
src = open(R + 'decomp/P9.01/P9_01.c').read()
a = src.index('/* 0x403820  Ghidra FUN_00403820'); block = src[a:src.index('#undef SHOT', a)]
stubs = """#include <stdint.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
uint32_t seed, h, calls, radius;
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static uint32_t mix(uint32_t a){ uint32_t x = seed ^ (a * 2654435761u) ^ (calls * 40503u); x ^= x >> 13; x *= 1274126177u; return x ^ (x >> 16); }
"""
for ad, (n, masks) in CALLEES.items():
    ret = {0x401820: 'mix(1) % (radius + radius / 3 + 1)', 0x4048f0: 'mix(2) % 4 == 0', 0x4210e0: 'mix(3) % 4'}.get(ad, '0')
    stubs += 'uint32_t f%x(%s){ calls++; put(0x%x); %sreturn %s; }\n' % (
        ad, ', '.join('uint32_t a%d' % i for i in range(n)) or 'void', ad,
        ''.join('put(a%d & 0x%xu); ' % (i, masks[i] & 0xffffffff) for i in range(n)), ret)
open(T + '/stubs.c', 'w').write(stubs)
open(T + '/x.c', 'w').write("""#include <stdint.h>
#include "arena.h"
uint32_t f401820(uint32_t n);
void f42bc60(uint32_t id, uint32_t text, uint32_t a, uint32_t b);
void f42c220(uint32_t a, uint32_t b, uint32_t c);
""" + block)
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-fno-strict-aliasing', '-w', '-I' + R + 'decomp/P9.01',
                T + '/x.c', T + '/stubs.c', '-o', T + '/x.so', '-Wl,-Bsymbolic'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
SHOT = 0x2386000
RANGES = [(0x2378000, 0x1000), (0x237f000, 0x6000), (0x2386000, 0x1000), (0x23b4000, 0x6000), (0x23c1000, 0x1000),
          (0x4fe000, 0x1000), (0x518000, 0x1000), (0x534000, 0x3000), (0x53b000, 0x1000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**7
state = {}
def put(x):
    state['h'] = ((state['h'] ^ (x & 0xffffffff)) * 16777619) & 0xffffffff
def mix(a):
    x = (state['seed'] ^ (a * 2654435761) ^ (state['calls'] * 40503)) & 0xffffffff
    x ^= x >> 13; x = (x * 1274126177) & 0xffffffff; return x ^ (x >> 16)
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<6I', uc.mem_read(esp, 24)); back = s[0]
    n, masks = CALLEES[addr]
    state['calls'] += 1; put(addr); state['seen'].add(addr)
    for i in range(n): put(s[1 + i] & masks[i])
    v = 0
    if addr == 0x401820: v = mix(1) % (state['radius'] + state['radius'] // 3 + 1)
    elif addr == 0x4048f0: v = int(mix(2) % 4 == 0)
    elif addr == 0x4210e0: v = mix(3) % 4
    uc.reg_write(UC_X86_REG_EAX, v)
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in CALLEES:
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))
lib.f403820.argtypes = [ctypes.c_uint32]

def w8(a, v): u.mem_write(a, bytes([v & 0xff]))
def w16(a, v): u.mem_write(a, struct.pack('<H', v & 0xffff))
def w32(a, v): u.mem_write(a, struct.pack('<I', v & 0xffffffff))
def rnd(a, n, r): u.mem_write(a, r.getrandbits(8 * n).to_bytes(n, 'little'))

CASES = 20000
bad = []; seen = set(); calls = 0; skipped = 0; blasts = 0
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear()
    radius = r.choice([1, 100, 700, 1500, 3000])
    state.update(seed=r.getrandbits(32), h=2166136261, calls=0, seen=set(), radius=radius)
    rnd(0x2378000, 0x1000, r); rnd(0x237f000, 0x6000, r)
    u.mem_write(0x23b43a0, b'\xff' * 0x4000); u.mem_write(0x23b83c0, bytes(0x1000))
    w8(0x2378c75, r.choice([0, 1, 1, 1, 2, 2, 3, 3, 5])); w8(0x2378c76, r.randrange(1, 9)); w8(0x2378c77, r.choice([0, 0, 1]))
    me = r.randrange(4); w32(0x2378c6c, me)
    for q in range(4): w8(0x2378c84 + q, r.choice([0, 1, 1]))
    for t in range(64):
        w8(0x53516c + t, r.choice([1, 2, 10, 100, 200, 255]))
        w16(0x534f88 + 2 * t, r.choice([0, 100, 500, 3000, -200]))
        w8(0x536480 + t, r.choice([0, 1, 1, 2, 3, -1]))
    iv8 = r.randrange(24)
    for k in range(24):
        w16(0x5356f0 + k * 10, radius if k == iv8 else r.randrange(2000))
        w8(0x5356f7 + k * 10, r.choice([0, 1, 30, 100, 255])); w8(0x5356f8 + k * 10, r.choice([0, 10, 60, 255]))
    for t in range(64): w16(0x518238 + t * 0x12, r.randrange(0, 600))
    stamp = r.getrandbits(32); w32(0x4fe160, stamp)
    kindmax = 0x38
    def cell_type(): return r.choice([0x10, 0x12, 0x1a, 0x1d, 0x23, 0x34, 0x35, r.randrange(kindmax)])
    for q in range(4):
        P = q * 0x160c
        w8(0x237f488 + P, r.choice([0, 1])); w8(0x237f49a + P, r.choice([0, 2])); w8(0x237f498 + P, r.choice([0, 1]))
        w8(0x237f42c + P, r.getrandbits(8))
        cx, cz = r.randrange(-20000, 20000), r.randrange(-20000, 20000)
        for k, v in enumerate((cx - 1500, cx + 1500, cz - 1500, cz + 1500)): w16(0x237f47c + P + 2 * k, v)
        for s in range(16):
            w16(0x237f4ee + P + s * 12, (cell_type() << 10) | r.randrange(1024))
            w8(0x237f4f2 + P + s * 12, r.choice([0, 1, 5, 40, 100, 200, 255]))
            w32(0x237f4f4 + P + s * 12, r.choice([stamp, 0, 1]))
            w16(0x237ff02 + P + s * 0x24, (r.choice([0x34, 0x35, 5, r.randrange(64)]) << 10) | r.randrange(1024))
            w8(0x237ff07 + P + s * 0x24, r.getrandbits(8)); w8(0x237ff1d + P + s * 0x24, r.choice([0, 4, 7, 8, 11, 200]))
        u.mem_write(0x2380404 + P, bytes(r.choice([0xff, 0xff, r.randrange(16)]) for _ in range(0x300)))
        w32(0x237f420 + P, r.randrange(-1000, 100000)); w32(0x23809f0 + P, r.randrange(100000)); w32(0x23809f4 + P, r.randrange(100000))
        w16(0x23809ec + P, r.getrandbits(16))
    q = r.randrange(4)
    hx = struct.unpack('<h', u.mem_read(0x237f47c + q * 0x160c, 2))[0] + 1500 + r.choice([0, r.randrange(-3000, 3000), r.randrange(-6000, 6000)])
    hz = struct.unpack('<h', u.mem_read(0x237f480 + q * 0x160c, 2))[0] + 1500 + r.choice([0, r.randrange(-3000, 3000)])
    hx = max(-32000, min(32000, hx)); hz = max(-32000, min(32000, hz))
    hy = r.randrange(0, 800)
    u.mem_write(SHOT, struct.pack('<18h', *([0] * 18))); w16(SHOT, iv8)
    w16(SHOT + 0x1e, hx); w16(SHOT + 0x20, hy); w16(SHOT + 0x22, hz); w32(0x23c1ea8, SHOT)
    # objects near the hit, chained into the cells around it
    heads = {}
    for i in range(r.choice([0, 1, 5, 20, 40])):
        ox = hx + r.randrange(-radius - 1000, radius + 1000); oz = hz + r.randrange(-radius - 1000, radius + 1000)
        col, row = ((ox + 0x8000) >> 10) & 63, ((oz + 0x8000) >> 10) & 63
        rec = 0x23b83c0 + i * 16
        w16(rec, heads.get((row, col), -1)); heads[(row, col)] = i
        w16(rec + 2, ox); w16(rec + 4, hy + r.randrange(-500, 500)); w16(rec + 6, oz)
        w8(rec + 8, r.choice([0x1a, 0x1d, 0x22, 0x23, 0x30, r.randrange(0x40)])); w16(rec + 0xa, r.choice([0, 0, 0xffff, 5]))
        w32(rec + 0xc, r.choice([0, 1, 2, 3]) << 16 | r.randrange(16) | r.choice([0, 0x100000, 0x20000000]))
    for (row, col), i in heads.items(): w16(0x23b43a0 + ((row << 6) | col) * 4, i)
    w8(0x53be48, r.choice([0] * 20 + [1])); w16(0x53be4a, r.choice([0, 7, 100, 0xfffe]))
    obj = r.choice([0, 1, 2, 3]) << 16 | r.randrange(16)
    param = r.choice([0, 0x10000000, 0x10000000, 0x20000000 | obj, 0x20000000 | obj, 0x20100000 | obj,
                      0x20100000 | obj, 0x20100000 | obj, 0x20200000 | obj, 0x40000000, 0x80000000])
    w8(0x23b4300, r.getrandbits(8))
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    for nm, v in (('seed', state['seed']), ('h', 2166136261), ('calls', 0), ('radius', radius)):
        ctypes.c_uint32.in_dll(lib, nm).value = v
    try:
        m.call(0x403820, struct.unpack('<i', struct.pack('<I', param))[0])
        if u.reg_read(UC_X86_REG_EIP) != m.STOP: raise unicorn.UcError(0)
    except unicorn.UcError:
        skipped += 1; continue
    lib.f403820(param)
    d = []
    for lo, n in RANGES:
        x = bytes(u.mem_read(lo, n)); y = ctypes.string_at(base + lo, n)
        if x != y: d += [(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
    seen |= state['seen']; calls += state['calls']; blasts += 0x401820 in state['seen']
    if d or hc != state['h'] or cc != state['calls']: bad.append((case, hex(param), state['calls'], cc, d[:8]))
print('cases %d, skipped (fault in the original) %d, calls %d, distinct callees %d, cases with a blast hit %d, mismatches %d'
      % (CASES, skipped, calls, len(seen), blasts, len(bad)), bad[:3])
sys.exit(1 if bad or skipped > CASES // 20 or len(seen) != len(CALLEES) else 0)
