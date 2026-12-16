# P1.2: PE import table of Ballerburg.exe and the optional renderer DLL entry table.
# Pure-stdlib PE parser (no pefile). Lists every DLL in the import directory with its
# function names (ordinal-only imports are shown as ord:N), and the 193-entry export table
# that FUN_004a18f0 resolves from the dynamically loaded d3d_dll.dll.
# Usage: python3 -I pe_imports.py [<Ballerburg.exe>] [--selfcheck]  (default path: extracted/exe/Ballerburg.exe)
import re
import struct
import sys

# Renderer entry table (see NOTES.md, P1.2). Found via the Ghidra label s_sgl_DrawOdinMesh at VA 0x530184
# and the count 0xC1 in FUN_004a18f0. FUN_004a18f0 walks it as: name = lpProcName, slot = *(lpProcName-4),
# lpProcName += 0x44. So each record is a 4-byte slot followed by a 0x40-byte name field.
ODIN_TABLE_VA = 0x530184
ODIN_COUNT = 0xC1
ODIN_STRIDE = 0x44


class PE:
    def __init__(self, data):
        self.d = data
        pe = struct.unpack_from('<I', data, 0x3C)[0]
        assert data[pe:pe + 4] == b'PE\0\0', 'not a PE file'
        nsec = struct.unpack_from('<H', data, pe + 6)[0]
        optsz = struct.unpack_from('<H', data, pe + 20)[0]
        self.magic = struct.unpack_from('<H', data, pe + 24)[0]
        self.image_base = struct.unpack_from('<I', data, pe + 24 + 28)[0]
        dd = pe + 24 + (96 if self.magic == 0x10B else 112)
        self.dirs = [struct.unpack_from('<II', data, dd + 8 * i) for i in range(16)]
        self.sections = []
        sec = pe + 24 + optsz
        for i in range(nsec):
            o = sec + 40 * i
            name = data[o:o + 8].rstrip(b'\0').decode('ascii', 'replace')
            vsize, va, rsize, rptr = struct.unpack_from('<IIII', data, o + 8)
            self.sections.append((name, va, max(vsize, rsize), rptr, rsize))

    def rva_to_off(self, rva):
        for _, va, size, rptr, rsize in self.sections:
            if va <= rva < va + max(size, rsize):
                return rva - va + rptr
        raise ValueError('rva not in any section: %#x' % rva)

    def cstr(self, rva):
        o = self.rva_to_off(rva)
        end = self.d.index(b'\0', o)
        return self.d[o:end].decode('latin-1')

    def imports(self):
        rva, _ = self.dirs[1]
        out = []
        o = self.rva_to_off(rva)
        while True:
            oflt, _ts, _fc, name_rva, ft = struct.unpack_from('<IIIII', self.d, o)
            if name_rva == 0 and ft == 0:
                break
            dll = self.cstr(name_rva)
            ilt = oflt or ft
            funcs = []
            t = self.rva_to_off(ilt)
            ptr = 4 if self.magic == 0x10B else 8
            while True:
                (entry,) = struct.unpack_from('<I' if ptr == 4 else '<Q', self.d, t)
                if entry == 0:
                    break
                if entry & 0x80000000:
                    funcs.append('ord:%d' % (entry & 0xFFFF))
                else:
                    funcs.append(self.cstr(entry + 2))
                t += ptr
            out.append((dll, funcs))
            o += 20
        return out

    def delay_imports(self):
        rva, _ = self.dirs[13]
        return 0 if rva == 0 else 1


def odin_table(pe):
    names = []
    for k in range(ODIN_COUNT):
        off = ODIN_TABLE_VA + k * ODIN_STRIDE - pe.image_base
        z = pe.d[off:off + ODIN_STRIDE - 4].split(b'\0', 1)[0]
        ok = re.match(rb'[A-Za-z_][A-Za-z0-9_]*\Z', z)
        names.append(z.decode('latin-1') if ok else None)
    return names


def main(argv):
    selfcheck = '--selfcheck' in argv
    args = [a for a in argv[1:] if not a.startswith('--')]
    if args:
        path = args[0]
    elif selfcheck:
        import os
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'exe', 'Ballerburg.exe')
    else:
        print(__doc__)
        return 2
    pe = PE(open(path, 'rb').read())
    imps = pe.imports()
    total = sum(len(f) for _, f in imps)
    print('image_base=%#x sections=%d delay_imports=%d' % (pe.image_base, len(pe.sections), pe.delay_imports()))
    print('import DLLs=%d functions=%d' % (len(imps), total))
    for dll, funcs in imps:
        print('  %-20s %3d  %s' % (dll, len(funcs), ', '.join(funcs[:4]) + (' ...' if len(funcs) > 4 else '')))
    names = odin_table(pe)
    valid = sum(1 for n in names if n)
    print('renderer table (d3d_dll.dll, dynamic): entries=%d named=%d first=%s last=%s' % (
        ODIN_COUNT, valid, names[0], names[-1]))
    if selfcheck:
        byname = {d: f for d, f in imps}
        assert len(imps) == 18, len(imps)
        assert total == 598, total
        assert pe.delay_imports() == 0
        assert len(byname['WINMM.dll']) == 2
        assert len(byname['AIM.dll']) == 1
        assert len(byname['Archiver.dll']) == 12
        assert len(byname['mss32.dll']) == 57
        assert len(byname['SchnellTransfer.dll']) == 17
        assert len(byname['VTO.dll']) == 6
        assert len(byname['KERNEL32.dll']) == 150
        assert len(byname['USER32.dll']) == 175
        assert len(byname['GDI32.dll']) == 85
        assert 'LoadLibraryA' in byname['KERNEL32.dll'] and 'GetProcAddress' in byname['KERNEL32.dll']
        assert 'timeGetTime' in byname['WINMM.dll']
        for dll in byname:
            low = dll.lower()
            assert not low.startswith(('ddraw', 'dsound', 'dinput', 'd3d', 'ws2_32', 'wsock32')), dll
        assert names[0] == 'sgl_DrawOdinMesh', names[0]
        assert names[-1] == 'sgl_EndScene', names[-1]
        assert valid == ODIN_COUNT, valid
        assert all(n.startswith('sgl_') for n in names), 'non sgl_ name'
        print('selfcheck OK')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
