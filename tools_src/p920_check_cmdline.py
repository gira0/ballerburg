#!/usr/bin/env python3
"""0x49ee60 (command line): calls with their arguments, the parsed settings and the memory of the C equal those
of the original on 4000 random command lines. The MFC CString functions and atoi are replaced on both sides by
the same small model (a string is a block [12 byte header with the length at data-8][text]).

  python3 -I tools_src/p920_check_cmdline.py --selfcheck

The command words are read from the local executable at run time; no game bytes are printed or stored."""
import os, re, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

src = open(R + 'decomp/P9.20/P9_20.c').read()
a = src.index('/* 0x49ee60  Ghidra FUN_0049ee60'); block = src[a:src.index('#undef CS_TMP', a)]
open(T + '/x.c', 'w').write(r"""#include <stdint.h>
#include <string.h>
#include "arena.h"
uint8_t arena[ARENA_SIZE];
#ifndef MI32
#define MI32(a) (*(int32_t *)(arena + (a)))
#endif
uint32_t h, heap;
void f4d2e04(uint32_t self);
uint64_t f4b8d22(uint32_t s);
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static void text(uint32_t p){ for (; arena[p]; p++) put(arena[p]); put(0x100); }
static uint32_t make(const uint8_t *s, uint32_t n){ uint32_t d = heap + 12; uint8_t tmp[1024]; memcpy(tmp, s, n); memcpy(arena + d, tmp, n); arena[d + n] = 0; M32(d - 8) = n; heap += (n + 28) & ~15u; return d; }
#define STR(o) (arena + M32(o))
#define LEN(o) M32(M32(o) - 8)
void f4d2e04(uint32_t s){ put(1); text(M32(s)); }
void f4d2f8d(uint32_t s, uint32_t t){ put(2); text(t); M32(s) = make(arena + t, strlen((char *)arena + t)); }
void f4d2f3d(uint32_t s, uint32_t f){ put(3); text(M32(f)); M32(s) = make(STR(f), LEN(f)); }
uint32_t f4cfe9f(uint32_t s, uint32_t out, int32_t n){ put(4); put(n); text(M32(s)); if (n < 0) n = 0; if ((uint32_t)n > LEN(s)) n = LEN(s); M32(out) = make(STR(s), n); return out; }
uint32_t f4cfe23(uint32_t s, uint32_t out, int32_t n){ put(5); put(n); text(M32(s)); if (n < 0) n = 0; if ((uint32_t)n > LEN(s)) n = LEN(s); M32(out) = make(STR(s) + LEN(s) - n, n); return out; }
int32_t f4d3325(uint32_t s, uint32_t c){ put(6); put(c); text(M32(s)); for (uint32_t i = 0; i < LEN(s); i++) if (STR(s)[i] == (uint8_t)c) return i; return -1; }
void f4d3207(uint32_t s, uint32_t c){ uint8_t b[1024]; uint32_t n = LEN(s); put(7); put(c & 0xff); text(M32(s)); memcpy(b, STR(s), n); b[n] = c; M32(s) = make(b, n + 1); }
void f4d321c(uint32_t s, uint32_t f){ uint8_t b[1024]; uint32_t n = LEN(s), k = LEN(f); put(8); text(M32(s)); text(M32(f)); memcpy(b, STR(s), n); memcpy(b + n, STR(f), k); M32(s) = make(b, n + k); }
uint32_t f4d3234(uint32_t s, int32_t n){ put(9); put(n); text(M32(s)); return M32(s); }
void f4d3283(uint32_t s, int32_t n){ put(10); put(n); text(M32(s)); }
uint64_t f4b8d22(uint32_t p){ int sign = 1; uint32_t v = 0; put(11); text(p); while (arena[p] == ' ') p++; if (arena[p] == '-') { sign = -1; p++; } while (arena[p] >= '0' && arena[p] <= '9') v = v * 10 + arena[p++] - '0'; return (uint32_t)(sign * (int32_t)v); }
""" + block)
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.20',
                T + '/x.c', '-o', T + '/x.so'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
HEAP, LINE, EMPTY = 0x2600000, 0x2610000, 0x2620010
RANGES = [(0x221d000, 0x1000), (0x2222000, 0x1000), (0x52e000, 0x2000), (0x537000, 0x1000), (HEAP, 0x8000),
          (LINE, 0x1000), (EMPTY - 16, 0x20)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**8
u.mem_map(0, 0x1000)                                      # fs:[0] of the exception frame
state = {}
def put(*v):
    for x in v:
        state['h'] = ((state['h'] ^ (x & 0xffffffff)) * 16777619) & 0xffffffff
def word(a): return struct.unpack('<I', u.mem_read(a, 4))[0]
def cstr(p):
    out = bytearray()
    while True:
        c = u.mem_read(p + len(out), 1)[0]
        if not c: return bytes(out)
        out.append(c)
def text(p): put(*cstr(p), 0x100)
def make(b):
    d = state['heap'] + 12
    u.mem_write(d, b + b'\0'); u.mem_write(d - 8, struct.pack('<I', len(b)))
    state['heap'] += (len(b) + 28) & ~15
    return d
def take(o): return bytes(u.mem_read(word(o), word(word(o) - 8)))
NARG = {0x4d2e04: 0, 0x4d2f8d: 1, 0x4d2f3d: 1, 0x4cfe9f: 2, 0x4cfe23: 2, 0x4d3325: 1, 0x4d3207: 1, 0x4d321c: 1,
        0x4d3234: 1, 0x4d3283: 1, 0x4b8d22: 0}
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP); s = uc.reg_read(UC_X86_REG_ECX)
    st = struct.unpack('<4I', uc.mem_read(esp, 16)); back = st[0]; A = st[1:]
    signed = lambda x: x - (1 << 32) if x >> 31 else x
    v = None; state['seen'].add(addr)
    if addr == 0x4d2e04: put(1); text(word(s))
    elif addr == 0x4d2f8d: put(2); text(A[0]); u.mem_write(s, struct.pack('<I', make(cstr(A[0]))))
    elif addr == 0x4d2f3d: put(3); text(word(A[0])); u.mem_write(s, struct.pack('<I', make(take(A[0]))))
    elif addr in (0x4cfe9f, 0x4cfe23):
        n = signed(A[1]); put(4 if addr == 0x4cfe9f else 5, n); text(word(s))
        t = take(s); n = max(0, min(n, len(t)))
        u.mem_write(A[0], struct.pack('<I', make(t[:n] if addr == 0x4cfe9f else t[len(t) - n:]))); v = A[0]
    elif addr == 0x4d3325: put(6, A[0]); text(word(s)); v = take(s).find(bytes([A[0] & 0xff]))
    elif addr == 0x4d3207:
        put(7, A[0] & 0xff); text(word(s)); u.mem_write(s, struct.pack('<I', make(take(s) + bytes([A[0] & 0xff]))))
    elif addr == 0x4d321c:
        put(8); text(word(s)); text(word(A[0])); u.mem_write(s, struct.pack('<I', make(take(s) + take(A[0]))))
    elif addr == 0x4d3234: put(9, A[0]); text(word(s)); v = word(s)
    elif addr == 0x4d3283: put(10, A[0]); text(word(s))
    elif addr == 0x4b8d22:
        put(11); text(A[0]); g = re.match(rb' *(-?)(\d*)', cstr(A[0]))
        v = int(g[2] or 0) * (-1 if g[1] else 1)
    if v is not None: uc.reg_write(UC_X86_REG_EAX, v & 0xffffffff)
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4 + 4 * NARG[addr])
for ad in NARG:
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))

literals = [cstr(x) for x in (0x52fccc, 0x52fcc4, 0x52fcbc, 0x52fcb4, 0x52fca8)]
def number(r): return str(r.choice([0, 1, 7, 192, 255, 256, 4881, 65535, 65536, -1, r.randrange(300)])).encode()
def command(r):
    w = r.randrange(9)
    lit = literals
    if w == 0: return lit[0] + r.choice([b'', b'x'])
    if w == 1: return lit[1] + b'.'.join(number(r) for _ in range(r.choice([1, 3, 4, 4, 4, 5])))
    if w == 2: return lit[2] + r.choice([number(r), b'', b'12a'])
    if w in (3, 4):
        inner = bytes(r.choice(b'abcXYZ  0') for _ in range(r.choice([0, 1, 5, 14, 15, 16, 30])))
        return lit[3 if w == 3 else 4] + inner + r.choice([b'"', b'"', b'', b'"x'])
    if w == 5: return lit[r.randrange(5)][:r.randrange(1, 6)]
    return bytes(r.choice(b'/abc:."  123') for _ in range(r.randrange(12)))

CASES = 4000
bad = []; seen = set(); modes = set(); names = set()
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear(); state.update(h=2166136261, heap=HEAP, seen=set())
    u.mem_write(HEAP, bytes(0x8000))
    line = b' '.join(command(r) for _ in range(r.choice([0, 1, 1, 2, 3, 5])))
    u.mem_write(LINE, line[:600] + b'\0')
    u.mem_write(0x2222948, struct.pack('<I', LINE))
    u.mem_write(EMPTY - 16, bytes(32)); u.mem_write(0x53736c, struct.pack('<I', EMPTY))
    u.mem_write(0x52f068, b'Player\0'); u.mem_write(0x221d36c, b'\0' * 16)
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    ctypes.c_uint32.in_dll(lib, 'h').value = 2166136261; ctypes.c_uint32.in_dll(lib, 'heap').value = HEAP
    m.call(0x49ee60); lib.f49ee60()
    d = []
    for lo, n in RANGES:
        x = bytes(u.mem_read(lo, n)); y = ctypes.string_at(base + lo, n)
        if x != y: d += [(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value
    seen |= state['seen']; modes.add(word(0x221d364)); names.add(len(cstr(0x52f068)))
    if d or hc != state['h']: bad.append((case, state['h'], hc, d[:6]))
print('cases %d, distinct callees %d, modes %s, name lengths %d, mismatches %d'
      % (CASES, len(seen), sorted(modes), len(names), len(bad)), bad[:3])
sys.exit(1 if bad or len(seen) != len(NARG) else 0)
