#!/usr/bin/env python3
"""Show which window message reaches SafeLoadLibrary (0x40bdac) in CBS.exe, and the Borland locale suffix (P2.10d).

Checked from the PE bytes only:
  - the dispatch in the window procedure 0x443970, evaluated for every message number 0..0xffff;
  - the handler 0x443cee: magic number, two flag tests, DLL and export name, and the thunks it calls;
  - all E8/E9 callers and stored copies of 0x40bdac, and the only write of the flag at +0x8e;
  - the locale helper 0x404f48: imports in call order, LCTYPE, registry keys and load flags.

Usage:  python3 -I tools_src/cbs_vcltest_path.py [--selfcheck] [CBS.exe]
Read-only, standard library only; prints names and addresses, no game bytes.
"""
import os
import struct
import sys

EXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'CBS.exe')
LOADER, WNDPROC, DISPATCH, HANDLER, LOCALE = 0x40bdac, 0x443970, 0x4439ea, 0x443cee, 0x404f48
M = 0xffffffff


class Image:
    def __init__(self, path):
        with open(path, 'rb') as f:
            self.d = d = f.read()
        pe, = struct.unpack_from('<I', d, 0x3c)
        nsec, = struct.unpack_from('<H', d, pe + 6)
        optsz, = struct.unpack_from('<H', d, pe + 20)
        self.base, = struct.unpack_from('<I', d, pe + 24 + 28)
        self.secs = [struct.unpack_from('<8sIIII', d, pe + 24 + optsz + 40 * i) for i in range(nsec)]
        self.imports = {}
        o = self.off(self.base + struct.unpack_from('<I', d, pe + 24 + 104)[0])
        while True:
            oft, _, _, name, ft = struct.unpack_from('<5I', d, o)
            if not name:
                break
            i = 0
            while True:
                v = self.u32(self.base + (oft or ft) + 4 * i)
                if not v:
                    break
                if not v >> 31:
                    self.imports[self.base + ft + 4 * i] = self.cstr(self.base + v + 2)
                i += 1
            o += 20

    def off(self, va):
        r = va - self.base
        for _, _, rva, rs, rp in self.secs:
            if rva <= r < rva + rs:
                return r - rva + rp
        raise ValueError('VA %#x has no file data' % va)

    def bytes(self, va, n):
        o = self.off(va)
        return self.d[o:o + n]

    def u32(self, va):
        return struct.unpack('<I', self.bytes(va, 4))[0]

    def cstr(self, va):
        o = self.off(va)
        return self.d[o:self.d.index(b'\0', o)].decode('latin1')

    def call(self, va):
        """Target of the E8 call at va, and the import name if the target is a jmp [IAT] thunk."""
        assert self.bytes(va, 1) == b'\xe8', hex(va)
        t = (va + 5 + self.u32(va + 1)) & M
        thunk = self.imports.get(self.u32(t + 2)) if self.bytes(t, 2) == b'\xff\x25' else None
        return t, thunk

    def code(self):
        _, _, rva, rs, rp = self.secs[0]
        return self.d[rp:rp + rs], self.base + rva


def dispatch(im, msg):
    """Run the cmp/sub/add/dec/jcc chain for one message; return the handler address it ends in."""
    pc, eax, a, b = DISPATCH, msg, 0, 0
    s = lambda v: v - (1 << 32) if v >> 31 else v
    for _ in range(64):
        c = im.bytes(pc, 7)
        op = c[0]
        if c[:2] in (b'\x83\xf8', b'\x83\xe8', b'\x83\xc0'):        # cmp/sub/add eax, imm8
            v, n = struct.unpack('<b', c[2:3])[0] & M, 3
            op = {0xf8: 0x3d, 0xe8: 0x2d, 0xc0: 0x05}[c[1]]
        elif op in (0x3d, 0x2d, 0x05):                              # cmp/sub/add eax, imm32
            v, n = struct.unpack('<I', c[1:5])[0], 5
        elif op == 0x48:                                            # dec eax (ZF only is used after it)
            v, n, op = 1, 1, 0x2d
        elif op in (0x7f, 0x72, 0x74, 0x77) or c[:2] in (b'\x0f\x8f', b'\x0f\x84', b'\x0f\x82', b'\x0f\x87'):
            if op == 0x0f:
                cc, n, rel = c[1] & 15, 6, struct.unpack('<i', c[2:6])[0]
            else:
                cc, n, rel = op & 15, 2, struct.unpack('<b', c[1:2])[0]
            take = {0xf: s(a) > s(b), 4: a == b, 2: a < b, 7: a > b}[cc]
            pc += n + (rel if take else 0)
            continue
        elif op == 0xe9:
            return pc + 5 + struct.unpack('<i', c[1:5])[0]
        elif c[:3] == b'\xff\x24\x85':                              # jmp [eax*4 + table]
            return im.u32(struct.unpack('<I', c[3:7])[0] + 4 * eax)
        else:
            return pc                                               # first instruction of a handler
        if op == 0x05:                                              # flags after add are only read as ZF
            eax = (eax + v) & M
            a, b = eax, 0
        else:
            a, b = eax, v
            if op == 0x2d:
                eax = (eax - v) & M
        pc += n
    raise AssertionError('dispatch did not end')


def analyse(path):
    im = Image(path)
    code, va0 = im.code()
    res = {}
    callers = [va0 + i for i in range(len(code) - 5) if code[i] in (0xe8, 0xe9)
               and (va0 + i + 5 + struct.unpack_from('<I', code, i + 1)[0]) & M == LOADER]
    res['callers'] = callers
    res['stored'] = im.d.count(struct.pack('<I', LOADER))
    res['messages'] = [m for m in range(0x10000) if dispatch(im, m) == HANDLER]
    # cmp dword [eax], magic / cmp byte [eax+allow], 0 / cmp dword [eax+lib], 0
    assert im.bytes(0x443cf4, 2) == b'\x81\x38' and im.bytes(0x443d03, 2) == b'\x80\xb8'
    assert im.bytes(0x443d13, 2) == b'\x83\xb8'
    res['magic'] = im.u32(0x443cf6)
    allow = res['allow'] = im.u32(0x443d05)
    res['lib'] = im.u32(0x443d15)
    assert im.bytes(0x443d1c, 1) == b'\xba' and im.bytes(0x443d21, 1) == b'\xb8' and im.bytes(0x443d42, 1) == b'\x68'
    res['errormode'] = im.u32(0x443d1d)
    res['dll'] = im.cstr(im.u32(0x443d22))
    res['export'] = im.cstr(im.u32(0x443d43))
    assert im.call(0x443d26)[0] == LOADER
    res['resolve'] = im.call(0x443d51)[1]
    # mov byte [reg32+allow], imm8 with any base register
    res['allow_writes'] = [(va0 + i, code[i + 6]) for i in range(len(code) - 7)
                           if code[i] == 0xc6 and code[i + 1] & 0xf8 == 0x80
                           and struct.unpack_from('<I', code, i + 2)[0] == allow]
    # locale helper
    sites = (0x404f64, 0x404f82, 0x404fa0, 0x404fda, 0x404ff8, 0x40500e, 0x405026, 0x405033, 0x405039,
             0x405064, 0x40509b, 0x4050ab, 0x4050c1, 0x4050d1, 0x4050e5, 0x4050f5)
    res['locale_calls'] = [im.call(v)[1] for v in sites]
    res['keys'] = [im.cstr(im.u32(v + 1)) for v in (0x404f78, 0x404f96)]
    assert im.bytes(0x405031, 2)[0] == 0x6a and im.bytes(0x40502b, 2)[0] == 0x6a
    res['lctype'] = im.bytes(0x405031, 2)[1]
    res['lcsize'] = im.bytes(0x40502b, 2)[1]
    res['separator'] = chr(im.bytes(0x405078, 1)[0])                # cmp byte [ebx], '.'
    res['loadflags'] = [im.bytes(v, 2)[1] for v in (0x4050a0, 0x4050c6, 0x4050ea)]
    # buffer at ebp-0xd, zero written at ebp-0xb: keeps two letters for the last try
    assert im.bytes(0x4050dc, 4) == b'\xc6\x45\xf5\x00' and im.bytes(0x4050bc, 3) == b'\x8d\x45\xf3'
    res['short_len'] = 0x0d - 0x0b
    return res


def selfcheck(r):
    assert r['callers'] == [0x443d26] and r['stored'] == 0
    assert r['messages'] == [0x4a]
    assert (r['magic'], r['allow'], r['lib'], r['errormode']) == (0xde534454, 0x8e, 0x90, 0x8000)
    assert (r['dll'], r['export'], r['resolve']) == ('vcltest3.dll', 'RegisterAutomation', 'GetProcAddress')
    assert r['allow_writes'] == [(0x4433b7, 1)]
    assert r['locale_calls'] == [
        'GetModuleFileNameA', 'RegOpenKeyExA', 'RegOpenKeyExA', 'RegQueryValueExA', 'RegQueryValueExA',
        'RegCloseKey', 'lstrcpyA', 'GetThreadLocale', 'GetLocaleInfoA', 'lstrlenA', 'lstrcpyA', 'LoadLibraryExA',
        'lstrcpyA', 'LoadLibraryExA', 'lstrcpyA', 'LoadLibraryExA']
    assert r['keys'] == ['Software\\Borland\\Locales', 'Software\\Borland\\Delphi\\Locales']
    assert (r['lctype'], r['lcsize'], r['separator'], r['loadflags'], r['short_len']) == (3, 5, '.', [2, 2, 2], 2)
    print('selfcheck OK: 65536 messages tried, 1 reaches the loader; 1 loader caller; 16 locale calls')


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    r = analyse(args[0] if args else EXE)
    for k, v in r.items():
        print('%-13s %s' % (k, hex(v) if isinstance(v, int) else
                            [hex(x) if isinstance(x, int) else x for x in v] if isinstance(v, list) else v))
    if '--selfcheck' in sys.argv:
        selfcheck(r)


if __name__ == '__main__':
    main()
