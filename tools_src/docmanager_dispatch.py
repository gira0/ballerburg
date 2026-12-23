#!/usr/bin/env python3
"""Resolve who can call CDocManager::OpenDocumentFile (0x4dcda7) in Ballerburg.exe (P2.10da).

The pointer at 0x4f1774 is slot +0x1c of the CDocManager vtable. The tool finds, from the PE bytes only:
  - the vtable's class, through GetRuntimeClass (slot 0: `mov eax, CRuntimeClass; ret`);
  - every wrapper `app->m_pDocManager->slot_1c(arg)` (CWinApp::OpenDocumentFile) and the vtables holding it;
  - every reference to the constructor, and every access to CDocManager::pStaticDocManager.
Byte scans cover all sections, at every offset, so they do not depend on a disassembler's code map.
They cannot see an address that is computed at run time.

Usage:  python3 -I tools_src/docmanager_dispatch.py <file.exe>
        python3 -I tools_src/docmanager_dispatch.py --selfcheck   (uses the local Ballerburg.exe)
Read-only, standard library only; prints names and addresses, no game bytes.
"""
import os
import re
import struct
import sys

EXE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'exe', 'Ballerburg.exe')
OPEN_SLOT = 0x1c
# mov ecx,[ecx+disp32]; push [esp+4]; mov eax,[ecx]; call [eax+0x1c]; ret 4
WRAPPER = re.compile(rb'\x8b\x89(....)\xff\x74\x24\x04\x8b\x01\xff\x50\x1c\xc2\x04\x00', re.S)
# mov edx,[static]; test edx,edx; je; cmp dword [ecx+disp32],0  (CWinApp::InitApplication)
INIT_APP = re.compile(rb'\x8b\x15(....)\x85\xd2\x74.\x83\xb9(....)\x00', re.S)


class Image:
    def __init__(self, path):
        with open(path, 'rb') as f:
            self.d = d = f.read()
        pe, = struct.unpack_from('<I', d, 0x3c)
        nsec, = struct.unpack_from('<H', d, pe + 6)
        optsz, = struct.unpack_from('<H', d, pe + 20)
        self.base, = struct.unpack_from('<I', d, pe + 24 + 28)
        self.secs = [struct.unpack_from('<8sIIII', d, pe + 24 + optsz + 40 * i) for i in range(nsec)]

    def off(self, va):
        r = va - self.base
        for _, _, rva, rs, rp in self.secs:
            if rva <= r < rva + rs:
                return r - rva + rp
        return None

    def va(self, off):
        for _, _, rva, rs, rp in self.secs:
            if rp <= off < rp + rs:
                return self.base + rva + off - rp
        return None

    def dword(self, va):
        o = self.off(va)
        return None if o is None else struct.unpack_from('<I', self.d, o)[0]

    def dword_refs(self, value):
        pat, out, i = struct.pack('<I', value), [], -1
        while (i := self.d.find(pat, i + 1)) >= 0:
            if self.va(i) is not None:
                out.append(self.va(i))
        return out

    def branch_refs(self, target):
        """E8 (call) and E9 (jmp) rel32 sites that reach target."""
        out = []
        for m in re.finditer(rb'(?=[\xe8\xe9](....))', self.d, re.S):
            v = self.va(m.start())
            if v and (v + 5 + struct.unpack('<i', m[1])[0]) & 0xffffffff == target:
                out.append(v)
        return out

    def runtime_class(self, vtable):
        """Class name from slot 0, when it is `mov eax, CRuntimeClass; ret`."""
        o = self.off(self.dword(vtable) or 0)
        if o is None or self.d[o] != 0xb8 or self.d[o + 5] != 0xc3:
            return None
        n = self.off(self.dword(struct.unpack_from('<I', self.d, o + 1)[0]) or 0)
        return None if n is None else self.d[n:self.d.index(b'\0', n)].decode('latin1')

    def vtable_of(self, slot_va):
        """Nearest address at or below slot_va that is referenced and whose slot 0 names a class."""
        for v in range(slot_va, slot_va - 0x100, -4):
            if self.runtime_class(v) and self.dword_refs(v):
                return v
        return None


def analyse(img):
    res = {'managers': [], 'wrappers': [], 'static': []}
    for m in WRAPPER.finditer(img.d):
        fn, disp = img.va(m.start()), struct.unpack('<I', m[1])[0]
        tables = []
        for slot in img.dword_refs(fn):
            v = img.vtable_of(slot)
            tables.append((v, v and slot - v, v and img.runtime_class(v)))
        res['wrappers'].append((fn, disp, tables))
    name = img.d.find(b'CDocManager\0')
    while name >= 0:
        for rc in img.dword_refs(img.va(name)):
            for imm in img.dword_refs(rc):
                for vt in img.dword_refs(imm - 1):
                    res['managers'].append((vt, img.dword(vt + OPEN_SLOT), img.dword_refs(vt)))
        name = img.d.find(b'CDocManager\0', name + 1)
    for m in INIT_APP.finditer(img.d):
        static, disp = struct.unpack('<I', m[1])[0], struct.unpack('<I', m[2])[0]
        res['static'].append((img.va(m.start()), static, disp, img.dword_refs(static)))
    return res


def hexes(values):
    return ', '.join(hex(v) for v in values) or 'none'


def selfcheck():
    img = Image(EXE)
    r = analyse(img)
    assert r['managers'] == [(0x4f1758, 0x4dcda7, [0x4e5559, 0x4eb05c])], r['managers']
    assert img.dword_refs(0x4dcda7) == [0x4f1774] and not img.branch_refs(0x4dcda7)
    assert r['wrappers'] == [(0x4ddb5a, 0x80, [(0x4ee0e8, 0x7c, 'CWinApp'), (0x4ef84c, 0x7c, 'CWinApp')])], r['wrappers']
    assert not img.branch_refs(0x4ddb5a)
    # constructor: never called, jumped to or stored; destructor: only from the deleting destructor in slot 1
    assert not img.dword_refs(0x4e5535) and not img.branch_refs(0x4e5535)
    assert img.branch_refs(0x4eb048) == [0x4e556c] and img.dword(0x4f1758 + 4) == 0x4e5569
    assert r['static'] == [(0x4e2e69, 0x237eb34, 0x80, [0x4e2e6b, 0x4e2e86, 0x4e31f6, 0x4e3207])], r['static']
    print('selfcheck OK: 1 CDocManager vtable, 1 wrapper in 2 CWinApp vtables, constructor unreferenced')


def main():
    if '--selfcheck' in sys.argv[1:]:
        return selfcheck()
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    img = Image(sys.argv[1])
    r = analyse(img)
    for vt, fn, refs in r['managers']:
        print(f'CDocManager vtable {vt:#x}: slot +{OPEN_SLOT:#x} = {fn:#x}; vtable referenced at {hexes(refs)}')
        print(f'  {fn:#x}: stored at {hexes(img.dword_refs(fn))}; call/jmp sites: {hexes(img.branch_refs(fn))}')
    for fn, disp, tables in r['wrappers']:
        print(f'wrapper {fn:#x}: [this+{disp:#x}]->slot +{OPEN_SLOT:#x}; call/jmp sites: {hexes(img.branch_refs(fn))}')
        for v, s, c in tables:
            print(f'  in vtable {v:#x} slot +{s:#x} (runtime class {c})' if v else '  in an unidentified table')
    for fn, static, disp, refs in r['static']:
        print(f'InitApplication {fn:#x}: [this+{disp:#x}] = [{static:#x}]; static referenced at {hexes(refs)}')


if __name__ == '__main__':
    main()
