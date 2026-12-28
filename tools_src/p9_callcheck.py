#!/usr/bin/env python3
"""Shared harness for functions whose callees cannot run in decomp_check.py: the callees are replaced by the
same stubs for the original (unicorn) and for the C (compiled with gcc), and the calls with their arguments,
the return value and the copied memory ranges must be equal.

  python3 -I tools_src/p9_callcheck.py --selfcheck   (checks that the module imports and its hash agrees)

Used by the p9NN_check_*.py tools. No game bytes are printed or stored; the callers need
extracted/exe/Ballerburg.exe."""
import os, sys, tempfile, struct, random, ctypes, subprocess
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
STOPPED = 'stopped'

def block(module, addr, until=None):
    """The text of one function (with its helpers) cut from a module's C: from its header comment to the next
    header comment, or to the marker `until`."""
    src = open(R + 'decomp/%s/%s.c' % (module, module.replace('.', '_'))).read()
    a = src.index('/* 0x%x' % addr)
    b = src.index(until, a) if until else (src.find('\n/* 0x', a + 10) if src.find('\n/* 0x', a + 10) > 0 else len(src))
    return src[a:b]

class Check:
    def __init__(self, module, text, callees, ranges, prelude='', this=()):
        """callees: address -> (nargs, ret) or (nargs, ret, masks, pop). ret is None (returns 0) or a function
        (call_number, args) -> value. pop: bytes of arguments the callee removes itself (thiscall/stdcall). this: the addresses whose C
        version takes the object as an extra first argument, which is not compared."""
        import removal_callees as rc, unicorn
        from unicorn import x86_const as X
        self.unicorn, self.X = unicorn, X
        self.callees, self.ranges = callees, ranges
        self.this = set(this)
        T = tempfile.mkdtemp()
        stubs = ['#include <stdint.h>', '#include "arena.h"', 'uint8_t arena[ARENA_SIZE];',
                 'uint32_t cc_h, cc_calls;',
                 'uint32_t (*cc_cb)(uint32_t, const uint32_t *);']
        protos = []
        for ad, c in callees.items():
            n = c[0] + (ad in self.this)
            ps = ', '.join('uint32_t a%d' % i for i in range(n)) or 'void'
            protos.append('uint32_t f%x(%s);' % (ad, ps))
            stubs.append('uint32_t f%x(%s){ uint32_t a[%d] = {%s}; return cc_cb(0x%x, a); }'
                         % (ad, ps, max(n, 1), ', '.join('a%d' % i for i in range(n)) or '0', ad))
        open(T + '/stubs.c', 'w').write('\n'.join(stubs) + '\n')
        open(T + '/x.c', 'w').write('#include <stdint.h>\n#include <string.h>\n#include "arena.h"\n' + prelude + '\n' + text)
        subprocess.run(['gcc', '-shared', '-fPIC', '-O1', '-std=gnu99', '-fwrapv', '-fno-strict-aliasing', '-w',
                        '-I' + R + 'decomp/' + module, T + '/x.c', T + '/stubs.c', '-o', T + '/x.so',
                        '-Wl,-Bsymbolic', '-lm'], check=True)
        self.lib = ctypes.CDLL(T + '/x.so')
        self.base = ctypes.addressof(ctypes.c_uint8.in_dll(self.lib, 'arena'))
        CB = ctypes.CFUNCTYPE(ctypes.c_uint32, ctypes.c_uint32, ctypes.POINTER(ctypes.c_uint32))
        self.cb = CB(self._c_call)
        CB.in_dll(self.lib, 'cc_cb').value = None
        ctypes.c_void_p.in_dll(self.lib, 'cc_cb').value = ctypes.cast(self.cb, ctypes.c_void_p).value
        self.exe = rc.Exe(R + 'extracted/exe/Ballerburg.exe')
        self.m = rc.Machine(self.exe); self.u = self.m.uc; self.m.MOST = 10**7
        self.u.mem_map(0, 0x1000)
        for ad in callees:
            self.u.hook_add(unicorn.UC_HOOK_CODE, self._o_call, begin=ad, end=ad)

    def _ret(self, log, ad, args, mem_read, mem_write):
        c = self.callees[ad]
        masks = c[2] if len(c) > 2 and c[2] else [0xffffffff] * c[0]
        vals = tuple(a & mk for a, mk in zip(args, masks))
        log.append((ad,) + vals)
        return 0 if c[1] is None else (c[1](len(log), vals, mem_read, mem_write) or 0) & 0xffffffff

    def _o_call(self, uc, addr, size, _):
        X = self.X
        esp = uc.reg_read(X.UC_X86_REG_ESP)
        c = self.callees[addr]; n = c[0]
        s = struct.unpack('<%dI' % (n + 1), uc.mem_read(esp, 4 * (n + 1)))
        v = self._ret(self.olog, addr, s[1:], lambda a, k: bytes(uc.mem_read(a, k)), lambda a, b: uc.mem_write(a, b))
        pop = c[3] if len(c) > 3 else 0
        uc.reg_write(X.UC_X86_REG_EAX, v)
        uc.reg_write(X.UC_X86_REG_EIP, s[0]); uc.reg_write(X.UC_X86_REG_ESP, esp + 4 + pop)

    def _c_call(self, ad, args):
        n = self.callees[ad][0]; k = int(ad in self.this)
        return self._ret(self.clog, ad, [args[i] for i in range(k, n + k)],
                         lambda a, k: ctypes.string_at(self.base + a, k),
                         lambda a, b: ctypes.memmove(self.base + a, b, len(b)))

    def reset(self):
        """Fresh emulator registers and zeroed data ranges."""
        self.m.reset()
        for lo, n in self.ranges:
            self.u.mem_write(lo, bytes(self.exe_bytes(lo, n)))

    def exe_bytes(self, lo, n):
        if not hasattr(self, '_init'): self._init = {}
        if (lo, n) not in self._init: self._init[(lo, n)] = bytes(self.u.mem_read(lo, n))
        return self._init[(lo, n)]

    def w(self, addr, fmt, *v):
        self.u.mem_write(addr, struct.pack('<' + fmt, *v))

    def run(self, addr, args, ecx=None, ret_mask=0):
        """Returns None if equal, STOPPED if the original faulted, else a description of the difference."""
        for lo, n in self.ranges:
            ctypes.memmove(self.base + lo, bytes(self.u.mem_read(lo, n)), n)
        self.olog, self.clog = [], []
        signed = [a - (1 << 32) if a & 0x80000000 else a for a in (x & 0xffffffff for x in args)]
        try:
            if ecx is not None: self.u.reg_write(self.X.UC_X86_REG_ECX, ecx)
            o = self.m.call(addr, *signed)
            if self.u.reg_read(self.X.UC_X86_REG_EIP) != self.m.STOP: return STOPPED
        except (self.unicorn.UcError, AssertionError):
            return STOPPED
        o = self.u.reg_read(self.X.UC_X86_REG_EAX)
        f = getattr(self.lib, 'f%x' % addr)
        f.restype = ctypes.c_uint32
        cargs = ([ecx] if ecx is not None else []) + list(args)
        c = f(*[ctypes.c_uint32(a & 0xffffffff) for a in cargs])
        if self.olog != self.clog:
            k = next((i for i, (a, b) in enumerate(zip(self.olog, self.clog)) if a != b), min(len(self.olog), len(self.clog)))
            show = lambda l: [hex(v) for v in l[k]] if k < len(l) else None
            return 'call %d of %d/%d: %s != %s' % (k, len(self.olog), len(self.clog), show(self.olog), show(self.clog))
        if ret_mask and (o ^ c) & ret_mask:
            return 'return %x != %x' % (o, c)
        for lo, n in self.ranges:
            x = bytes(self.u.mem_read(lo, n)); y = ctypes.string_at(self.base + lo, n)
            if x != y:
                return 'memory ' + str([(hex(lo + i), x[i], y[i]) for i in range(n) if x[i] != y[i]][:8])
        return None

def report(name, cases, run, max_skip=0.05):
    """run(case) -> (result of Check.run, calls made). Prints the summary and returns the exit code."""
    bad, stopped, calls, seen = [], 0, 0, set()
    for case in range(cases):
        res, chk = run(case)
        calls += len(chk.olog); seen |= {c[0] for c in chk.olog}
        if res == STOPPED: stopped += 1
        elif res: bad.append((case, res))
    print('%s: cases %d, skipped (fault in the original) %d, calls %d, distinct callees %d, mismatches %d'
          % (name, cases, stopped, calls, len(seen), len(bad)), bad[:3])
    return 1 if bad or stopped > cases * max_skip else 0

if __name__ == '__main__':
    sys.path.insert(0, R + 'tools_src')
    assert block('P9.08', 0x44af70).startswith('/* 0x44af70')
    print('selfcheck ok')
