#!/usr/bin/env python3
"""0x467760 (draw a menu widget): the draw calls with their arguments, the texts and the memory of the C equal
those of the original on 4000 random widgets. The string helpers (0x47e060, 0x47e4a0, 0x47e4c0, 0x47e6c0) run on
both sides: the P9.12 C against the original.

  python3 -I tools_src/p910_check_widget.py --selfcheck

The renderer calls, operator new/delete and 0x466090 are replaced by the same stubs on both sides. No game
bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, re, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

# address -> number of plain arguments; 0x4a1f00 (x, y, text) and 0x4a25d0 (text) are handled apart
PLAIN = {0x4a23b0: 1, 0x4a2500: 1, 0x4a1e40: 6, 0x4a25c0: 8, 0x4a2550: 1, 0x4a2430: 1, 0x466090: 4, 0x4cbd3c: 0,
         0x4cbb10: 0}

def functions(path, names):
    src = open(path).read(); out = []
    for n in names:
        a = re.search(r'^[\w \*]*\b%s\([^;{]*\)\s*\{' % n, src, re.M)
        assert a, n
        if src[a.start():src.index('\n', a.start())].rstrip().endswith('}'):
            out.append(src[a.start():src.index('\n', a.start()) + 1]); continue
        out.append(src[a.start():src.index('\n}\n', a.end()) + 3])
    return ''.join(out)

P912, P910 = R + 'decomp/P9.12/P9_12.c', R + 'decomp/P9.10/P9_10.c'
p912 = open(P912).read()
macros = ''.join(m.group(0) + '\n' for m in re.finditer(r'^#define (S_\w+|EMPTY_STR)\b.*(?:\\\n.*)*', p912, re.M))
stubs = """#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
uint32_t seed, h, calls, heap;
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static uint32_t mix(uint32_t a){ uint32_t x = seed ^ (a * 2654435761u) ^ (calls * 40503u); x ^= x >> 13; x *= 1274126177u; return x ^ (x >> 16); }
static void begin(uint32_t a){ calls++; put(a); }
static void text(uint32_t p){ for (; arena[p]; p++) put(arena[p]); put(0x100); }
void f4a1f00(uint32_t x, uint32_t y, uint32_t s){ begin(0x4a1f00); put(x); put(y); text(s); }
int32_t f4a25d0(uint32_t s){ begin(0x4a25d0); text(s); return (int32_t)(mix(0x4a25d0) % 600); }
uint32_t f4d2b3f(uint32_t size){ uint32_t r = heap; begin(0x4d2b3f); put(size); heap += (size + 15) & ~15u; return r; }
void f4d2b68(uint32_t p){ begin(0x4d2b68); put(p); }
void f47e5e0(void){ __builtin_trap(); }
void f4b9630(void){ __builtin_trap(); }
"""
for a, n in PLAIN.items():
    stubs += 'void f%x(%s){ begin(0x%x); %s}\n' % (a, ', '.join('uint32_t a%d' % i for i in range(n)) or 'void', a,
                                             ''.join('put(a%d); ' % i for i in range(n)))
open(T + '/stubs.c', 'w').write(stubs)
helpers = [n for n in ('s_clear', 's_unref', 'astrlen', 'acopy', 's_substr_in_place', 's_share')]
open(T + '/strings.c', 'w').write("""#include <stdint.h>
#include "arena.h"
uint32_t f4d2b3f(uint32_t); void f4d2b68(uint32_t); void f4cbb10(void); void f4cbd3c(void);
void f47e920(uint32_t self, uint32_t cap, uint32_t buf); void f47e8a0(uint32_t self, uint32_t n);
void f47e4a0(uint32_t self, uint32_t n); uint32_t f47e4c0(uint32_t self, uint32_t n, int8_t flag); void f47e6c0(uint32_t self, int8_t flag);
""" + macros + functions(P912, helpers + ['f47e4a0', 'f47e4c0', 'f47e6c0', 'f47e060', 'f47e8a0', 'f47e920']))
open(T + '/x.c', 'w').write("""#include <stdint.h>
#include <string.h>
#include "arena.h"
#ifndef MI32
#define MI32(a) (*(int32_t *)(arena + (a)))
#endif
void f4a23b0(uint32_t); void f4a2500(uint32_t); void f4a2550(int32_t); void f4a2430(int32_t); void f4d2b68(uint32_t);
void f4a1f00(int32_t, int32_t, uint32_t); void f4a1e40(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t);
void f4a25c0(int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t, int32_t);
""" + functions(P910, ['item_text', 'text_free', 'draw_cut', 'f467760']))
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.10',
                T + '/x.c', T + '/strings.c', T + '/stubs.c', '-o', T + '/x.so', '-Wl,-Bsymbolic', '-Wl,--no-undefined'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
HEAP = 0x2600000
RANGES = [(0x21e7000, 0x1000), (0x2192000, 0x1000), (0x2385000, 0x3000), (0x520000, 0x1000), (HEAP, 0x4000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**8
u.mem_map(0, 0x1000)
state = {}
def put(x):
    state['h'] = ((state['h'] ^ (x & 0xffffffff)) * 16777619) & 0xffffffff
def mix(a):
    x = (state['seed'] ^ (a * 2654435761) ^ (state['calls'] * 40503)) & 0xffffffff
    x ^= x >> 13; x = (x * 1274126177) & 0xffffffff; return x ^ (x >> 16)
def text(p):
    while True:
        c = u.mem_read(p, 1)[0]
        if not c: break
        put(c); p += 1
    put(0x100)
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<10I', uc.mem_read(esp, 40)); back = s[0]; A = s[1:]
    state['calls'] += 1; put(addr); state['seen'].add(addr); v = None
    if addr == 0x4a1f00: put(A[0]); put(A[1]); text(A[2])
    elif addr == 0x4a25d0: text(A[0]); v = mix(0x4a25d0) % 600
    elif addr == 0x4d2b3f: put(A[0]); v = state['heap']; state['heap'] += (A[0] + 15) & ~15
    elif addr == 0x4d2b68: put(A[0])
    else:
        for x in A[:PLAIN[addr]]: put(x)
    if v is not None: uc.reg_write(UC_X86_REG_EAX, v)
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in list(PLAIN) + [0x4a1f00, 0x4a25d0, 0x4d2b3f, 0x4d2b68]:
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))
lib.f467760.argtypes = [ctypes.c_uint32, ctypes.c_int32]

def w32(a, v): u.mem_write(a, struct.pack('<I', v & 0xffffffff))

SELF, LIST, SCROLL, PIC, ITEMS, TEXTS = 0x2385100, 0x2385200, 0x2385300, 0x2385380, 0x2385400, 0x2386000
CASES = 4000
bad = []; calls = 0; kinds = {}; seen = set()
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear()
    state.update(seed=r.getrandbits(32), h=2166136261, calls=0, heap=HEAP, seen=set())
    for lo, n in ((0x2385000, 0x3000), (HEAP, 0x4000)): u.mem_write(lo, bytes(n))
    kind = r.choice([0, 1, 1, 1, 1, 2, 3, 4]); kinds[kind] = kinds.get(kind, 0) + 1
    u.mem_write(SELF, bytes([r.choice([0, 1])]))
    for off, v in ((8, kind), (0xc, r.randrange(-50, 700)), (0x10, r.randrange(-50, 500)), (0x14, r.randrange(0, 500)),
                   (0x18, r.choice([r.randrange(-20, 20), r.randrange(0, 200)])), (0x1c, r.randrange(0, 120)),
                   (0x24, LIST), (0x28, SCROLL)): w32(SELF + off, v)
    count = r.choice([0, 1, 2, 5, 8])
    first = r.randrange(3)
    w32(SELF + 0x20, r.choice([-1, -1] + [r.randrange(8)]))
    w32(LIST + 4, ITEMS); w32(LIST + 0x14, first); w32(LIST + 0x1c, count); w32(LIST + 0x20, PIC)
    w32(LIST + 0x2c, first + r.randrange(-1, 6))
    w32(SCROLL + 4, r.getrandbits(32))
    for k in range(0x10, 0x2c, 4): w32(PIC + k, r.randrange(0, 300))
    w32(PIC + 4, r.choice([r.randrange(8), 0x80000000 | r.randrange(8), 0x70000003]))
    for i in range(16):
        n = r.choice([0, 1, 3, 10, 31, 40, 70])
        data = TEXTS + i * 0x80 + 1
        u.mem_write(data - 1, bytes([r.choice([0, 0, 1, 0xfd, 0xfe, 0xff])]) + bytes(r.randrange(97, 123) for _ in range(n)) + b'\0')
        w32(ITEMS + i * 16 + 4, 0 if n == 0 and r.random() < 0.5 else data); w32(ITEMS + i * 16 + 8, n)
        w32(ITEMS + i * 16 + 0xc, r.choice([n | 31, n]))
    for a in range(0x520320, 0x52036c, 4): w32(a, r.randrange(0, 700))
    if r.random() < 0.5: w32(0x520350, struct.unpack('<I', u.mem_read(0x520348, 4))[0] + r.randrange(7, 40))
    else: w32(0x520350, struct.unpack('<I', u.mem_read(0x520348, 4))[0] + r.randrange(20, 200))
    for a in (0x520140, 0x520148): w32(a, r.randrange(0, 700))
    w32(0x52031c, r.randrange(5))
    for i in range(8): w32(0x21920e8 + 4 * i, r.getrandbits(32))
    w32(0x21e7130, r.getrandbits(32))
    param = r.choice([0, 1, 1, 1, 0x100])
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    for nm, v in (('seed', state['seed']), ('h', 2166136261), ('calls', 0), ('heap', HEAP)):
        ctypes.c_uint32.in_dll(lib, nm).value = v
    m.call(0x467760, SELF, param); lib.f467760(SELF, param)
    d = []
    for lo, n in RANGES:
        x = bytes(u.mem_read(lo, n)); y = ctypes.string_at(base + lo, n)
        if x != y: d += [(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
    calls += state['calls']; seen |= state['seen']
    if d or hc != state['h'] or cc != state['calls']: bad.append((case, kind, state['calls'], cc, d[:6]))
print('cases %d, kinds %s, calls %d, distinct callees %d, mismatches %d'
      % (CASES, sorted(kinds.items()), calls, len(seen), len(bad)), bad[:3])
sys.exit(1 if bad else 0)
