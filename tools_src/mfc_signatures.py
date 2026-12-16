# P1.4 / P1.5: find the MFC library classes in Ballerburg.exe from their MSVC RTTI and MFC
# CRuntimeClass records, then list the functions that belong to them (vtable entries and
# CreateObject factories). Everything not reached from those seeds is game code (or unknown).
# Pure-stdlib PE reader (no pefile, no disassembler). Output goes to extracted_out/ (gitignored).
# Usage: python3 -I tools_src/mfc_signatures.py [<Ballerburg.exe>] [--out DIR] [--selfcheck]
#   default path: extracted/exe/Ballerburg.exe; default out: extracted_out/mfc
import json
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


class Image:
    """Section-aware view of a PE32 image addressed by virtual address (VA)."""

    def __init__(self, data):
        self.d = data
        pe = struct.unpack_from('<I', data, 0x3C)[0]
        assert data[pe:pe + 4] == b'PE\0\0', 'not a PE file'
        nsec = struct.unpack_from('<H', data, pe + 6)[0]
        optsz = struct.unpack_from('<H', data, pe + 20)[0]
        self.base = struct.unpack_from('<I', data, pe + 24 + 28)[0]
        self.secs = []  # (name, va, vsize, rawptr, rawsize, characteristics)
        sec = pe + 24 + optsz
        for i in range(nsec):
            o = sec + 40 * i
            name = data[o:o + 8].rstrip(b'\0').decode('ascii', 'replace')
            vsize, va, rsize, rptr = struct.unpack_from('<IIII', data, o + 8)
            ch = struct.unpack_from('<I', data, o + 36)[0]
            self.secs.append((name, self.base + va, max(vsize, rsize), rptr, rsize, ch))

    def va_to_off(self, va):
        for name, sva, size, rptr, rsize, ch in self.secs:
            if sva <= va < sva + size:
                off = va - sva
                if off < rsize:
                    return rptr + off
                return None
        return None

    def section_of(self, va):
        for name, sva, size, rptr, rsize, ch in self.secs:
            if sva <= va < sva + size:
                return name
        return None

    def u32(self, va):
        off = self.va_to_off(va)
        if off is None or off + 4 > len(self.d):
            return None
        return struct.unpack_from('<I', self.d, off)[0]

    def cstr(self, va, maxlen=256):
        off = self.va_to_off(va)
        if off is None:
            return None
        end = self.d.find(b'\0', off, off + maxlen)
        if end < 0:
            return None
        return self.d[off:end].decode('ascii', 'replace')

    def in_image_range(self, v):
        return any(sva <= v < sva + size for _, sva, size, _, _, _ in self.secs)


def rtti_names(img):
    """All MSVC RTTI type names '.?AV<name>@@' with the VA of their TypeDescriptor."""
    out = {}
    for m in re.finditer(rb'\.\?AV([A-Za-z_0-9@]{1,120}?)@@', img.d):
        off = m.start()
        # map file offset back to VA through the section that holds it
        for name, sva, size, rptr, rsize, ch in img.secs:
            if rptr <= off < rptr + rsize:
                va = sva + (off - rptr)
                # TypeDescriptor: vtable(4) spare(4) name(...); the name starts at TD+8
                out[m.group(1).decode('ascii')] = va - 8
                break
    return out


# Class names that MFC 4.x / 6.0 declares (afx*.h, static CRT build). An RTTI name outside this
# list is reported as "other" for review. CNewTypeDlg is the one such name in Ballerburg.exe: a
# game dialog that carries RTTI, and it is the owner of message map 0x4f1628 (see NOTES.md).
MFC_NAMES = {
    'AFX_CTL3D_STATE', 'AFX_CTL3D_THREAD', 'AFX_MODULE_STATE', 'AFX_MODULE_THREAD_STATE',
    'AFX_BASE_MODULE_STATE', 'AFX_OLE_STATE', 'AFX_THREAD_STATE', 'AFX_WIN_STATE',
    'CObject', 'CFile', 'CException', 'CFileException', 'CCmdTarget', 'CCmdUI', 'CTestCmdUI',
    'CTempWnd', 'CNoTrackObject', 'CWnd', 'CRgn', 'CGdiObject', 'CDC', 'CClientDC', 'CWindowDC',
    'CPaintDC', 'CPen', 'CBrush', 'CTempDC', 'CTempGdiObject', 'CSimpleException',
    'CResourceException', 'CUserException', 'CDialog', 'CStatic', 'CButton', 'CListBox',
    'CComboBox', 'CEdit', 'CScrollBar', 'CWinThread', 'CWinApp', 'CCommandLineInfo',
    'COccManager', 'CMemoryException', 'CNotSupportedException', 'CHandleMap', 'CMapPtrToPtr',
    'CMenu', 'CTempMenu', 'CRecentFileList', 'CFont', 'CEnumArray', 'CEnumUnknown',
    'COleControlContainer', 'COleControlSite', 'CDataSourceControl', 'CMemFile', 'CPtrList',
    'CFrameWnd', 'COleDispatchImpl', 'COleDispatchException', 'CInnerUnknown', 'CArchiveStream',
    'COleStreamFile', 'CSharedFile', 'CArchiveException', 'CCommonDialog', 'COleDialog',
    'COleBusyDialog', 'COleControlLock', 'COleObjectFactory', 'COleDataSource', 'CEnumFormatEtc',
    'COleMessageFilter', 'COleException', 'CTypeLibCacheMap', 'CFileDialog', 'CDocManager',
    'COleControl', 'COleIPFrameWnd',
}


def mfc_or_other(rtti):
    """'MFC' if the RTTI name is an MFC class (nested 'X@Y' names use the outer class Y), else 'other'."""
    parts = rtti.split('@')
    head = parts[0].lstrip('_')
    if head.startswith('X') and len(parts) > 1:  # nested MFC helper, e.g. XOleIPFrame@COleControlContainer
        head = parts[1].lstrip('_')
    return 'MFC' if (head in MFC_NAMES or head.startswith('AFX_')) else 'other'


def class_from_rtti(name):
    """'CWnd' from 'CWnd@@', 'XOleIPFrame@COleControlContainer' -> nested name kept whole."""
    return name.replace('@', '::')


def find_vtables(img, td_by_name):
    """For each RTTI type descriptor, find the Complete Object Locator (COL) and the vtables it heads."""
    results = {}
    for name, td in td_by_name.items():
        # COL field pTypeDescriptor sits at COL+12. Absolute (VC6, signature 0) or RVA (signature 1).
        cols = set()
        for cand in (td, td - img.base):
            pat = struct.pack('<I', cand)
            pos = img.d.find(pat)
            while pos >= 0:
                # file offset -> VA
                va_col = None
                for _, sva, size, rptr, rsize, ch in img.secs:
                    if rptr <= pos < rptr + rsize:
                        va_col = sva + (pos - rptr) - 12
                        break
                if va_col is not None:
                    sig = img.u32(va_col)
                    if sig in (0, 1):
                        cols.add(va_col)
                pos = img.d.find(pat, pos + 1)
        vts = []
        for col in sorted(cols):
            # a vtable is preceded by a pointer to its COL (vtable[-1])
            ptrs = (col, col + img.base if col < img.base else col)
            for cand in set(ptrs):
                pat = struct.pack('<I', cand)
                pos = img.d.find(pat)
                while pos >= 0:
                    for _, sva, size, rptr, rsize, ch in img.secs:
                        if rptr <= pos < rptr + rsize:
                            va_slot = sva + (pos - rptr)
                            vts.append(va_slot + 4)
                            break
                    pos = img.d.find(pat, pos + 1)
        results[name] = {'td': td, 'cols': sorted(cols), 'vtables': sorted(set(vts))}
    return results


def vtable_entries(img, vt, text_secs, limit=256):
    """Function pointers in a vtable: entries stop at the first value that is not code."""
    out = []
    for i in range(limit):
        v = img.u32(vt + 4 * i)
        if v is None or not any(sva <= v < sva + size for _, sva, size, _, _, _ in text_secs):
            break
        out.append(v)
    return out


def cruntime_classes(img, class_names):
    """Find CRuntimeClass records: {name ptr, objsize, schema, createfn, base, next} in data.

    class_names: set of plain names (e.g. 'CWnd') that have a string in the image.
    Validated by requiring that m_pBaseClass (+0x10) is 0 or another record whose name resolves.
    """
    # map name string VA for each plain class name
    name_va = {}
    for nm in class_names:
        pat = nm.encode('ascii') + b'\0'
        pos = img.d.find(pat)
        while pos >= 0:
            # string must start at a boundary (preceded by \0 or start of section)
            if pos == 0 or img.d[pos - 1] == 0:
                for _, sva, size, rptr, rsize, ch in img.secs:
                    if rptr <= pos < rptr + rsize:
                        name_va.setdefault(nm, sva + (pos - rptr))
                        break
                break
            pos = img.d.find(pat, pos + 1)
    recs = {}
    for nm, sva_str in name_va.items():
        pat = struct.pack('<I', sva_str)
        pos = img.d.find(pat)
        while pos >= 0:
            va = None
            for _, sva, size, rptr, rsize, ch in img.secs:
                if rptr <= pos < rptr + rsize:
                    va = sva + (pos - rptr)
                    break
            if va is not None:
                objsz = img.u32(va + 4)
                create = img.u32(va + 0xC)
                base = img.u32(va + 0x10)
                if objsz is not None and 0 < objsz < 0x10000 and create is not None:
                    if create == 0 or img.in_image_range(create):
                        if base == 0 or (img.in_image_range(base) and img.cstr(img.u32(base) or 0)):
                            recs.setdefault(nm, {'va': va, 'objsize': objsz,
                                                 'create': create or None,
                                                 'base': base or None})
            pos = img.d.find(pat, pos + 1)
    return recs


AFX_ENTRY = 24  # AFX_MSGMAP_ENTRY on x86: nMessage, nCode, nID, nLastID, nSig, pfn (6 dwords)
AFX_SIG_MAX = 0x1E  # AfxSig_end=0 .. AfxSig_lwl, the largest signature id in MFC 4.x/6.0


def message_maps(img, text):
    """AFX_MSGMAP structs: {pBaseMap, lpEntries}. Entries end with nMessage==0 and nSig==0 (AfxSig_end)."""
    maps = []
    for name, sva, size, rptr, rsize, ch in img.secs:
        if name not in ('.rdata', '.data'):
            continue
        for off in range(rptr, rptr + rsize - 8, 4):
            base = struct.unpack_from('<I', img.d, off)[0]
            ent = struct.unpack_from('<I', img.d, off + 4)[0]
            if ent == 0 or not img.in_image_range(ent) or img.section_of(ent) not in ('.rdata', '.data'):
                continue
            if base != 0 and (not img.in_image_range(base) or img.section_of(base) not in ('.rdata', '.data')):
                continue
            # walk entries
            fns = []
            ok = False
            for i in range(0, 4096):
                e = ent + AFX_ENTRY * i
                eoff = img.va_to_off(e)
                if eoff is None or eoff + AFX_ENTRY > len(img.d):
                    break
                nmsg, ncode, nid, nlast, nsig, pfn = struct.unpack_from('<6I', img.d, eoff)
                if nmsg == 0 and nsig == 0:
                    ok = True
                    break
                if nsig > AFX_SIG_MAX or not any(sva2 <= pfn < sva2 + sz2 for _, sva2, sz2, _, _, _ in text):
                    break
                if nmsg > 0xFFFF and not (0xC000 <= nmsg <= 0xFFFF):
                    break
                fns.append(pfn)
            if ok and fns:
                maps.append({'map': sva + (off - rptr), 'base': base or None, 'entries': ent,
                             'count': len(fns), 'handlers': fns})
    return maps


def getter_functions(img, targets):
    """MFC accessor pattern: 'mov eax, imm32 ; ret' (B8 imm32 C3) returns &messageMap or &class.
    targets: {VA: label}. Returns {label: [function VA]} for each target that has such a getter."""
    found = {}
    for name, sva, size, rptr, rsize, ch in img.secs:
        if not (ch & 0x20000000):
            continue
        blob = img.d[rptr:rptr + rsize]
        for i in range(len(blob) - 6):
            if blob[i] == 0xB8 and blob[i + 5] == 0xC3:
                imm = struct.unpack_from('<I', blob, i + 1)[0]
                if imm in targets:
                    found.setdefault(targets[imm], []).append(sva + i)
    return found


def run(path, out_dir):
    data = open(path, 'rb').read()
    img = Image(data)
    text = [s for s in img.secs if s[5] & 0x20000000]  # IMAGE_SCN_MEM_EXECUTE
    td = rtti_names(img)
    mfc = {k: v for k, v in td.items()
           if not k.startswith('std@') and '@std' not in k and k not in ('exception', 'type_info')}
    other = sorted(k for k in mfc if mfc_or_other(k) == 'other')
    vt = find_vtables(img, mfc)
    # plain class names that appear as strings: every RTTI class name's last component
    plain = set()
    for k in mfc:
        base = k.split('@')[0]
        if re.fullmatch(r'[CA-Z][A-Za-z0-9_]*', base):
            plain.add(base)
    cr = cruntime_classes(img, plain)
    seeds = {}
    classes = []
    for k in sorted(mfc):
        info = vt.get(k, {'cols': [], 'vtables': []})
        ents = []
        for v in info['vtables']:
            for f in vtable_entries(img, v, text):
                ents.append(f)
        for f in ents:
            seeds.setdefault(f, set()).add(k)
        classes.append({'rtti': k, 'td': mfc[k], 'side': mfc_or_other(k), 'cols': len(info['cols']),
                        'vtables': [hex(x) for x in info['vtables']],
                        'vtable_fns': len(set(ents))})
    for nm, r in cr.items():
        if r['create']:
            seeds.setdefault(r['create'], set()).add('CreateObject:' + nm)
    mm = message_maps(img, text)
    tg = {m['map']: 'msgmap:' + hex(m['map']) for m in mm}
    tg.update({v['va']: 'runtimeclass:' + k for k, v in cr.items()})
    getters = getter_functions(img, tg)
    for lab, fns in getters.items():
        for f in fns:
            seeds.setdefault(f, set()).add('getter:' + lab)
    for m in mm:
        for h in m['handlers']:
            seeds.setdefault(h, set()).add('msgmap:' + hex(m['map']))
    seeds_list = sorted(seeds)
    os.makedirs(out_dir, exist_ok=True)
    summary = {
        'image_base': hex(img.base),
        'rtti_names': len(td),
        'rtti_mfc_like': len(mfc),
        'rtti_other': other,
        'rtti_mfc': len(mfc) - len(other),
        'rtti_with_col': sum(1 for k in mfc if vt[k]['cols']),
        'rtti_with_vtable': sum(1 for k in mfc if vt[k]['vtables']),
        'vtables': sum(len(vt[k]['vtables']) for k in mfc),
        'cruntime_records': len(cr),
        'message_maps': len(mm),
        'message_map_entries': sum(m['count'] for m in mm),
        'getter_functions': sum(len(v) for v in getters.values()),
        'seed_functions': len(seeds_list),
        'seed_in_code': sum(1 for f in seeds_list if any(sva <= f < sva + sz for _, sva, sz, _, _, _ in text)),
    }
    with open(os.path.join(out_dir, 'mfc_classes.json'), 'w') as fh:
        json.dump({'summary': summary, 'classes': classes,
                   'cruntime': {k: {'va': hex(v['va']), 'objsize': v['objsize'],
                                    'create': hex(v['create']) if v['create'] else None,
                                    'base': hex(v['base']) if v['base'] else None}
                                for k, v in sorted(cr.items())},
                   'message_maps': [{'map': hex(m['map']), 'base': hex(m['base']) if m['base'] else None,
                                     'entries': hex(m['entries']), 'count': m['count']} for m in mm],
                   'getters': {k: [hex(x) for x in v] for k, v in sorted(getters.items())},
                   'seeds': [{'va': hex(f), 'owners': sorted(seeds[f])} for f in seeds_list]},
                  fh, indent=1)
    return summary, cr, seeds_list, mfc, vt, img


def selfcheck(path):
    """Assert the numbers reported in NOTES.md (Ballerburg.exe, local media only)."""
    out = os.path.join(ROOT, 'extracted_out', 'mfc-selfcheck')
    summary, cr, seeds, mfc, vt, img = run(path, out)
    print(json.dumps(summary, indent=1))
    # every MFC-like RTTI name must have a COL and at least one vtable
    # Known gap: 7 base classes have a TypeDescriptor but no COL that points at it (see NOTES.md)
    missing = sorted(k for k in mfc if not vt[k]['cols'])
    assert missing == ['CCmdTarget', 'CCommonDialog', 'CException', 'CNoTrackObject', 'CObject',
                       'COleDialog', 'CSimpleException'], missing
    assert summary['rtti_mfc_like'] == 93, summary['rtti_mfc_like']
    assert summary['rtti_other'] == ['CNewTypeDlg'], summary['rtti_other']
    assert summary['rtti_mfc'] == 92, summary['rtti_mfc']
    assert summary['rtti_with_vtable'] == 86, summary
    assert summary['rtti_with_col'] == 86, summary
    assert summary['seed_in_code'] == summary['seed_functions'] == 625, summary
    assert summary['seed_functions'] > 0
    assert summary['message_maps'] > 0 and summary['message_map_entries'] > 0, summary
    assert summary['cruntime_records'] >= 30, summary['cruntime_records']
    for nm in ('CWnd', 'CWinApp', 'CFrameWnd', 'CDialog'):
        assert nm in cr, ('CRuntimeClass missing', nm)
    print('selfcheck ok')


def main(argv):
    args = [a for a in argv if not a.startswith('--')]
    if '--selfcheck' in argv:
        selfcheck(args[0] if args else os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe'))
        return 0
    out = os.path.join(ROOT, 'extracted_out', 'mfc')
    if '--out' in argv:
        out = argv[argv.index('--out') + 1]
    path = args[0] if args else os.path.join(ROOT, 'extracted', 'exe', 'Ballerburg.exe')
    summary, cr, seeds, mfc, vt, img = run(path, out)
    print(json.dumps(summary, indent=1))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
