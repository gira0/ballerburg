# P4.12d: is a function reachable from the static image at all?
# Looks for every way the image can name an address, without relying on disassembly boundaries:
#   - rel32 branch (E8 call, E9 jmp, 0F 8x jcc) at every byte offset of .text
#   - rel8 branch (EB, 70-7F, E0-E3) at every byte offset of .text
#   - the address as a little-endian dword (VA) or as an RVA, at every byte offset of the file
#   - the export table
# Every byte offset is tried, so code Ghidra never disassembled is covered too. A hit can be a false
# positive (operand bytes that look like a branch); no hit means there is no such reference.
# Usage: python3 -I tools_src/dead_code_refs.py [--exe PATH] [0xADDR ...] | --selfcheck
import csv
import os
import struct
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXE = os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
SPAWN = os.path.join(ROOT, 'extracted', 'exe', 'Spawn.exe')
LIB_TSV = os.path.join(ROOT, 'docs', 'pr', 'P1.11c-library-codes.tsv')
DRAG_RECT = 0x4dfa02      # CDC::DrawDragRect in Ballerburg.exe
DRAG_RECT_SPAWN = 0x4df9f2
DRAG_RECT_SIZE = 0x304
HALFTONE = 0x4df98f       # CDC::GetHalftoneBrush
CDC_VTABLE = 0x4eece8     # notes/P1.10k-vtable-range-classes.md


class Image:
    def __init__(self, path):
        with open(path, 'rb') as fh:
            self.d = d = fh.read()
        pe = struct.unpack_from('<I', d, 0x3c)[0]
        count, opt_size = struct.unpack_from('<H', d, pe + 6)[0], struct.unpack_from('<H', d, pe + 20)[0]
        self.base = struct.unpack_from('<I', d, pe + 24 + 28)[0]
        self.dirs = [struct.unpack_from('<II', d, pe + 24 + 96 + 8 * i) for i in range(16)]
        self.sections = []
        for i in range(count):
            o = pe + 24 + opt_size + 40 * i
            vsize, rva, rsize, raw = struct.unpack_from('<4I', d, o + 8)
            self.sections.append((d[o:o + 8].rstrip(b'\0').decode('ascii'), rva, vsize, raw, rsize))
        self.branches = self._branches()

    def off(self, va):
        rva = va - self.base
        for _, start, _, raw, rsize in self.sections:
            if start <= rva < start + rsize:
                return raw + rva - start
        raise ValueError('0x%x is not in the file' % va)

    def u32(self, va):
        return struct.unpack_from('<I', self.d, self.off(va))[0]

    def cstr(self, va):
        o = self.off(va)
        return self.d[o:self.d.index(b'\0', o)].decode('latin-1')

    def _branches(self):
        """{target: [source, ...]} for every byte offset of .text read as a relative branch."""
        _, rva, _, raw, rsize = next(s for s in self.sections if s[0] == '.text')
        d, found = self.d, {}
        for i in range(raw, raw + rsize - 6):
            b, va = d[i], self.base + rva + i - raw
            if b in (0xe8, 0xe9):
                target = va + 5 + struct.unpack_from('<i', d, i + 1)[0]
            elif b == 0x0f and d[i + 1] & 0xf0 == 0x80:
                target = va + 6 + struct.unpack_from('<i', d, i + 2)[0]
            elif b == 0xeb or 0x70 <= b <= 0x7f or 0xe0 <= b <= 0xe3:
                target = va + 2 + struct.unpack_from('<b', d, i + 1)[0]
            else:
                continue
            found.setdefault(target, []).append(va)
        return found

    def exports(self):
        rva = self.dirs[0][0]
        if not rva:
            return []
        n, table = self.u32(self.base + rva + 20), self.u32(self.base + rva + 28)
        return [self.base + self.u32(self.base + table + 4 * i) for i in range(n)]

    def imports(self):
        """{IAT slot VA: 'DLL!name'}"""
        out, desc = {}, self.base + self.dirs[1][0]
        while self.u32(desc + 12):
            dll = self.cstr(self.base + self.u32(desc + 12))
            names, slot = self.u32(desc) or self.u32(desc + 16), self.base + self.u32(desc + 16)
            i = 0
            while self.u32(self.base + names + 4 * i):
                v = self.u32(self.base + names + 4 * i)
                name = '#%d' % (v & 0xffff) if v >> 31 else self.cstr(self.base + v + 2)
                out[slot + 4 * i] = '%s!%s' % (dll, name)
                i += 1
            desc += 20
        return out

    def dwords(self, value):
        pat, hits, i = struct.pack('<I', value), [], -1
        while (i := self.d.find(pat, i + 1)) >= 0:
            hits.append(i)
        return hits

    def refs(self, va):
        return {'branch': self.branches.get(va, []), 'va_dword': self.dwords(va),
                'rva_dword': self.dwords(va - self.base), 'export': [e for e in self.exports() if e == va]}


def library_rows():
    with open(LIB_TSV, encoding='utf-8', newline='') as fh:
        return [int(r['address'], 16) for r in csv.DictReader(fh, delimiter='\t') if r['address'].startswith('0x')]


def show(img, va):
    r = img.refs(va)
    print('0x%x: %s' % (va, 'no static reference' if not any(r.values()) else
                        ', '.join('%s %s' % (k, [hex(x) for x in v]) for k, v in r.items() if v)))


def selfcheck():
    img, spawn = Image(EXE), Image(SPAWN)
    # the scanner finds a known call: the only caller of GetHalftoneBrush is DrawDragRect itself
    assert img.refs(HALFTONE)['branch'] == [0x4dfad9], img.refs(HALFTONE)
    # and a known data pointer: CDC vtable slot +0x50, a GetClipBox call on this+4 (m_hDC)
    clip = img.u32(CDC_VTABLE + 0x50)
    assert clip == 0x4db2ac and img.refs(clip)['va_dword']
    imp = img.imports()
    code = img.d[img.off(clip):img.off(clip) + 16]
    assert code[4:9] == bytes.fromhex('ff7104ff15'), code.hex()  # push [ecx+4]; call [IAT]
    assert imp[struct.unpack_from('<I', code, 9)[0]] == 'GDI32.dll!GetClipBox'
    # DrawDragRect has none, in either executable; the Spawn copy has the same non-operand prologue
    for im, va in ((img, DRAG_RECT), (spawn, DRAG_RECT_SPAWN)):
        assert not any(im.refs(va).values()), im.refs(va)
        o = im.off(va)
        assert im.d[o] == 0xb8 and im.d[o + DRAG_RECT_SIZE - 3:o + DRAG_RECT_SIZE] == b'\xc2\x20\x00'
    # no reference into the body from outside either (dword scan over all interior addresses)
    lo, hi = DRAG_RECT, DRAG_RECT + DRAG_RECT_SIZE
    d = img.d
    inner = [i for i in range(len(d) - 3) if lo <= struct.unpack_from('<I', d, i)[0] < hi]
    assert not inner, [hex(i) for i in inner]
    # imports that docking drag code would need are absent
    names = {n.split('!')[1] for n in imp.values()}
    assert not names & {'LockWindowUpdate', 'GetDCEx'}, names & {'LockWindowUpdate', 'GetDCEx'}
    rows = library_rows()
    dead = [a for a in rows if not any(img.refs(a).values())]
    assert 0x4dfd06 in dead  # CDC::FillSolidRect, the next function in the file
    print('selfcheck ok: 0x%x and Spawn 0x%x have no static reference; %d of %d MFC rows of P1.11c have none either'
          % (DRAG_RECT, DRAG_RECT_SPAWN, len(dead), len(rows)))
    return len(dead), len(rows)


def main(argv):
    if '--selfcheck' in argv:
        return selfcheck()
    exe = argv[argv.index('--exe') + 1] if '--exe' in argv else EXE
    img = Image(exe)
    for a in [x for x in argv if x.startswith('0x')] or [hex(DRAG_RECT)]:
        show(img, int(a, 16))


if __name__ == '__main__':
    main(sys.argv[1:])
