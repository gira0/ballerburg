#!/usr/bin/env python3
"""0x4163f0 (victory and defeat check): calls with their arguments and every byte of the player records of the
C equal those of the original on 30000 random match states.

  python3 -I tools_src/p903_check_victory.py --selfcheck

0x4210e0 (has this player a building of a type), 0x4174b0 and 0x498cc0 are replaced by the same stubs on both
sides. No game bytes are printed or stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

src = open(R + 'decomp/P9.03/P9_03.c').read()
a = src.index('#define PLR(a, q)'); block = src[a:src.index('#undef PLR', a)]
open(T + '/x.c', 'w').write("""#include <stdint.h>
#include <string.h>
#include "arena.h"
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#ifndef MI32
#define MI32(a) (*(int32_t *)(arena + (a)))
#endif
uint8_t arena[ARENA_SIZE];
uint32_t seed, h, calls, often;
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static uint32_t mix(uint32_t a){ uint32_t x = seed ^ (a * 2654435761u) ^ (calls * 40503u); x ^= x >> 13; x *= 1274126177u; return x ^ (x >> 16); }
int8_t f4210e0(int32_t p, int32_t t, int32_t m){ calls++; put(1); put(p); put(t); put(m); return mix(p * 64 + t) % 16 < often; }
void f4174b0(void){ calls++; put(2); }
void f498cc0(int32_t s){ calls++; put(3); put(s); }
""" + block)
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.03',
                T + '/x.c', '-o', T + '/x.so', '-Wl,-Bsymbolic'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
RANGES = [(0x2378000, 0x1000), (0x237f000, 0x6000), (0x2399000, 0x3000), (0x534000, 0x1000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 10**8
state = {}
def put(x):
    state['h'] = ((state['h'] ^ (x & 0xffffffff)) * 16777619) & 0xffffffff
def mix(a):
    x = (state['seed'] ^ (a * 2654435761) ^ (state['calls'] * 40503)) & 0xffffffff
    x ^= x >> 13; x = (x * 1274126177) & 0xffffffff; return x ^ (x >> 16)
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<4i', uc.mem_read(esp, 16)); back = s[0] & 0xffffffff
    state['calls'] += 1
    if addr == 0x4210e0:
        p, t, f = s[1] & 0xff, s[2] & 0xff, s[3] & 0xff
        put(1); put(p); put(t); put(f); uc.reg_write(UC_X86_REG_EAX, int(mix(p * 64 + t) % 16 < state['often']))
    elif addr == 0x4174b0: put(2); state['end'] += 1
    else: put(3); put(s[1]); state['screen'] += 1
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in (0x4210e0, 0x4174b0, 0x498cc0):
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))

def w8(a, v): u.mem_write(a, bytes([v & 0xff]))
def w16(a, v): u.mem_write(a, struct.pack('<H', v & 0xffff))
def w32(a, v): u.mem_write(a, struct.pack('<I', v & 0xffffffff))

CASES = 30000
bad = []; ends = 0; screens = 0; outcome = {}
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear()
    state.update(seed=r.getrandbits(32), h=2166136261, calls=0, often=r.choice([0, 1, 4, 8, 12, 15, 16]), end=0, screen=0)
    for lo, n in ((0x2378000, 0x1000), (0x237f000, 0x6000), (0x2399000, 0x3000)):
        u.mem_write(lo, r.getrandbits(8 * n).to_bytes(n, 'little'))
    c77 = r.randrange(4); L = c77 * 0x144; me = r.randrange(4)
    w8(0x2378c77, c77); w8(0x2399881 + L, me)
    w8(0x534e84, r.choice([0] * 30 + [1, 0x80]))
    w32(0x2378c7c, r.choice([0, 0, 0, 1, 2]))
    w8(0x2378ca2, r.choice([0, 0, 1, 2]))
    w8(0x2378c75, r.choice([0, 1, 2, 4, 5, 5, 6, 7, 8, 9, 0x80]))
    w8(0x2378c76, r.choice([0, 2, 2, 8, 9, 20, 0x90]))
    t = r.choice([0, 100, 1000, 3000, 20000, -100])
    w32(0x2378c54, t * 16)
    w8(0x239997f + L, r.choice([1, 20, 100, 255]))
    w8(0x2399989 + L, r.choice([0, 0, 1, 3, 5, 15, r.randrange(256)]))
    w32(0x239998c + L, r.choice([0, 500, -5])); w8(0x2399990 + L, r.choice([0, 10, 200])); w8(0x2399991 + L, r.choice([0, 10, 255]))
    w8(0x239b377, r.choice([0, 0x10, 5]))
    same = r.random() < 0.3
    for q in range(4):
        P = q * 0x160c
        w16(0x2399992 + q * 2 + L, r.choice([0, 0, 1, 3, 0x0fff, 0x8000, r.getrandbits(16)]))
        w16(0x239999a + q * 2 + L, r.choice([0, 0, 1, 3, 0x0fff, r.getrandbits(12)]))
        w8(0x239992c + q + L, r.choice([0, 1, 2, 0xff]))
        w8(0x2380a1c + P, q // 2 if same else r.randrange(4))
        w8(0x2380a1d + P, r.choice([0, 0, 1, 0xff]))
        w8(0x237f495 + P, r.choice([0, 0, 1, 3, 200]))
        w32(0x237f420 + P, r.choice([0, 400, 600, -10])); w16(0x237f4a8 + P, r.choice([0, 5, 50, 300, -1]))
        w32(0x237f42c + P, r.choice([0, 0x400, r.getrandbits(32)]))
        for j in range(4):
            w16(0x23998a4 + L + q * 8 + j * 2, r.choice([0, 0, 0, 0, 0, 0, 0, 5, -1]))
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    for nm, v in (('seed', state['seed']), ('h', 2166136261), ('calls', 0), ('often', state['often'])):
        ctypes.c_uint32.in_dll(lib, nm).value = v
    m.call(0x4163f0); lib.f4163f0()
    d = []
    for lo, n in RANGES:
        x = bytes(u.mem_read(lo, n)); y = ctypes.string_at(base + lo, n)
        if x != y: d += [(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
    ends += state['end']; screens += state['screen']
    key = u.mem_read(0x2380a1d + me * 0x160c, 1)[0]; outcome[key] = outcome.get(key, 0) + 1
    if d or hc != state['h'] or cc != state['calls']: bad.append((case, state['calls'], cc, d[:6]))
print('cases %d, ends %d, screen changes %d, results of the player %s, mismatches %d'
      % (CASES, ends, screens, sorted(outcome.items())[:4], len(bad)), bad[:4])
sys.exit(1 if bad else 0)
