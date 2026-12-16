# P2.7: what script engine is ascaron.scripting.dll?
#
# Stdlib-only PE probe (no pefile, no REA). It reports the section table, the UPX markers,
# the export table, the import table, and the version/PDB strings. With --unpacked it also
# reads a UPX-unpacked copy of the same DLL (made with `upx -d`, see NOTES.md, P2.7).
#
# Usage:
#   python3 -I tools_src/scripting_dll_probe.py [<dll>] [--unpacked <dll>]
#   python3 -I tools_src/scripting_dll_probe.py --selfcheck
# Defaults: <dll> = extracted/ascaron.scripting.dll, unpacked = extracted_out/scripting/unpacked.dll
# Output stays local: the tool prints counts and names only, and writes nothing into git.
import glob
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
DEFAULT_DLL = os.path.join(ROOT, 'extracted', 'ascaron.scripting.dll')
DEFAULT_UNPACKED = os.path.join(ROOT, 'extracted_out', 'scripting', 'unpacked.dll')

# Lua 4.0.1 C API entry points that the loader would call to run a script.
SCRIPT_ENTRY_POINTS = ('lua_dostring', 'lua_dofile', 'lua_dobuffer', 'lua_open', 'lua_close')


class PE:
    def __init__(self, d):
        if d[:2] != b'MZ':
            raise ValueError('not an MZ file')
        pe = struct.unpack_from('<I', d, 0x3C)[0]
        if d[pe:pe + 4] != b'PE\0\0':
            raise ValueError('not a PE file')
        self.d = d
        nsec = struct.unpack_from('<H', d, pe + 6)[0]
        optsz = struct.unpack_from('<H', d, pe + 20)[0]
        self.magic = struct.unpack_from('<H', d, pe + 24)[0]
        if self.magic != 0x10B:
            raise ValueError('only PE32 is handled')
        dd = pe + 24 + 96
        self.dirs = [struct.unpack_from('<II', d, dd + 8 * i) for i in range(16)]
        self.sections = []
        sec = pe + 24 + optsz
        for i in range(nsec):
            o = sec + 40 * i
            name = d[o:o + 8].rstrip(b'\0').decode('ascii', 'replace')
            vsize, va, rsize, rptr = struct.unpack_from('<IIII', d, o + 8)
            self.sections.append({'name': name, 'va': va, 'vsize': vsize, 'rsize': rsize, 'rptr': rptr})

    def off(self, rva):
        for s in self.sections:
            span = max(s['vsize'], s['rsize'])
            if s['va'] <= rva < s['va'] + span:
                return rva - s['va'] + s['rptr']
        raise ValueError('rva %#x is in no section' % rva)

    def cstr(self, rva):
        o = self.off(rva)
        return self.d[o:self.d.index(b'\0', o)].decode('latin-1')

    def exports(self):
        """Return (dll name in export dir, [function names])."""
        rva, _ = self.dirs[0]
        if not rva:
            return None, []
        o = self.off(rva)
        dll_name = self.cstr(struct.unpack_from('<I', self.d, o + 12)[0])
        n = struct.unpack_from('<I', self.d, o + 24)[0]
        names_rva = struct.unpack_from('<I', self.d, o + 32)[0]
        anp = self.off(names_rva)
        names = [self.cstr(struct.unpack_from('<I', self.d, anp + 4 * i)[0]) for i in range(n)]
        return dll_name, names

    def imports(self):
        """Return [(dll, [function or ord:N])] from the import directory (PE32 thunks)."""
        rva, _ = self.dirs[1]
        out = []
        if not rva:
            return out
        o = self.off(rva)
        while True:
            oflt, _ts, _fc, name_rva, ft = struct.unpack_from('<IIIII', self.d, o)
            if name_rva == 0 and ft == 0:
                break
            t = self.off(oflt or ft)
            funcs = []
            while True:
                (entry,) = struct.unpack_from('<I', self.d, t)
                if entry == 0:
                    break
                funcs.append('ord:%d' % (entry & 0xFFFF) if entry & 0x80000000 else self.cstr(entry + 2))
                t += 4
            out.append((self.cstr(name_rva), funcs))
            o += 20
        return out


def summarize(path):
    d = open(path, 'rb').read()
    pe = PE(d)
    dll_name, names = pe.exports()
    upx_sections = [s['name'] for s in pe.sections if s['name'].startswith('UPX')]
    lua = [n for n in names if n.startswith('lua_')]
    version = re.search(rb'Lua (\d+\.\d+\.\d+) Copyright', d)
    pdb = re.search(rb'd:\\Engine\\[\x20-\x7e]{1,120}?\.pdb', d, re.IGNORECASE)
    return {
        'path': path,
        'size': len(d),
        'sections': [(s['name'], s['vsize']) for s in pe.sections],
        'upx_sections': upx_sections,
        'upx_magic_present': b'UPX!' in d,
        'export_dll': dll_name,
        'export_count': len(names),
        'lua_export_count': len(lua),
        'non_lua_exports': [n for n in names if not n.startswith('lua_')],
        'exports': names,
        'imports': pe.imports(),
        'lua_version': version.group(1).decode() if version else None,
        # the packed copy keeps '4.0.1' but not the full "Lua 4.0.1 Copyright" run (UPX hides it)
        'version_digits_present': b'4.0.1' in d,
        'pdb': pdb.group(0).decode('latin-1') if pdb else None,
        'puc_rio': b'PUC-Rio' in d,
    }


def report(info):
    print('file: %s (%d bytes)' % (os.path.relpath(info['path'], ROOT), info['size']))
    print('  sections: ' + ', '.join('%s(%d)' % s for s in info['sections']))
    print('  UPX section names: %s; UPX! marker: %s' % (info['upx_sections'] or 'none', info['upx_magic_present']))
    print('  export DLL name: %s; exports: %d (lua_*: %d, other: %d)'
          % (info['export_dll'], info['export_count'], info['lua_export_count'], len(info['non_lua_exports'])))
    for dll, funcs in info['imports']:
        print('  import %s: %d functions %s' % (dll, len(funcs), funcs[:4]))
    print('  Lua version: %s (4.0.1 digits present: %s); PUC-Rio: %s; PDB: %s'
          % (info['lua_version'], info['version_digits_present'], info['puc_rio'], info['pdb']))


def referencing_files(root):
    """PE files under the extract that mention the DLL name (ASCII or UTF-16)."""
    needles = [b'ascaron.scripting', b'Ascaron.Scripting']
    needles += [n.decode().encode('utf-16-le') for n in needles]
    hits = []
    files = glob.glob(os.path.join(root, '**', '*.exe'), recursive=True)
    files += glob.glob(os.path.join(root, '**', '*.dll'), recursive=True)
    for f in sorted(files):
        low = open(f, 'rb').read().lower()
        if any(n.lower() in low for n in needles):
            hits.append(os.path.relpath(f, root))
    return hits


def selfcheck(dll, unpacked):
    info = summarize(dll)
    report(info)
    assert info['upx_sections'] == ['UPX0', 'UPX1', 'UPX2'], info['upx_sections']
    assert info['upx_magic_present'], 'UPX! marker missing'
    assert info['export_dll'] == 'Ascaron.Scripting.dll', info['export_dll']
    assert info['export_count'] == 66, info['export_count']
    assert info['lua_export_count'] == 66 and info['non_lua_exports'] == [], info['non_lua_exports']
    for fn in SCRIPT_ENTRY_POINTS:
        assert fn in info['exports'], fn
    assert [dll_ for dll_, _ in info['imports']] == ['KERNEL32.DLL'], info['imports']
    imp = dict(info['imports'])['KERNEL32.DLL']
    assert 'LoadLibraryA' in imp and 'GetProcAddress' in imp, imp
    assert info['puc_rio'] and info['version_digits_present'], 'Lua 4.0.1 strings missing'
    if os.path.exists(unpacked):
        u = summarize(unpacked)
        report(u)
        assert u['sections'] and [s for s, _ in u['sections']] == ['.text', '.rdata', '.data', '.reloc'], u['sections']
        assert u['upx_sections'] == [], 'unpacked copy still has UPX sections'
        assert u['export_count'] == 66 and u['exports'] == info['exports'], 'export tables differ'
        assert u['lua_version'] == '4.0.1' and u['pdb'] is not None, (u['lua_version'], u['pdb'])
        assert u['pdb'].lower().endswith('scripting.pdb') and u['pdb'].startswith('d:\\Engine\\AppFramework\\Scripting'), u['pdb']
        print('  unpacked copy: export table identical to the packed one (66 names)')
    else:
        print('  (no unpacked copy at %s; run upx -d to add the unpacked checks)' % os.path.relpath(unpacked, ROOT))
    refs = referencing_files(os.path.join(ROOT, 'extracted'))
    print('  PE files that name the DLL: %s' % (refs or 'none besides itself'))
    assert refs == ['ascaron.scripting.dll'], refs
    print('selfcheck: OK')
    return 0


def main(argv):
    args = [a for a in argv[1:]]
    unpacked = DEFAULT_UNPACKED
    if '--unpacked' in args:
        i = args.index('--unpacked')
        unpacked = args[i + 1]
        del args[i:i + 2]
    if '--selfcheck' in args:
        return selfcheck(args[0] if args and args[0] != '--selfcheck' else DEFAULT_DLL, unpacked)
    dll = args[0] if args else DEFAULT_DLL
    report(summarize(dll))
    if os.path.exists(unpacked):
        report(summarize(unpacked))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
