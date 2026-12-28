#!/usr/bin/env python3
"""0x49e550 (description of the game settings in a std::string): calls with their arguments, the built text,
the heap and the memory of the C equal those of the original on 3000 random states. The string helpers
(0x47e4a0, 0x47e4c0, 0x47e6c0, 0x47e8a0, 0x47e920) run on both sides: the P9.12 C against the original.

  python3 -I tools_src/p920_check_text.py --selfcheck

Sprintf, operator new/delete and 0x42ec40 are replaced by the same stubs on both sides. No game bytes are
printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, re, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

def functions(path, names):
    """The definitions (with their one-line forward declarations) of the given names."""
    src = open(path).read(); out = []
    for n in names:
        a = re.search(r'^[\w \*]*\b%s\([^;{]*\)\s*\{' % n, src, re.M)
        assert a, n
        end = a.end()
        if src[a.start():src.index('\n', a.start())].rstrip().endswith('}'):
            out.append(src[a.start():src.index('\n', a.start()) + 1]); continue
        out.append(src[a.start():src.index('\n}\n', end) + 3])
    return ''.join(out)

p912 = open(R + 'decomp/P9.12/P9_12.c').read()
macros = ''.join(m.group(0) + '\n' for m in re.finditer(r'^#define S_\w+\(.*(?:\\\n.*)*', p912, re.M))
helpers = sorted(set(re.findall(r'^static [\w ]*?\b(s_\w+|acopy)\(', p912, re.M)), key=lambda n: p912.index(' %s(' % n))
need = [h for h in helpers if h in ('s_clear', 's_unref', 'acopy')]
open(T + '/x.c', 'w').write("""#include <stdint.h>
#include <string.h>
#include <stdarg.h>
#include <stdio.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
uint32_t seed, h, calls, heap;
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static uint32_t mix(uint32_t a){ uint32_t x = seed ^ (a * 2654435761u) ^ (calls * 40503u); x ^= x >> 13; x *= 1274126177u; return x ^ (x >> 16); }
static void text(uint32_t p){ put(p); for (; arena[p]; p++) put(arena[p]); }
void f4b8b92(uint32_t d, uint32_t f, ...){ va_list v; int n = 0; uint32_t p, x; calls++; put(0x4b8b92); put(f);
  for (p = f; arena[p]; p++) if (arena[p] == '%') n++;
  va_start(v, f); while (n--) put(va_arg(v, uint32_t)); va_end(v);
  x = mix(f); n = x % 3 == 0 ? (int)(x >> 8) % 4 : (int)(x >> 8) % 60; for (p = 0; p < (uint32_t)n; p++) arena[d + p] = 'a' + (x + p) % 26; arena[d + n] = 0; }
uint32_t f4d2b3f(uint32_t size){ uint32_t r = heap; calls++; put(0x4d2b3f); put(size); heap += (size + 15) & ~15u; return r; }
void f4d2b68(uint32_t p){ calls++; put(0x4d2b68); put(p); }
void f4cbb10(void){ calls++; put(0x4cbb10); }
void f42ec40(uint32_t t){ calls++; put(0x42ec40); text(t); }
void f47e920(uint32_t self, uint32_t cap, uint32_t buf);
void f47e8a0(uint32_t self, uint32_t n);
""" + macros + functions(R + 'decomp/P9.12/P9_12.c', need + ['f47e4a0', 'f47e4c0', 'f47e6c0', 'f47e8a0', 'f47e920'])
    + functions(R + 'decomp/P9.20/P9_20.c', ['text_append', 'f49e550']))
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.20',
                T + '/x.c', '-o', T + '/x.so'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
HEAP = 0x2600000
RANGES = [(0x2219000, 0x1000), (0x221d000, 0x1000), (0x2385000, 0x1000), (0x52d000, 0x1000), (0x52f000, 0x1000),
          (0x535000, 0x2000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**8
u.mem_map(0, 0x1000)                                 # fs:[0] of the exception frames
state = {}
def mix(a):
    x = (state['seed'] ^ (a * 2654435761) ^ (state['calls'] * 40503)) & 0xffffffff
    x ^= x >> 13; x = (x * 1274126177) & 0xffffffff; return x ^ (x >> 16)
def put(*v):
    for a in v:
        state['h'] = ((state['h'] ^ (a & 0xffffffff)) * 16777619) & 0xffffffff
def cstr(a):
    out = bytearray()
    while True:
        b = u.mem_read(a + len(out), 1)[0]
        if not b: return bytes(out)
        out.append(b)
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<8I', uc.mem_read(esp, 32)); back = s[0]; A = s[1:]
    state['calls'] += 1; put(addr); v = None
    if addr == 0x4b8b92:
        f = A[1]; put(f); put(*A[2:2 + cstr(f).count(b'%')])
        x = mix(f); n = (x >> 8) % 4 if x % 3 == 0 else (x >> 8) % 60
        uc.mem_write(A[0], bytes(97 + (x + i) % 26 for i in range(n)) + b'\0')
    elif addr == 0x4d2b3f:
        put(A[0]); v = state['heap']; state['heap'] += (A[0] + 15) & ~15
    elif addr == 0x4d2b68: put(A[0])
    elif addr == 0x42ec40:
        put(A[0], *cstr(A[0])); state['lengths'].add(len(cstr(A[0])))
    if v is not None: uc.reg_write(UC_X86_REG_EAX, v)
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in (0x4b8b92, 0x4d2b3f, 0x4d2b68, 0x4cbb10, 0x42ec40):
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))

def w32(a, v): u.mem_write(a, struct.pack('<I', v & 0xffffffff))

CASES = 3000
bad = []; lengths = set(); calls = 0
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear(); u.mem_write(HEAP, bytes(0x2000))
    state.update(seed=r.getrandbits(32), h=2166136261, calls=0, heap=HEAP, lengths=set())
    for i in range(4):
        u.mem_write(0x2219b97 + i * 0x48 - 1, bytes([r.choice([0xff, 0, 3]),
                    r.choice([0xfe, 0xff, 0, 1, 7, 0x7f, 0x80, 0xfd, r.randrange(256)])]))
    obj = 0x2385100 + 4 * r.randrange(64)
    w32(0x52dcb4, obj); w32(obj + 0x10, r.randrange(8))
    for i in range(8): w32(0x535e18 + 4 * i, r.getrandbits(32))
    w32(0x535ee8, r.getrandbits(32)); w32(0x535e2c, r.getrandbits(32)); w32(0x221d394, r.choice([0, 1, 1, 2]))
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    for nm, v in (('seed', state['seed']), ('h', 2166136261), ('calls', 0), ('heap', HEAP)):
        ctypes.c_uint32.in_dll(lib, nm).value = v
    m.call(0x49e550); lib.f49e550()
    d = []
    for lo, n in RANGES + [(HEAP, 0x2000)]:
        x = bytes(u.mem_read(lo, n)); y = ctypes.string_at(base + lo, n)
        if x != y: d += [(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
    lengths |= state['lengths']; calls += state['calls']
    if d or hc != state['h'] or cc != state['calls']: bad.append((case, state['calls'], cc, d[:6]))
print('cases %d, calls %d, text lengths %d..%d, mismatches %d' % (CASES, calls, min(lengths), max(lengths), len(bad)), bad[:3])
sys.exit(1 if bad else 0)
