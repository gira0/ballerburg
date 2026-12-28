#!/usr/bin/env python3
"""0x4019b0 (move a shot over the terrain): the calls, the result and every byte of the shot record and the
working globals of the C equal those of the original on 40000 random steps.

  python3 -I tools_src/p901_check_march.py --selfcheck

0x402970, 0x402b40 and 0x403820 are replaced by the same stubs on both sides. No game bytes are printed or
stored; needs extracted/exe/Ballerburg.exe."""
import os, sys, tempfile, struct, random, ctypes, subprocess, math
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
T = tempfile.mkdtemp()
sys.path.insert(0, R + 'tools_src')
import removal_callees as rc, unicorn
from unicorn.x86_const import *

src = open(R + 'decomp/P9.01/P9_01.c').read()
a = src.index('#define DAT_00534e8c'); block = src[a:src.index('#undef DAT_00534e8c', a)]
open(T + '/x.c', 'w').write("""#include <stdint.h>
#include <stdlib.h>
#include "arena.h"
#ifndef MI16
#define MI16(a) (*(int16_t *)(arena + (a)))
#endif
#ifndef MI32
#define MI32(a) (*(int32_t *)(arena + (a)))
#endif
uint8_t arena[ARENA_SIZE];
uint32_t seed, h, calls, refuse;
static void put(uint32_t a){ h = (h ^ a) * 16777619u; }
static void begin(uint32_t a){ calls++; put(a); put(M32(0x2385124)); put(M32(0x2385120)); put(M16(0x2385120 + 2)); }
uint32_t f402970(void){ begin(0x402970); return calls % 7 < refuse ? 0xffffffffu : 0; }
uint32_t f402b40(void){ begin(0x402b40); return 0; }
void f403820(uint32_t id){ begin(0x403820); put(id); }
""" + block)
subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-w', '-I' + R + 'decomp/P9.01',
                T + '/x.c', '-o', T + '/x.so', '-Wl,-Bsymbolic'], check=True)
lib = ctypes.CDLL(T + '/x.so')

exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
HEIGHT, WATER, SHOT = 0x2600000, 0x2610000, 0x2385100
RANGES = [(0x2385000, 0x1000), (0x2398000, 0x2000), (0x23b4000, 0x1000), (0x23b8000, 0x1000), (0x23c1000, 0x1000),
          (0x534000, 0x1000), (HEIGHT, 0x8000), (WATER, 0x2000)]
m = rc.Machine(exe); u = m.uc; m.MOST = 200000
state = {}
def put(x):
    state['h'] = ((state['h'] ^ (x & 0xffffffff)) * 16777619) & 0xffffffff
def word(a): return struct.unpack('<I', u.mem_read(a, 4))[0]
def hook(uc, addr, size, _):
    esp = uc.reg_read(UC_X86_REG_ESP)
    s = struct.unpack('<2I', uc.mem_read(esp, 8)); back = s[0]
    state['calls'] += 1
    put(addr); put(word(SHOT + 0x24)); put(word(SHOT + 0x20)); put(struct.unpack('<H', u.mem_read(SHOT + 0x22, 2))[0])
    if addr == 0x402970:
        uc.reg_write(UC_X86_REG_EAX, 0xffffffff if state['calls'] % 7 < state['refuse'] else 0)
    elif addr == 0x403820: put(s[1])
    else: uc.reg_write(UC_X86_REG_EAX, 0)
    uc.reg_write(UC_X86_REG_EIP, back); uc.reg_write(UC_X86_REG_ESP, esp + 4)
for ad in (0x402970, 0x402b40, 0x403820):
    u.hook_add(unicorn.UC_HOOK_CODE, hook, begin=ad, end=ad)
base = ctypes.addressof(ctypes.c_uint8.in_dll(lib, 'arena'))
lib.f4019b0.argtypes = [ctypes.c_uint32, ctypes.c_int32]; lib.f4019b0.restype = ctypes.c_int32

# a few fixed height fields: rolling hills, a flat plain, noise
def field(kind, r):
    out = []
    for i in range(0x4000):
        z, x = divmod(i, 128)
        if kind == 0: v = int(300 * math.sin(x / 3.0) * math.cos(z / 5.0)) + r.randrange(-20, 20)
        elif kind == 1: v = 0
        elif kind == 2: v = r.randrange(-400, 400)
        else: v = r.randrange(-3000, 3000)
        out.append(v)
    return struct.pack('<%dh' % len(out), *out)
FIELDS = [field(k, random.Random(k)) for k in range(4)]
WET = bytes(random.Random(9).choice([0, 0x80, 1, 0x7f]) for _ in range(0x2000))

def s16(v): return max(-32768, min(32767, v))
CASES = 40000
bad = []; kinds = {}; skipped = 0
for case in range(CASES):
    r = random.Random(case)
    m.reset(); state.clear()
    state.update(h=2166136261, calls=0, refuse=r.choice([0, 0, 0, 1, 7]))
    for lo, n in RANGES[:5]: u.mem_write(lo, bytes(n))
    u.mem_write(HEIGHT, FIELDS[r.randrange(4)]); u.mem_write(WATER, WET)
    u.mem_write(0x2398518, struct.pack('<I', HEIGHT)); u.mem_write(0x2399870, struct.pack('<I', WATER))
    u.mem_write(0x534e8c, struct.pack('<I', r.choice([0x8000, 0x4000, 0x80000000, word(0x534e8c)])))
    edge = r.random()
    def pos():
        if edge < 0.15: return r.choice([-1, 1]) * r.randrange(28000, 32768)
        if edge < 0.3: return r.randrange(-40, 40) * 0x400 + r.choice([-1, 0, 1, 0x3ff])
        return r.randrange(-30000, 31000)
    x, z = s16(pos()), s16(pos())
    y = r.choice([r.randrange(-300, 900), r.randrange(0, 2000), r.randrange(-3000, 6000)])
    step = r.choice([1, 40, 300, 900, 2000, 6000])
    nx = r.choice([x, x + r.randrange(-step, step + 1), x + step, x - step])
    nz = r.choice([z, z + r.randrange(-step, step + 1), z + step, z - step, z + (nx - x)])
    ny = y - r.choice([0, r.randrange(0, step + 1), r.randrange(0, 1500), -r.randrange(0, 200), 40000])
    wrap = lambda v: ((v + 0x8000) & 0xffff) - 0x8000
    u.mem_write(SHOT + 6, struct.pack('<3h', wrap(nx), s16(ny), wrap(nz)))
    u.mem_write(SHOT + 0x18, struct.pack('<3h', x, s16(y), z))
    mode = r.choice([0, 1, 1, 2])
    ctypes.memset(base, 0, 0x2700000)
    for lo, n in RANGES: ctypes.memmove(base + lo, bytes(u.mem_read(lo, n)), n)
    ctypes.c_uint32.in_dll(lib, 'h').value = 2166136261; ctypes.c_uint32.in_dll(lib, 'calls').value = 0
    ctypes.c_uint32.in_dll(lib, 'refuse').value = state['refuse']
    try:
        res = m.call(0x4019b0, SHOT, mode)
        if u.reg_read(UC_X86_REG_EIP) != m.STOP: raise unicorn.UcError(0)
    except Exception:                                    # division fault or endless walk in the original
        skipped += 1; continue
    got = lib.f4019b0(SHOT, mode)
    d = []
    for lo, n in RANGES[:6]:
        p = bytes(u.mem_read(lo, n)); q = ctypes.string_at(base + lo, n)
        if p != q: d += [(hex(lo + i), p[i], q[i]) for i in range(n) if p[i] != q[i]]
    hc = ctypes.c_uint32.in_dll(lib, 'h').value; cc = ctypes.c_uint32.in_dll(lib, 'calls').value
    k = hex(word(SHOT + 0x24)); kinds[k] = kinds.get(k, 0) + 1
    if d or (res & 0xffffffff) != (got & 0xffffffff) or hc != state['h'] or cc != state['calls']:
        bad.append((case, mode, res, got, state['calls'], cc, d[:8]))
print('cases %d, skipped (fault in the original) %d, hit kinds %s, mismatches %d'
      % (CASES, skipped, sorted(kinds.items()), len(bad)), bad[:3])
sys.exit(1 if bad or skipped > CASES // 20 else 0)
