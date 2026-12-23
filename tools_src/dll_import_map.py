# P2.12: map which game DLL exports are imported by which PE, and where the EXE calls them.
# Pure stdlib (no pefile). Reads PE files only; prints names, RVAs and addresses, embeds no game bytes.
#
# Usage:
#   python3 -I tools_src/dll_import_map.py extracted/exe/Ballerburg.exe VTO.dll AIM.dll   # IAT slots + call sites
#   python3 -I tools_src/dll_import_map.py --folder extracted/installer/app                 # who imports whom, exports per DLL
#   python3 -I tools_src/dll_import_map.py --selfcheck                                      # assert the P2.12 numbers
import os
import struct
import sys

DEFAULT_EXE = 'extracted/exe/Ballerburg.exe'
DEFAULT_FOLDER = 'extracted/installer/app'


class PE:
    def __init__(self, path):
        self.path = path
        d = self.d = open(path, 'rb').read()
        if d[:2] != b'MZ':
            raise ValueError('not an MZ file: ' + path)
        pe = self.pe = struct.unpack_from('<I', d, 0x3C)[0]
        if d[pe:pe + 4] != b'PE\0\0':
            raise ValueError('not a PE file: ' + path)
        nsec = struct.unpack_from('<H', d, pe + 6)[0]
        optsz = struct.unpack_from('<H', d, pe + 20)[0]
        self.magic = struct.unpack_from('<H', d, pe + 24)[0]
        self.ptr = 4 if self.magic == 0x10B else 8
        self.base = struct.unpack_from('<I', d, pe + 24 + 28)[0]
        self.dd = pe + 24 + (96 if self.magic == 0x10B else 112)
        self.secs = []  # (va, size, raw_ptr, raw_size, characteristics)
        so = pe + 24 + optsz
        for i in range(nsec):
            o = so + 40 * i
            vsize, va, rsize, rptr = struct.unpack_from('<IIII', d, o + 8)
            chars = struct.unpack_from('<I', d, o + 36)[0]
            self.secs.append((va, max(vsize, rsize), rptr, rsize, chars))

    def off(self, rva):
        for va, size, rptr, _rs, _c in self.secs:
            if va <= rva < va + size:
                return rva - va + rptr
        raise ValueError('rva %#x not in a section' % rva)

    def cstr(self, rva):
        o = self.off(rva)
        return self.d[o:self.d.index(b'\0', o)].decode('latin-1')

    def dir_rva(self, i):
        return struct.unpack_from('<I', self.d, self.dd + 8 * i)[0]

    def imports(self):
        """Return {dll_lower: [(name, iat_va)]} for the static import directory."""
        out = {}
        rva = self.dir_rva(1)
        if not rva:
            return out
        o = self.off(rva)
        while True:
            oflt, _ts, _fc, nrva, ft = struct.unpack_from('<IIIII', self.d, o)
            if nrva == 0 and ft == 0:
                break
            dll = self.cstr(nrva)
            t = self.off(oflt or ft)
            i = 0
            lst = out.setdefault(dll.lower(), [])
            while True:
                (e,) = struct.unpack_from('<I' if self.ptr == 4 else '<Q', self.d, t)
                if e == 0:
                    break
                name = ('ord:%d' % (e & 0xFFFF)) if e & (0x80000000 if self.ptr == 4 else 1 << 63) else self.cstr(e + 2)
                lst.append((name, self.base + ft + i * self.ptr))
                t += self.ptr
                i += 1
            o += 20
        return out

    def exports(self):
        rva = self.dir_rva(0)
        if not rva:
            return []
        o = self.off(rva)
        _c, _ts, _mj, _mn, _nrva, ordbase, _nf, nn, _aof, aon, _aoo = struct.unpack_from('<IIHHIIIIIII', self.d, o)
        aoo = struct.unpack_from('<I', self.d, o + 36)[0]
        return [self.cstr(struct.unpack_from('<I', self.d, self.off(aon) + 4 * i)[0]) for i in range(nn)]

    def call_sites(self, slot_vas):
        """Find `call [slot]` (FF 15) and `jmp [slot]` (FF 25) in executable sections."""
        hits = []
        for va, size, rptr, rsize, chars in self.secs:
            if not (chars & 0x20000000):
                continue
            blob = self.d[rptr:rptr + min(size, rsize)]
            for k in range(len(blob) - 5):
                if blob[k] == 0xFF and blob[k + 1] in (0x15, 0x25):
                    (target,) = struct.unpack_from('<I', blob, k + 2)
                    if target in slot_vas:
                        hits.append((self.base + va + k, 'call' if blob[k + 1] == 0x15 else 'jmp', target))
        return hits


def report_exe(path, names):
    pe = PE(path)
    imp = pe.imports()
    want = {}
    for dll, lst in imp.items():
        if any(dll == n.lower() for n in names):
            for name, slot in lst:
                want[slot] = (dll, name)
    print('# %s: imports from %s' % (os.path.basename(path), ', '.join(names)))
    for slot, (dll, name) in sorted(want.items()):
        print('slot %#x %s %s' % (slot, dll, name))
    print('# call sites')
    for site, kind, slot in sorted(pe.call_sites(set(want))):
        print('%#x %s %s' % (site, kind, want[slot][1]))
    return pe, imp, want


def folder_map(folder):
    files = sorted(f for f in os.listdir(folder) if f.lower().endswith(('.dll', '.exe')))
    importers = {}
    exports = {}
    for f in files:
        try:
            pe = PE(os.path.join(folder, f))
        except (ValueError, struct.error):
            continue
        exports[f.lower()] = pe.exports()
        for dll in pe.imports():
            importers.setdefault(dll, []).append(f)
    return exports, importers


def selfcheck():
    exe = DEFAULT_EXE
    folder = DEFAULT_FOLDER
    if not os.path.exists(exe) or not os.path.isdir(folder):
        print('selfcheck: media not present (%s, %s); run setup.sh first' % (exe, folder))
        return 1
    pe, imp, want = report_exe(exe, ['VTO.dll', 'AIM.dll'])
    vto = [n for dll, lst in imp.items() if dll == 'vto.dll' for n, _ in lst]
    aim = [n for dll, lst in imp.items() if dll == 'aim.dll' for n, _ in lst]
    assert len(vto) == 6, 'VTO imports %d (P1.2 says 6)' % len(vto)
    assert len(aim) == 1 and aim[0] == '?AIM_INIT_LIBRARY@@YAHXZ', aim
    sites = pe.call_sites(set(want))
    assert len(sites) == 15, 'expected 15 call/jmp sites (8 call, 7 jmp), got %d' % len(sites)
    assert sum(1 for s in sites if s[1] == 'call') == 8
    exports, importers = folder_map(folder)
    geo = exports.get('geometry.dll', [])
    assert len(geo) == 62 and all(n.startswith('OC_') or n == 'GetFirstTexture' for n in geo), len(geo)
    assert 'geometry.dll' not in importers, importers.get('geometry.dll')
    assert 'Geometry.dll'.lower() not in [d for d in imp], 'EXE imports Geometry.dll'
    vexp = exports.get('vto.dll', [])
    assert len(vexp) == 7, len(vexp)
    print('selfcheck OK: VTO 6 IAT slots, AIM 1, 15 call/jmp sites, Geometry 62 exports with 0 importers, Vto 7 exports')
    return 0


def main(argv):
    if '--selfcheck' in argv:
        return selfcheck()
    if '--folder' in argv:
        folder = argv[argv.index('--folder') + 1]
        exports, importers = folder_map(folder)
        for f, ex in sorted(exports.items()):
            print('%s exports=%d importers=%s' % (f, len(ex), ','.join(sorted(set(importers.get(f, []))))))
        return 0
    exe = argv[1] if len(argv) > 1 else DEFAULT_EXE
    names = argv[2:] or ['VTO.dll', 'AIM.dll']
    report_exe(exe, names)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
