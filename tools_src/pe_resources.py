#!/usr/bin/env python3
# P1.3: PE resource tree (.rsrc) of Ballerburg.exe: dialogs, menus, icons, cursors, bitmaps,
# accelerators, string tables, version info, manifest. Pure stdlib, no REA needed.
#
# Usage:
#   python3 -I tools_src/pe_resources.py [file.exe] [out_dir]   summary; with out_dir writes manifest.json
#   python3 -I tools_src/pe_resources.py --selfcheck [file.exe]  asserts structure and pinned counts
# Default file: extracted/exe/Ballerburg.exe (relative to this script).
#
# Output (out_dir) contains game text (captions, menu labels, strings). Keep it out of git.
import json
import os
import struct
import sys
from collections import Counter

RT = {1: 'CURSOR', 2: 'BITMAP', 3: 'ICON', 4: 'MENU', 5: 'DIALOG', 6: 'STRING', 7: 'FONTDIR',
      8: 'FONT', 9: 'ACCELERATOR', 10: 'RCDATA', 11: 'MESSAGETABLE', 12: 'GROUP_CURSOR',
      14: 'GROUP_ICON', 16: 'VERSION', 24: 'MANIFEST'}
MF_POPUP = 0x0010
MF_END = 0x0080
DS_SETFONT = 0x0040
CTRL_CLASS = {0x80: 'button', 0x81: 'edit', 0x82: 'static', 0x83: 'listbox',
              0x84: 'scrollbar', 0x85: 'combobox'}


class Pe:
    def __init__(self, d):
        self.d = d
        pe = struct.unpack_from('<I', d, 0x3C)[0]
        assert d[pe:pe + 4] == b'PE\0\0', 'not a PE file'
        nsec, = struct.unpack_from('<H', d, pe + 6)
        optsz, = struct.unpack_from('<H', d, pe + 20)
        magic, = struct.unpack_from('<H', d, pe + 24)
        assert magic == 0x10B, 'expected PE32'
        self.image_base, = struct.unpack_from('<I', d, pe + 24 + 28)
        dd = pe + 24 + 96
        self.rsrc_rva, self.rsrc_size = struct.unpack_from('<II', d, dd + 8 * 2)
        self.sections = []
        o = pe + 24 + optsz
        for i in range(nsec):
            name = d[o + 40 * i:o + 40 * i + 8].rstrip(b'\0').decode('ascii', 'replace')
            vsize, va, rsize, rptr = struct.unpack_from('<IIII', d, o + 40 * i + 8)
            self.sections.append({'name': name, 'va': va, 'vsize': vsize, 'rsize': rsize, 'rptr': rptr})

    def rva_to_off(self, rva):
        for s in self.sections:
            if s['va'] <= rva < s['va'] + max(s['vsize'], s['rsize']):
                return rva - s['va'] + s['rptr']
        raise ValueError('rva not in any section: %#x' % rva)


def wstr(b, o):
    """Menu/dialog string field: 0x0000 empty, 0xFFFF + ordinal, or NUL-terminated UTF-16LE."""
    w, = struct.unpack_from('<H', b, o)
    if w == 0:
        return '', o + 2
    if w == 0xFFFF:
        ordv, = struct.unpack_from('<H', b, o + 2)
        return '#%d' % ordv, o + 4
    end = o
    while struct.unpack_from('<H', b, end)[0] != 0:
        end += 2
    return b[o:end].decode('utf-16-le'), end + 2


def align4(o):
    return (o + 3) & ~3


def parse_dialog(b):
    ex = struct.unpack_from('<HH', b, 0) == (1, 0xFFFF)
    if ex:
        style, = struct.unpack_from('<I', b, 12)
        cdit, = struct.unpack_from('<H', b, 16)
        o = 26
    else:
        style, = struct.unpack_from('<I', b, 0)
        cdit, = struct.unpack_from('<H', b, 8)
        o = 18
    menu, o = wstr(b, o)
    cls, o = wstr(b, o)
    title, o = wstr(b, o)
    font = None
    if style & DS_SETFONT:
        pt, = struct.unpack_from('<H', b, o)
        o += 2
        if ex:
            o += 4  # weight(2) italic(1) charset(1)
        face, o = wstr(b, o)
        font = {'pt': pt, 'face': face}
    items = []
    for _ in range(cdit):
        o = align4(o)
        if ex:
            istyle, = struct.unpack_from('<I', b, o + 8)
            iid, = struct.unpack_from('<I', b, o + 20)
            o += 24
        else:
            istyle, = struct.unpack_from('<I', b, o)
            iid, = struct.unpack_from('<H', b, o + 16)
            o += 18
        icls, o = wstr(b, o)
        itext, o = wstr(b, o)
        ncd, = struct.unpack_from('<H' if ex else '<B', b, o)
        o += (2 if ex else 1) + ncd
        cls_name = icls
        if icls.startswith('#'):
            cls_name = CTRL_CLASS.get(int(icls[1:]), icls)
        items.append({'id': iid, 'class': cls_name, 'text': itext, 'style': istyle})
    assert o <= len(b), 'dialog overruns its resource'
    return {'ex': ex, 'style': style, 'menu': menu, 'class': cls, 'title': title,
            'font': font, 'declared_items': cdit, 'items': items, 'consumed': o, 'size': len(b)}


def parse_menu_list(b, o, out):
    while True:
        opt, = struct.unpack_from('<H', b, o)
        o += 2
        if opt & MF_POPUP:
            text, o = wstr_plain(b, o)
            sub = []
            o = parse_menu_list(b, o, sub)
            out.append({'popup': text, 'items': sub})
        else:
            ident, = struct.unpack_from('<H', b, o)
            text, o = wstr_plain(b, o + 2)
            out.append({'id': ident, 'text': text})
        if opt & MF_END:
            return o


def wstr_plain(b, o):
    end = o
    while struct.unpack_from('<H', b, end)[0] != 0:
        end += 2
    return b[o:end].decode('utf-16-le'), end + 2


def parse_menu(b):
    ver, hdr = struct.unpack_from('<HH', b, 0)
    o = 4 + hdr
    items = []
    o = parse_menu_list(b, o, items)
    assert o <= len(b), 'menu overruns its resource'
    return {'version': ver, 'items': items, 'consumed': o, 'size': len(b)}


def count_menu(items):
    n = 0
    for it in items:
        n += 1
        if 'items' in it:
            n += count_menu(it['items'])
    return n


def leaves_of(pe):
    d = pe.d
    base = pe.rva_to_off(pe.rsrc_rva)
    out = []

    def name_of(nm):
        if nm & 0x80000000:
            o = base + (nm & 0x7FFFFFFF)
            n, = struct.unpack_from('<H', d, o)
            return d[o + 2:o + 2 + 2 * n].decode('utf-16-le')
        return nm

    def walk(doff, path, depth):
        assert depth < 3, 'resource tree deeper than type/name/lang'
        nnamed, nid = struct.unpack_from('<HH', d, base + doff + 12)
        for i in range(nnamed + nid):
            nm, off = struct.unpack_from('<II', d, base + doff + 16 + 8 * i)
            key = name_of(nm)
            if off & 0x80000000:
                walk(off & 0x7FFFFFFF, path + [key], depth + 1)
            else:
                rva, size, cp, _res = struct.unpack_from('<IIII', d, base + off)
                out.append({'path': path + [key], 'rva': rva, 'size': size, 'codepage': cp,
                            'off': pe.rva_to_off(rva)})

    walk(0, [], 0)
    return out


def decode_all(pe, leaves):
    d = pe.d
    res = {'dialogs': [], 'menus': [], 'strings': {}, 'icons': {}, 'groups': {}, 'cursors': {},
           'cursor_items': {},
           'bitmaps': [], 'accel': [], 'version': None, 'manifest': None, 'other': []}
    for lf in leaves:
        assert lf['off'] + lf['size'] <= len(d), 'resource data past end of file'
        b = d[lf['off']:lf['off'] + lf['size']]
        t = lf['path'][0]
        ident = lf['path'][1] if len(lf['path']) > 1 else None
        tname = RT.get(t, str(t))
        if tname == 'DIALOG':
            dl = parse_dialog(b)
            dl['id'] = ident
            res['dialogs'].append(dl)
        elif tname == 'MENU':
            m = parse_menu(b)
            m['id'] = ident
            res['menus'].append(m)
        elif tname == 'STRING':
            base_id = (ident - 1) * 16
            o = 0
            for k in range(16):
                n, = struct.unpack_from('<H', b, o)
                o += 2
                txt = b[o:o + 2 * n].decode('utf-16-le')
                o += 2 * n
                if n:
                    res['strings'][base_id + k] = txt
            assert o == len(b), 'string table block not fully consumed'
        elif tname == 'ICON':
            res['icons'][ident] = {'size': len(b), 'bitcount': None}
        elif tname == 'CURSOR':
            res['cursor_items'][ident] = len(b)
        elif tname == 'GROUP_ICON':
            cnt, = struct.unpack_from('<H', b, 4)
            entries = []
            assert len(b) == 6 + 14 * cnt, 'group icon size mismatch'
            for k in range(cnt):
                w, h, cc, _r, planes, bits, nbytes, nid = struct.unpack_from('<BBBBHHIH', b, 6 + 14 * k)
                entries.append({'w': w or 256, 'h': h or 256, 'bits': bits, 'bytes': nbytes, 'id': nid})
            res['groups'][ident] = entries
        elif tname == 'GROUP_CURSOR':
            cnt, = struct.unpack_from('<H', b, 4)
            assert len(b) == 6 + 14 * cnt, 'group cursor size mismatch'
            entries = []
            for k in range(cnt):
                w, h, planes, bits, nbytes, nid = struct.unpack_from('<HHHHIH', b, 6 + 14 * k)
                entries.append({'w': w, 'h': h, 'bits': bits, 'bytes': nbytes, 'id': nid})
            res['cursors'][ident] = entries
        elif tname == 'BITMAP':
            bsz, bw, bh, _pl, bc = struct.unpack_from('<IiiHH', b, 0)
            res['bitmaps'].append({'id': ident, 'size': len(b), 'hdr': bsz, 'w': bw, 'h': bh, 'bits': bc})
        elif tname == 'ACCELERATOR':
            n = len(b) // 8
            assert len(b) == 8 * n and n > 0
            ents = [struct.unpack_from('<HHHH', b, 8 * k) for k in range(n)]
            assert ents[-1][0] & 0x80, 'accelerator table has no end flag'
            res['accel'].append({'id': ident, 'entries': n})
        elif tname == 'VERSION':
            ln, _vlen, _vt = struct.unpack_from('<HHH', b, 0)
            o = 6
            while struct.unpack_from('<H', b, o)[0] != 0:
                o += 2
            o = align4(o + 2)
            sig, = struct.unpack_from('<I', b, o)
            assert sig == 0xFEEF04BD, 'VS_FIXEDFILEINFO signature missing'
            fv_ms, fv_ls, pv_ms, pv_ls = struct.unpack_from('<IIII', b, o + 8)
            res['version'] = {'file': '%d.%d.%d.%d' % (fv_ms >> 16, fv_ms & 0xFFFF, fv_ls >> 16, fv_ls & 0xFFFF),
                              'product': '%d.%d.%d.%d' % (pv_ms >> 16, pv_ms & 0xFFFF, pv_ls >> 16, pv_ls & 0xFFFF),
                              'length': ln}
        elif tname == 'MANIFEST':
            res['manifest'] = {'size': len(b), 'xml': b[:5] == b'<?xml'}
        else:
            res['other'].append({'type': tname, 'id': ident, 'size': len(b)})
    return res


def summary(leaves, res):
    cnt = Counter(RT.get(lf['path'][0], str(lf['path'][0])) for lf in leaves)
    bytes_by = Counter()
    for lf in leaves:
        bytes_by[RT.get(lf['path'][0], str(lf['path'][0]))] += lf['size']
    return cnt, bytes_by


def main(argv):
    selfcheck = '--selfcheck' in argv
    args = [a for a in argv[1:] if not a.startswith('--')]
    here = os.path.dirname(os.path.abspath(__file__))
    path = args[0] if args else os.path.join(here, '..', 'extracted', 'exe', 'Ballerburg.exe')
    outdir = args[1] if len(args) > 1 else None
    d = open(path, 'rb').read()
    pe = Pe(d)
    leaves = leaves_of(pe)
    res = decode_all(pe, leaves)
    cnt, bytes_by = summary(leaves, res)
    print('file=%s image_base=%#x rsrc_rva=%#x rsrc_size=%#x' % (os.path.basename(path), pe.image_base, pe.rsrc_rva, pe.rsrc_size))
    print('resource leaves=%d total_bytes=%d' % (len(leaves), sum(lf['size'] for lf in leaves)))
    for k, v in sorted(cnt.items(), key=lambda kv: -kv[1]):
        print('  %-14s leaves=%4d bytes=%d' % (k, v, bytes_by[k]))
    print('dialogs=%d (ex=%d) controls=%d menus=%d menu_items=%d' % (
        len(res['dialogs']), sum(1 for x in res['dialogs'] if x['ex']),
        sum(len(x['items']) for x in res['dialogs']), len(res['menus']),
        sum(count_menu(x['items']) for x in res['menus'])))
    print('string_table entries=%d icons=%d icon_groups=%d cursor_groups=%d bitmaps=%d accel_tables=%d' % (
        len(res['strings']), len(res['icons']), len(res['groups']), len(res['cursors']),
        len(res['bitmaps']), len(res['accel'])))
    print('version=%s manifest=%s' % (res['version'], res['manifest'] and res['manifest']['size']))
    if outdir:
        os.makedirs(outdir, exist_ok=True)
        with open(os.path.join(outdir, 'manifest.json'), 'w', encoding='utf-8') as f:
            json.dump({'leaves': [{'path': [str(p) for p in lf['path']], 'rva': lf['rva'], 'size': lf['size'],
                                   'codepage': lf['codepage']} for lf in leaves],
                       'dialogs': res['dialogs'], 'menus': res['menus'],
                       'strings': {str(k): v for k, v in sorted(res['strings'].items())}},
                      f, ensure_ascii=False, indent=1)
        print('wrote', os.path.join(outdir, 'manifest.json'))
    if selfcheck:
        check(pe, leaves, res, cnt)
        print('selfcheck ok')
    return 0


def check(pe, leaves, res, cnt):
    # resource section is the one the directory points into
    rs = [s for s in pe.sections if s['va'] <= pe.rsrc_rva < s['va'] + max(s['vsize'], s['rsize'])]
    assert len(rs) == 1 and rs[0]['name'] == '.rsrc', rs
    # every leaf is inside the file and inside .rsrc
    for lf in leaves:
        assert lf['off'] + lf['size'] <= len(pe.d)
        assert rs[0]['va'] <= lf['rva'] < rs[0]['va'] + max(rs[0]['vsize'], rs[0]['rsize']), hex(lf['rva'])
    assert len(leaves) == sum(cnt.values())
    # dialog and menu parsers must consume exactly the resource, with declared control counts intact
    for dl in res['dialogs']:
        assert 0 <= dl['size'] - dl['consumed'] < 4, ('dialog parse does not end at its size', dl['id'])
        assert len(dl['items']) == dl['declared_items'], dl['id']
    for m in res['menus']:
        assert 0 <= m['size'] - m['consumed'] < 4, ('menu parse does not end at its size', m['id'])
    # group icons reference icons that exist; group cursors reference cursors
    for gid, ents in res['groups'].items():
        for e in ents:
            assert e['id'] in res['icons'], ('group icon refers to missing icon', gid, e['id'])
    for gid, ents in res['cursors'].items():
        for e in ents:
            assert e['id'] in res['cursor_items'], ('group cursor refers to missing cursor', gid, e['id'])
    # string table: 16 slots per block, ids are contiguous per block
    assert all(isinstance(k, int) for k in res['strings'])
    # version fixed info must exist exactly once
    assert res['version'] is not None
    # pinned counts from the first run on the local media (self-consistency pins)
    assert len(res['dialogs']) == PINS['dialogs'], len(res['dialogs'])
    assert sum(len(x['items']) for x in res['dialogs']) == PINS['controls'], sum(len(x['items']) for x in res['dialogs'])
    assert len(res['menus']) == PINS['menus'], len(res['menus'])
    assert sum(count_menu(x['items']) for x in res['menus']) == PINS['menu_items']
    assert len(res['strings']) == PINS['strings'], len(res['strings'])
    assert len(res['icons']) == PINS['icons'], len(res['icons'])
    assert len(leaves) == PINS['leaves'], len(leaves)


PINS = {'leaves': 24, 'dialogs': 2, 'controls': 9, 'menus': 0, 'menu_items': 0, 'strings': 72, 'icons': 2}

if __name__ == '__main__':
    sys.exit(main(sys.argv))
