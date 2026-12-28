#!/usr/bin/env python3
"""0x46d9e0 (building of the game set-up screen): the calls of the C, with their arguments and string objects,
and every global, widget record and menu structure equal those of the original.

  python3 -I tools_src/p911_check_setup.py --selfcheck

The allocator, renderer, string and widget calls are stubs.
Needs extracted/exe/Ballerburg.exe."""
import os, sys, random, struct
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import p9_callcheck as cc

M = 0xffffffff
HEAP, MENU, FAKE = 0x2600000, 0x2640000, 0x2590000     # allocations, the structure at *0x52dcb4, strings
TIME = 0x2591100                                       # stand-in for the timeGetTime import
SEED = 0
heap = {}

def alloc(side, n):
    a = heap.get(side, HEAP); heap[side] = a + ((n + 15) & ~15) + 16
    return a

# callee: (number of C arguments, argument removed by the callee in bytes, C takes the object first)
C = {0x4a1fb0: (1, 0, False), 0x4d0315: (3, 0, False), 0x4a2100: (2, 0, False), 0x4b9124: (1, 0, False),
     0x4d2b3f: (1, 0, False), 0x4b925e: (5, 20, False), 0x499af0: (0, 0, False), 0x499b40: (1, 0, False),
     0x47e6c0: (2, 4, True), 0x47e8a0: (2, 4, True), 0x47e4c0: (3, 8, True), 0x47e4a0: (2, 4, True),
     0x47e890: (0, 0, False), 0x47ddc0: (2, 4, True), 0x47dc20: (2, 4, True), 0x47de70: (2, 4, True),
     0x47dc80: (2, 4, True), 0x47dc40: (1, 0, True), 0x471240: (1, 0, True), 0x471250: (1, 0, True),
     0x4d2e04: (0, 0, False), 0x4674b0: (2, 0, False), 0x4693a0: (2, 0, False), 0x4b9630: (3, 0, False),
     0x4cbb10: (0, 0, False), 0x49af30: (0, 0, False), 0x499450: (0, 0, False), 0x42e100: (0, 0, False),
     0x46d740: (0, 0, False), 0x466560: (0, 0, False), 0x466640: (0, 0, False), 0x468e20: (0, 0, False),
     0x47c6c0: (0, 0, False), TIME: (0, 0, False)}

def local(v):                  # a stack local of the original or its stand-in in the C
    return M if v >= 0x26ff000 else v

class Check(cc.Check):
    def _o_call(self, uc, addr, size, _):
        X = self.X
        n, pop, this = C[addr]
        esp = uc.reg_read(X.UC_X86_REG_ESP)
        s = struct.unpack('<%dI' % (n + 1), uc.mem_read(esp, 4 * (n + 1)))
        args = list(s[1:])
        if this: args = [uc.reg_read(X.UC_X86_REG_ECX)] + args[:n - 1]
        v = self._ret(self.olog, addr, args, lambda a, k: bytes(uc.mem_read(a, k)), lambda a, b: uc.mem_write(a, b))
        uc.reg_write(X.UC_X86_REG_EAX, v)
        uc.reg_write(X.UC_X86_REG_EIP, s[0]); uc.reg_write(X.UC_X86_REG_ESP, esp + 4 + pop)

    def _ret(self, log, ad, args, read, write):
        side = 0 if log is self.olog else 1
        vals = list(args)
        for i in ([0] if C[ad][2] else []):
            vals[i] = local(vals[i])
        d32 = lambda a: struct.unpack('<I', read(a, 4))[0]
        p32 = lambda a, v: write(a, struct.pack('<I', v & M))
        ret = 0
        if ad == 0x4d0315:                     # CString::Format into a local
            vals[0] = M
            if vals[1] == 0x52a070: vals[2] = 0
            p32(args[0], FAKE + 0x40 * (len(log) % 64))
        elif ad == 0x4b925e:                   # vector constructor: give some elements a buffer already
            rr = random.Random(SEED + len(log))
            for i in range(args[2]):
                kind = rr.choice([None, None, 0, 1, 2, 0xff])
                if kind is None: continue
                buf = alloc(side, 64) + 1
                write(buf - 1, bytes([kind]))
                p32(args[0] + 16 * i + 4, buf); p32(args[0] + 16 * i + 0xc, rr.choice([0, 3, 31, 64]))
        elif ad == 0x4a2100: ret = 0x1000 + len(log)
        elif ad in (0x4b9124, 0x4d2b3f): ret = alloc(side, args[0])
        elif ad == 0x499af0: ret = alloc(side, 0x80)
        elif ad == 0x471250: ret = FAKE + 0x20 * (len(log) % 64)
        elif ad == 0x47e890: ret = 0xfffffffd if SEED % 7 else 0x7fff
        elif ad == 0x47e4c0: ret = 1
        elif ad == 0x47e8a0:                   # grow: a new buffer behind a zero reference count byte
            buf = alloc(side, args[1] + 2) + 1
            p32(args[0] + 4, buf); p32(args[0] + 0xc, args[1])
        elif ad == 0x47e6c0: p32(args[0] + 4, 0); p32(args[0] + 8, 0); p32(args[0] + 0xc, 0)
        elif ad == 0x47dc80: vals[1] = M
        elif ad == 0x47dc20: vals[1] = M
        elif ad == TIME: ret = SEED
        log.append((ad,) + tuple(vals))
        return ret

    def _c_call(self, ad, args):
        return self._ret(self.clog, ad, [args[i] for i in range(C[ad][0])],
                         lambda a, k: __import__('ctypes').string_at(self.base + a, k),
                         lambda a, b: __import__('ctypes').memmove(self.base + a, b, len(b)))

RANGES = [(HEAP, 0x20000), (MENU, 0x1000), (FAKE, 0x2000), (0x518000, 0x1000), (0x520000, 0x3000),
          (0x52a000, 0x1000), (0x52c000, 0x4000), (0x535000, 0x3000), (0x218f000, 0x1000), (0x2191000, 0x2000),
          (0x21e7000, 0x1000), (0x2219000, 0x2000), (0x221d000, 0x1000), (0x4ed000, 0x1000)]
helpers = open(cc.R + 'decomp/P9.11/P9_11.c').read()
def cut(a, b):
    i = helpers.index(a); return helpers[i:helpers.index(b, i)]
text = cc.block('P9.11', 0x46d9e0)
prelude = ''.join('uint32_t f%x();\n' % a for a in C) + '''#define lib_malloc f4b9124
#define lib_timeGetTime f2591100
''' + cut('static void str_assign_k(uint32_t obj, uint32_t src) {', '\n/* ') + \
    cut('#define SCR_STR', '/* 0x46d9e0') + '\n'
chk = Check('P9.11', text, {a: (n, None) for a, (n, p, t) in C.items()}, RANGES, prelude=prelude)
chk.m.MOST = 10**9

def case(n):
    global SEED
    r = random.Random(n); chk.reset(); w = chk.w; SEED = r.getrandbits(31); heap.clear()
    w(0x4ed800, 'I', TIME)
    for a in (0x2192104, 0x2192108, 0x219210c):
        w(a, 'I', r.choice([0, 0x1234]))
    w(0x52dcb4, 'I', MENU)
    w(0x518e30, 'I', r.choice([0x10, 0x20]))
    w(0x2191e74, 'I', r.randrange(3))
    w(0x21e7154, 'I', r.randrange(2))
    w(0x221d384, 'I', r.randrange(4))
    w(MENU + 0x10, 'I', r.choice([4, 0]))
    w(MENU + 0xb0, 'I', r.randrange(8))
    s = r.choice([0, 1])
    if s:                                            # a string that is already in the object at +0xd8
        length = r.randrange(20)
        w(MENU + 0xdc, 'III', MENU + 0x801, length, 31)
        chk.u.mem_write(MENU + 0x800, bytes([r.choice([0, 1, 0xff])]) + bytes(r.randrange(1, 128) for _ in range(length)) + b'\0')
    for k in range(5):                               # player slots
        for o in (0x94, 0x95, 0x96, 0x97, 0x99, 0x9b, 0x367):
            w(0x2219b00 + 0x48 * k + o, 'B', r.choice([0xff, 0xfe, 0, 1, 2]))
    return chk.run(0x46d9e0, ()), chk

if __name__ == '__main__':
    sys.exit(cc.report('0x46d9e0', 300, case))
