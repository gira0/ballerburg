# P3.7 (and P3.4-P3.6 support): PE section map of Ballerburg.exe, the 32 MB .data buffer, and
# candidate code references into it and into the IAT.
#
# Pure-stdlib PE parser. Three things are reported:
#   1. section table with virtual vs raw sizes (the .data buffer is mostly zero-fill: the
#      file carries only the initialised head, the loader maps the rest as zeros);
#   2. IAT slots (import name -> slot VA), so renderer, input, audio and video call sites
#      can be counted by the API they use;
#   3. code-to-data references: every 32-bit little-endian value in an executable section that
#      equals a VA inside .data or an IAT slot. This is a byte scan, not an instruction decode,
#      so it can over-count (immediates) but never misses a absolute address operand.
#      Output is bucketed per 1 MB of .data.
#
# Verified against REA/Ghidra xrefs in NOTES.md (section "P3.4 to P3.7"): the address of the
# string d3d_dll.dll (VA 0x519040) is found at code VA 0x40d0a9, the xref Ghidra reports.
#
# Usage:
#   python3 -I tools_src/data_section_map.py [Ballerburg.exe] [--iat API ...] [--selfcheck]
#   default path: extracted/exe/Ballerburg.exe. Output contains addresses and counts only, no game bytes.
import struct
import sys
from collections import Counter, defaultdict

DEFAULT_EXE = 'extracted/exe/Ballerburg.exe'
IMAGE_SCN_CNT_CODE = 0x20
IMAGE_SCN_MEM_EXECUTE = 0x20000000
MB = 1 << 20


class PE:
    def __init__(self, data):
        self.d = data
        pe = struct.unpack_from('<I', data, 0x3C)[0]
        if data[pe:pe + 4] != b'PE\0\0':
            raise ValueError('not a PE file')
        nsec = struct.unpack_from('<H', data, pe + 6)[0]
        optsz = struct.unpack_from('<H', data, pe + 20)[0]
        self.magic = struct.unpack_from('<H', data, pe + 24)[0]
        if self.magic != 0x10B:
            raise ValueError('only PE32 is handled')
        self.image_base = struct.unpack_from('<I', data, pe + 24 + 28)[0]
        dd = pe + 24 + 96
        self.dirs = [struct.unpack_from('<II', data, dd + 8 * i) for i in range(16)]
        self.sections = []  # (name, va, vsize, rawptr, rawsize, flags)
        sec = pe + 24 + optsz
        for i in range(nsec):
            o = sec + 40 * i
            name = data[o:o + 8].rstrip(b'\0').decode('ascii', 'replace')
            vsize, va, rsize, rptr = struct.unpack_from('<IIII', data, o + 8)
            flags = struct.unpack_from('<I', data, o + 36)[0]
            self.sections.append((name, va, vsize, rptr, rsize, flags))

    def rva_to_off(self, rva):
        for name, va, vsize, rptr, rsize, _ in self.sections:
            if va <= rva < va + max(vsize, rsize):
                return rptr + (rva - va)
        raise ValueError('rva %#x not in any section' % rva)

    def cstr(self, rva):
        off = self.rva_to_off(rva)
        end = self.d.index(b'\0', off)
        return self.d[off:end].decode('ascii', 'replace')

    def imports(self):
        """Return list of (dll, name_or_ord, iat_slot_va) for the static import directory."""
        rva, size = self.dirs[1]
        out = []
        if not rva:
            return out
        off = self.rva_to_off(rva)
        while True:
            oft, _, _, name_rva, ft = struct.unpack_from('<IIIII', self.d, off)
            if not (oft or ft or name_rva):
                break
            dll = self.cstr(name_rva)
            thunk_rva = oft or ft
            i = 0
            while True:
                entry = struct.unpack_from('<I', self.d, self.rva_to_off(thunk_rva) + 4 * i)[0]
                if entry == 0:
                    break
                if entry & 0x80000000:
                    label = 'ord:%d' % (entry & 0xFFFF)
                else:
                    label = self.cstr(entry + 2)
                out.append((dll, label, self.image_base + ft + 4 * i))
                i += 1
            off += 20
        return out


def scan_refs(pe, lo, hi, iat_slots):
    """Byte-scan executable sections for little-endian dwords in [lo, hi) or equal to an IAT slot."""
    hits = []  # (code_va, target_va, kind)
    iat_set = set(iat_slots)
    for name, va, vsize, rptr, rsize, flags in pe.sections:
        if not (flags & IMAGE_SCN_MEM_EXECUTE):
            continue
        chunk = pe.d[rptr:rptr + min(vsize, rsize)]
        for m in range(0, len(chunk) - 3):
            v = struct.unpack_from('<I', chunk, m)[0]
            if lo <= v < hi:
                hits.append((pe.image_base + va + m, v, 'data'))
            elif v in iat_set:
                hits.append((pe.image_base + va + m, v, 'iat'))
    return hits


def build(path):
    data = open(path, 'rb').read()
    pe = PE(data)
    secs = {s[0]: s for s in pe.sections}
    data_sec = secs['.data']
    d_lo = pe.image_base + data_sec[1]
    d_hi = d_lo + data_sec[2]
    imps = pe.imports()
    iat = {(dll, lab): slot for dll, lab, slot in imps}
    return pe, data, d_lo, d_hi, imps, iat


def main(argv):
    selfcheck = '--selfcheck' in argv
    api_filter = []
    args = [a for a in argv if a != '--selfcheck']
    if '--iat' in args:
        k = args.index('--iat')
        api_filter = args[k + 1:]
        args = args[:k]
    path = args[0] if args else DEFAULT_EXE
    pe, data, d_lo, d_hi, imps, iat = build(path)
    text_sec = [s for s in pe.sections if s[0] == '.text'][0]
    res = {}

    print('image_base=%#x sections=%d' % (pe.image_base, len(pe.sections)))
    for name, va, vsize, rptr, rsize, flags in pe.sections:
        init_zero = max(0, vsize - rsize) if vsize > rsize else 0
        print('  %-6s va=%#08x vsize=%#010x raw=%#08x rawsize=%#08x zero_fill=%#x exec=%d'
              % (name, va, vsize, rptr, rsize, init_zero, 1 if flags & IMAGE_SCN_MEM_EXECUTE else 0))
    data_sec = [s for s in pe.sections if s[0] == '.data'][0]
    res['data_va'] = d_lo
    res['data_vsize'] = d_hi - d_lo
    res['data_rawsize'] = data_sec[4]
    res['data_zero_fill'] = (d_hi - d_lo) - data_sec[4]
    print('.data buffer: VA %#x..%#x (%d bytes), file-backed %d bytes, zero-filled %d bytes'
          % (d_lo, d_hi, d_hi - d_lo, data_sec[4], res['data_zero_fill']))

    by_dll = Counter(dll for dll, _, _ in imps)
    print('imports: %d DLLs, %d functions' % (len(by_dll), len(imps)))
    for dll in sorted(by_dll):
        print('  %-20s %d' % (dll, by_dll[dll]))
    res['imports'] = len(imps)
    res['dlls'] = len(by_dll)

    slots = [slot for _, _, slot in imps]
    hits = scan_refs(pe, d_lo, d_hi, slots)
    data_hits = [h for h in hits if h[2] == 'data']
    iat_hits = [h for h in hits if h[2] == 'iat']
    res['data_refs'] = len(data_hits)
    res['iat_refs'] = len(iat_hits)

    # Bucket .data references per 1 MB
    buckets = Counter((t - d_lo) // MB for _, t, _ in data_hits)
    print('.data candidate refs: %d total, %d distinct targets' % (
        len(data_hits), len(set(t for _, t, _ in data_hits))))
    print('  per 1 MB bucket (offset from .data start):')
    for b in sorted(buckets):
        print('    +%2d MB  %d' % (b, buckets[b]))

    # IAT call-site counts for the API families this task covers
    fam = {
        'render (GDI)': ['BitBlt', 'CreateDIBitmap', 'CreateCompatibleDC', 'SetStretchBltMode',
                         'PatBlt', 'CreateBitmap', 'SelectPalette', 'GetDeviceCaps', 'SetDIBitsToDevice'],
        'input (USER32)': ['GetKeyState', 'GetKeyboardState', 'SetCapture', 'ReleaseCapture',
                           'SetWindowsHookExA', 'CallNextHookEx', 'PeekMessageA', 'GetMessageA',
                           'GetMessagePos', 'GetMessageTime', 'mouse_event', 'keybd_event',
                           'GetCursorPos', 'SetCursor', 'LoadCursorA'],
        'audio (mss32)': [l for d, l, _s in imps if d == 'mss32.dll'],
        'video (VTO)': [l for d, l, _s in imps if d == 'VTO.dll'],
    }
    call_sites = {}
    labels = {(d, l): s for d, l, s in imps}
    for family, names in fam.items():
        n = 0
        for nm in names:
            key = [k for k in labels if k[1] == nm or k[1].startswith('_' + nm) or k[1].split('@')[0] == nm]
            for k in key:
                n += sum(1 for _, t, kind in hits if kind == 'iat' and t == labels[k])
        call_sites[family] = n
        print('%-16s IAT-slot references in code: %d' % (family, n))
    res['call_sites'] = call_sites

    for want in api_filter:
        for (d, l), slot in sorted(labels.items()):
            if l == want or l.split('@')[0] == want:
                refs = [c for c, t, kind in hits if kind == 'iat' and t == slot]
                print('%s!%s slot=%#x refs=%s' % (d, l, slot, ' '.join('%#x' % r for r in refs[:12])))

    if selfcheck:
        # Invariants of this build, confirmed by REA/Ghidra in NOTES.md (P3.7).
        assert len(pe.sections) == 4, pe.sections
        assert res['data_vsize'] == 0x1EC6268, hex(res['data_vsize'])
        assert res['data_rawsize'] == 0x3E000, hex(res['data_rawsize'])
        assert res['data_va'] == 0x4FE000, hex(res['data_va'])
        assert res['data_zero_fill'] == res['data_vsize'] - res['data_rawsize']
        assert res['imports'] == 598 and res['dlls'] == 18, (res['imports'], res['dlls'])
        # The string d3d_dll.dll at VA 0x519040 is pushed in the startup function (REA xref 0x40d0a9).
        # The operand sits inside the instruction that REA reports (at most 6 bytes after its start).
        def near(code_va, t, kind='data'):
            return any(code_va <= c <= code_va + 6 and tt == t for c, tt, k in hits if k == kind)
        assert near(0x40D0A9, 0x519040), 'd3d_dll.dll push not found near REA xref 0x40d0a9'
        # The settings writer FUN_00411860 uses the ResolutionX/Y format strings (REA xrefs 0x411959, 0x41197a).
        assert near(0x411959, 0x51919C) and near(0x41197A, 0x519188), 'ResolutionX/Y refs not found'
        # Renderer function-pointer slots live in .data (loader stores LoadLibrary result near 0x222b570).
        assert d_lo <= 0x222B570 < d_hi
        assert res['data_refs'] > 0 and res['iat_refs'] > 0
        print('selfcheck ok')
    return res


if __name__ == '__main__':
    main(sys.argv[1:])
