#!/usr/bin/env python3
"""0x43e8c0 (draw the battle screen) and 0x43e050 (loading screen): the calls with their arguments, the result
and the memory of the C equal those of the original on random states. Every callee is replaced by the same stub
on both sides; a text argument in a local buffer is compared by its contents, not by its address.

  python3 -I tools_src/p908_check_screens.py --selfcheck

No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

# address -> number of plain arguments (the special ones are listed in SPECIAL)
PLAIN = {0x4513d0: 0, 0x477c90: 0, 0x4a2430: 1, 0x4a2550: 1, 0x4a23b0: 1, 0x4a2510: 6, 0x499c20: 0, 0x45a340: 0,
         0x456c40: 0, 0x458d70: 0, 0x45b450: 0, 0x40ceb0: 0, 0x498cc0: 1, 0x45a890: 0, 0x45b5f0: 0, 0x4580b0: 0,
         0x45aaf0: 0, 0x4598c0: 0, 0x454880: 0, 0x452480: 0, 0x454b50: 0, 0x4563d0: 0, 0x45b8c0: 0, 0x45ae70: 0,
         0x451e70: 0, 0x455c70: 0, 0x455a00: 0, 0x462260: 0, 0x465ae0: 0, 0x477a10: 0, 0x4a2100: 2, 0x4a21e0: 6,
         0x4a21f0: 6, 0x4a2720: 0, 0x4a2500: 1, 0x4a25c0: 8, 0x459cc0: 4, 0x4a1e40: 6, 0x4a2730: 0, 0x4a2620: 0,
         0x4a1f80: 1, 0x4a1fb0: 1, 0x4a1fa0: 1}
SPECIAL = {0x4a1f00, 0x4b8b92, 0x4d0315, 0x4d2e04, 0x4a2660}

src = open(R + 'decomp/P9.08/P9_08.c').read()
def cut(start):
    a = src.index(start); return src[a:src.index('\n}\n', a) + 3]

HEAD = """#include <stdint.h>
#include <string.h>
#include <stdarg.h>
#include "arena.h"
void f4a2510(uint32_t, uint32_t, uint32_t, uint32_t, uint32_t, uint32_t);
void f4a23b0(uint32_t);
void f459cc0(int32_t, int32_t, int32_t, int32_t);
"""
stubs = ["""#include <stdint.h>
#include <string.h>
#include <stdarg.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
uint32_t seed, h, calls, buffer;
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static uint32_t mix(uint32_t a){ uint32_t x = seed ^ (a * 2654435761u) ^ (calls * 40503u); x ^= x >> 13; x *= 1274126177u; return x ^ (x >> 16); }
static void begin(uint32_t a){ calls++; put(a); }
static void text(uint32_t p){ if (p == buffer) { put(1); put(M32(p)); } else put(p); }
static int percents(uint32_t f){ int n = 0; for (; arena[f]; f++) if (arena[f] == '%') n++; return n; }
void f4a1f00(uint32_t x, uint32_t y, uint32_t t){ begin(0x4a1f00); put(x); put(y); text(t); }
void f4b8b92(uint32_t d, uint32_t f, ...){ va_list v; begin(0x4b8b92); put(f); va_start(v, f); for (int i = percents(f); i > 0; i--) put(va_arg(v, uint32_t)); va_end(v); buffer = d; M32(d) = mix(f); }
void f4d0315(uint32_t *o, uint32_t f, ...){ va_list v; begin(0x4d0315); put(f); va_start(v, f); if (percents(f)) { uint32_t a = va_arg(v, uint32_t); if (f == 0x529768) for (int i = 0; i < 7; i++) put(arena[a + i]); else put(a); } va_end(v); *o = mix(f); }
void f4d2e04(uint32_t s){ begin(0x4d2e04); put(s); }
void f4a2660(uint32_t t, uint32_t o){ (void)o; begin(0x4a2660); put(t); }
"""]
for a, n in PLAIN.items():
    params = ', '.join('uint32_t a%d' % i for i in range(n)) or 'void'
    stubs.append('uint32_t f%x(%s){ begin(0x%x); %sreturn %s; }\n' % (
        a, params, a, ''.join('put(a%d); ' % i for i in range(n)),
        'calls < 40 || mix(1) % 3 ? 1 : 0' if a == 0x4a2720 else 'mix(0x%x)' % a))
open(T + '/stubs.c', 'w').write(''.join(stubs))
open(T + '/x.c', 'w').write(HEAD + cut('uint32_t f43e8c0(void) {\n') + cut('uint32_t f43e050(void) {\n'))
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.08',
                T + '/x.c', T + '/stubs.c', '-o', T + '/x.so'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
RANGES = [(0x2191000, 0x2000), (0x21e7000, 0x1000), (0x2378000, 0x1000), (0x237f000, 0x6000), (0x2399000, 0x3000),
          (0x23a3000, 0x1000), (0x518000, 0x1000), (0x51a000, 0x1000), (0x51f000, 0x1000), (0x528000, 0x2000),
          (0x534000, 0x4000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**8
state = {}
def mix(a):
    x = (state['seed'] ^ (a * 2654435761) ^ (state['calls'] * 40503)) & 0xffffffff
    x ^= x >> 13; x = (x * 1274126177) & 0xffffffff; return x ^ (x >> 16)
def put(*v):
    for a in v:
        state['h'] = ((state['h'] ^ (a & 0xffffffff)) * 16777619) & 0xffffffff
def word(a): return struct.unpack('<I', u.mem_read(a, 4))[0]
def percents(f):
    return bytes(u.mem_read(f, 64)).split(b'\0')[0].count(b'%')
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<10I', uc.mem_read(esp, 40)); back = s[0]; A = s[1:]
    state['calls'] += 1; put(addr); state['seen'].add(addr); v = None
    if addr == 0x4a1f00:
        put(A[0], A[1])
        if A[2] == state['buffer']: put(1, word(A[2]))
        else: put(A[2])
    elif addr == 0x4b8b92:
        f = A[1]; put(f); put(*A[2:2 + percents(f)]); state['buffer'] = A[0]
        uc.mem_write(A[0], struct.pack('<I', mix(f)))
    elif addr == 0x4d0315:
        f = A[1]; put(f)
        if percents(f):
            if f == 0x529768: put(*uc.mem_read(A[2], 7))
            else: put(A[2])
        uc.mem_write(A[0], struct.pack('<I', mix(f)))
    elif addr == 0x4d2e04: put(word(uc.reg_read(UC_X86_REG_ECX)))
    elif addr == 0x4a2660: put(A[0])
    else:
        put(*A[:PLAIN[addr]])
        v = (1 if state['calls'] < 40 or mix(1) % 3 else 0) if addr == 0x4a2720 else mix(addr)
    if v is not None: uc.reg_write(UC_X86_REG_EAX, v)
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in list(PLAIN) + list(SPECIAL):
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))

def w8(a, v): u.mem_write(a, bytes([v & 0xff]))
def w32(a, v): u.mem_write(a, struct.pack('<I', v & 0xffffffff))

def setup(r):
    for lo, n in ((0x2378000, 0x1000), (0x237f000, 0x6000), (0x2399000, 0x3000)):
        u.mem_write(lo, r.getrandbits(8 * n).to_bytes(n, 'little'))
    p = r.randrange(4); c77 = r.randrange(4)
    w32(0x2378c6c, p); w8(0x2378c77, c77); w8(0x2378c75, r.choice([0, 1, 6])); w8(0x2378c76, r.randrange(4))
    for k in range(4):                                    # the level byte of each row picks one of 31 names
        w8(0x2399880 + k * 0x144, r.randrange(31))
    w8(0x239b377, r.choice([0, 0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 0x10, 0x11, 0x12, 0x15, 0x16, 0x17, 0xff]))
    w8(0x2399882 + p + c77 * 0x144, r.choice([0, 1, 1]))
    w32(0x2399934 + (p + c77 * 0x51) * 4, r.getrandbits(32) | r.choice([1, 0x80, 0x10000]))
    P = p * 0x160c
    w32(0x237f42c + P, r.choice([0, 0xffffffff, r.getrandbits(32)]))
    w8(0x237f488 + P, r.randrange(4)); w8(0x237f487 + P, r.randrange(4)); w8(0x237f441 + P, r.randrange(64))
    order = bytearray()
    for _ in range(128):
        run = list(range(0x5a, 0x7a)); r.shuffle(run); order += bytes(run)
    u.mem_write(0x2386000, bytes(order[:0x1000]))
    for k in range(4):
        w32(0x5354c0 + k * 4, 0x2386000 + r.randrange(64)); w32(0x5354dc + k * 0x14, 0x2386000 + r.randrange(64))
    w32(0x2378c54, r.randrange(100000)); w32(0x237f3cc, word(0x2378c54) - r.choice([0, 100, 300, 700, 1300, 5000, -500]))
    w8(0x23a383f, r.choice([0, 0xf, 0x10]))
    for o in (0x237f4d0, 0x237f4ce, 0x237f4c4): w8(o + P, r.choice([0, 1]))
    w32(0x2191ee4, r.choice([0, 1, 2]))
    for a in range(0x21920e8, 0x21920fc, 4): w32(a, r.getrandbits(32))
    for a in (0x21e7124, 0x21e7128, 0x21e7130, 0x21e7134, 0x21e7138, 0x51a8a4, 0x53736c, 0x5361f0, 0x239b354):
        w32(a, r.getrandbits(32))
    w32(0x518e30, r.choice([0x10, 0x20]))
    w32(0x51a62c, r.choice([0, 1, 1, 1]))
    w32(0x51a634, r.choice([800, 1024, 640, 1280])); w32(0x51a638, r.choice([600, 768, 480, 1024]))
    w32(0x51a830, r.getrandbits(32)); w32(0x51a82c, r.getrandbits(32))
    for a in (0x51fd58, 0x51fd5c, 0x51fd60, 0x51fd64): w32(a, r.randrange(0, 900))

CASES = 1500
report = []
for start in (0x43e8c0, 0x43e050):
    bad = []; seen = set(); total = 0
    fn = getattr(lib, 'f%x' % start); fn.restype = ctypes.c_uint32
    for case in range(CASES):
        r = random.Random(case)
        m.reset(); state.clear()
        state.update(seed=r.getrandbits(32), h=2166136261, calls=0, buffer=None, seen=set())
        setup(r)
        ctypes.memset(base, 0, 0x2700000)
        for lo, n in RANGES + [(0x2386000, 0x1000)]: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
        for nm, v in (('seed', state['seed']), ('h', 2166136261), ('calls', 0), ('buffer', 0)):
            ctypes.c_uint32.in_dll(lib, nm).value = v
        a = m.call(start); b = fn()
        d = []
        for lo, n in RANGES:
            x = bytes(u.mem_read(lo, n)); y = ctypes.string_at(base + lo, n)
            if x != y: d += [(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]]
        hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
        seen |= state['seen']; total += state['calls']
        if d or a != b or hc != state['h'] or cc != state['calls']: bad.append((case, a, b, state['calls'], cc, d[:6]))
    report.append(len(bad))
    print('0x%x: cases %d, calls %d, distinct callees %d, mismatches %d' % (start, CASES, total, len(seen), len(bad)), bad[:3])
sys.exit(1 if any(report) else 0)
