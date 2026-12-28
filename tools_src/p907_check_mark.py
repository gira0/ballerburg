#!/usr/bin/env python3
"""0x430a80 (ground mark): the record calls and every byte of the trail records of the C equal those of the
original on 4000 random squares.

  python3 -I tools_src/p907_check_mark.py --selfcheck

The record allocator 0x4306b0 and the list append 0x430740 are replaced by the same stubs on both sides.
No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

src = open(R + 'decomp/P9.07/P9_07.c').read()
a = src.index('void f430a80(int32_t param_1, int32_t param_2, uint32_t param_3) {')
open(T + '/x.c', 'w').write("""#include <stdint.h>
#include "arena.h"
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#ifndef MI32
#define MI32(a) (*(int32_t *)(arena + (a)))
#endif
uint8_t arena[ARENA_SIZE];
uint32_t h, calls, used, limit, first, stride;
static void put(uint32_t x){ h = (h ^ x) * 16777619u; }
int32_t f4306b0(void){ calls++; put(1); if (used >= limit) return -1; return (first + stride * used++) & 1023; }
void f430740(int32_t l, int32_t i){ calls++; put(2); put(l); put(i); }
""" + src[a:src.index('\n}\n', a) + 3])
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.07',
                T + '/x.c', '-o', T + '/x.so'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
RANGES = [(0x2378000, 0x1000), (0x237f000, 0x6000), (0x53c000, 0x25000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**8
state = {}
def put(x):
    state['h'] = ((state['h'] ^ (x & 0xffffffff)) * 16777619) & 0xffffffff
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<3I', uc.mem_read(esp, 12)); back = s[0]
    state['calls'] += 1
    if addr == 0x4306b0:
        put(1)
        if state['n'] >= state['limit']: v = -1
        else: v = (state['start'] + state['step'] * state['n']) & 1023; state['n'] += 1
        uc.reg_write(UC_X86_REG_EAX, v & 0xffffffff)
    else: put(2); put(s[1]); put(s[2]); state['lists'].add(s[1])
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in (0x4306b0, 0x430740):
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))

CASES = 4000
bad = []; calls = 0; short = 0; lists = set()
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear()
    state.update(h=2166136261, calls=0, n=0, lists=set(), start=r.randrange(1024), step=r.choice([1, 3, 7]),
                 limit=r.choice([10**6] * 9 + [r.randrange(6)]))
    for lo, n in RANGES: u.mem_write(lo, bytes(n))
    u.mem_write(0x2378c54, struct.pack('<I', r.getrandbits(32)))
    for k in range(5):                               # the castles: x0 x1 y0 y1 as words
        u.mem_write(0x237f47c + k * 0x160c, struct.pack('<4h', *[r.randrange(-30000, 30000) for _ in range(4)]))
    size = r.choice([0, 1, 40, 200, 600, 1100, 2000, r.randrange(3000)])
    edge = r.choice([0] * 20 + [32768, -32768])
    x = (edge + r.randrange(-3000, 3000)) if edge else r.choice([r.randrange(-30000, 30000), r.randrange(-8, 8) * 0x400, r.randrange(-8, 8) * 0x400 + size])
    y = r.choice([r.randrange(-30000, 30000), r.randrange(-8, 8) * 0x400, x, r.randrange(-8, 8) * 0x400 - size])
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    for nm, key in (('h', 'h'), ('calls', 'calls'), ('used', 'n'), ('limit', 'limit'), ('first', 'start'), ('stride', 'step')):
        ctypes.c_uint32.in_dll(lib, nm).value = state[key]
    m.call(0x430a80, x, y, size)
    lib.f430a80(x, y, size)
    d = []
    for lo, n in RANGES:
        p = bytes(u.mem_read(lo, n)); q = ctypes.string_at(base + lo, n)
        if p != q: d += [(hex(lo + i), p[i], q[i]) for i in range(n) if p[i] != q[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
    calls += state['calls']; short += state['limit'] < 10**6; lists |= state['lists']
    if d or hc != state['h'] or cc != state['calls']: bad.append((case, x, y, size, state['calls'], cc, d[:8], len(d)))
print('cases %d, record calls %d, lists %s, cases with a full pool %d, mismatches %d'
      % (CASES, calls, sorted(lists), short, len(bad)), bad[:3])
sys.exit(1 if bad else 0)
