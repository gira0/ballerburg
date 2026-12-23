#!/usr/bin/env python3
"""List every LoadLibrary* call site in a PE file, direct or through a jmp thunk (P2.10b).

For each import LoadLibraryA/W/ExA/ExW it reports:
  - direct sites `call [IAT slot]` (FF 15) and the immediate strings pushed just before;
  - thunk sites: `jmp [IAT slot]` stubs and every E8 call to such a stub, with the pushes before it.
A site whose name is not an immediate is printed as `?` (the name is computed at run time).

Usage:  python3 -I tools_src/loadlibrary_sites.py <file.exe> [--selfcheck]
Read-only; prints names and addresses only, no game bytes.
"""
import struct
import sys

LOADERS = (b'LoadLibraryA', b'LoadLibraryW', b'LoadLibraryExA', b'LoadLibraryExW')


def load(path):
    d = open(path, 'rb').read()
    pe = struct.unpack_from('<I', d, 0x3c)[0]
    nsec, = struct.unpack_from('<H', d, pe + 6)
    optsz, = struct.unpack_from('<H', d, pe + 20)
    opt = pe + 24
    base, = struct.unpack_from('<I', d, opt + 28)
    secs = [struct.unpack_from('<8sIIII', d, pe + 24 + optsz + 40 * i) for i in range(nsec)]

    def r2o(va):
        r = va - base
        for _, vs, rva, rs, rp in secs:
            if rva <= r < rva + max(vs, rs):
                return r - rva + rp
        return None

    def o2va(o):
        for _, vs, rva, rs, rp in secs:
            if rp <= o < rp + rs:
                return base + rva + (o - rp)
        return None

    def cstr(va):
        o = r2o(va)
        if o is None:
            return None
        e = d.find(b'\0', o, o + 260)
        if e < 0:
            return None
        s = d[o:e]
        return s.decode('latin1') if s and all(32 <= c < 127 for c in s) else None

    code = [(rp, rs, rva) for name, vs, rva, rs, rp in secs if name.startswith(b'CODE') or name.startswith(b'.text')]
    imp, = struct.unpack_from('<I', d, opt + 96 + 8)
    slots = {}
    o = r2o(base + imp)
    while True:
        oft, _, _, nm, ft = struct.unpack_from('<5I', d, o)
        if nm == 0:
            break
        t = r2o(base + (oft or ft))
        i = 0
        while True:
            v, = struct.unpack_from('<I', d, t)
            if v == 0:
                break
            if not v & 0x80000000:
                h = r2o(base + v) + 2
                n = d[h:d.index(b'\0', h)]
                if n in LOADERS:
                    slots[base + ft + 4 * i] = n.decode()
            t += 4
            i += 1
        o += 20
    return d, base, code, cstr, o2va, slots


def pushes_before(d, base, cstr, i):
    out = []
    for back in range(1, 24):
        p = i - back
        if d[p] == 0x68 and len(out) < 2:
            v, = struct.unpack_from('<I', d, p + 1)
            out.append(cstr(v) or '?')
    return out


def sites(path):
    d, base, code, cstr, o2va, slots = load(path)
    found = []  # (name, site_va, kind, pushes)
    thunks = {}
    for rp, rs, rva in code:
        for i in range(rp, rp + rs - 6):
            if d[i] == 0xFF and d[i + 1] == 0x15:
                slot, = struct.unpack_from('<I', d, i + 2)
                if slot in slots:
                    found.append((slots[slot], base + rva + (i - rp), 'direct', pushes_before(d, base, cstr, i)))
            if d[i] == 0xFF and d[i + 1] == 0x25:
                slot, = struct.unpack_from('<I', d, i + 2)
                if slot in slots:
                    thunks[o2va(i)] = slots[slot]
    for rp, rs, rva in code:
        for i in range(rp, rp + rs - 5):
            if d[i] == 0xE8:
                rel, = struct.unpack_from('<i', d, i + 1)
                tgt = (base + rva + (i - rp) + 5 + rel) & 0xffffffff
                if tgt in thunks:
                    found.append((thunks[tgt], base + rva + (i - rp), 'via-thunk', pushes_before(d, base, cstr, i)))
    return found


def main():
    args = [a for a in sys.argv[1:] if a != '--selfcheck']
    if not args:  # selfcheck without a file: use the local media
        args = ['extracted/exe/Ballerburg.exe', 'extracted/CBS.exe']
    if '--selfcheck' in sys.argv:
        for f in args:
            selfcheck_one(f)
        print('selfcheck OK')
        return
    res = sites(args[0])
    for name, va, kind, pushes in sorted(res, key=lambda x: x[1]):
        print(f'{hex(va)}  {name:14} {kind:9} pushes={pushes}')


def selfcheck_one(path):
    res = sites(path)
    if path.endswith('Ballerburg.exe'):
        direct = [r for r in res if r[2] == 'direct']
        assert len(direct) == 5, len(direct)
        constant = sorted(r[3][0] for r in direct if r[3])
        assert constant == ['CTL3D32.DLL', 'user32.dll'], constant
        # the three sites resolved in P2.10b: a generic wrapper (d3d_dll.dll is its only
        # caller's argument), a COM loader and a register-named COMCTL32 load: no immediate
        unnamed = sorted(hex(r[1]) for r in direct if not r[3])
        assert unnamed == ['0x4a18b5', '0x4d2584', '0x4d6616'], unnamed
    if path.endswith('CBS.exe'):
        assert not [r for r in res if r[2] == 'direct']
        assert sum(1 for r in res if r[0] == 'LoadLibraryExA') == 3
        assert sum(1 for r in res if r[0] == 'LoadLibraryA') == 2


if __name__ == '__main__':
    main()
