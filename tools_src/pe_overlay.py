# P1.6: what lies after the last PE section (the "50-byte overlay") of Ballerburg.exe and Spawn.exe.
# Pure-stdlib PE parser. Reports the overlay offset and length, its bytes, and which structure
# references it. The debug directory (IMAGE_DEBUG_TYPE_CODEVIEW) points at it: the overlay is a
# CodeView NB10 record (PDB 2.0 info), not appended data.
# Usage: python3 -I pe_overlay.py [<exe> ...] [--selfcheck]
#        default: extracted/exe/Ballerburg.exe and extracted/exe/Spawn.exe
import math
import struct
import sys

DEFAULTS = ['extracted/exe/Ballerburg.exe', 'extracted/exe/Spawn.exe']

# Expected values, checked on the local media by --selfcheck (see NOTES.md, P1.6).
EXPECT = {
    'Ballerburg.exe': dict(file_size=1310770, raw_end=0x140000, overlay_len=50,
                           dbg_ptr=0x140000, dbg_len=28, ts=0x3bfa5340, age=2,
                           pdb='D:\\Projects\\Odin\\Release\\Odin.pdb', security=(0, 0)),
    'Spawn.exe': dict(file_size=1310770, raw_end=0x140000, overlay_len=50,
                      dbg_ptr=0x140000, dbg_len=28, ts=0x3bfa5521, age=1,
                      pdb='D:\\Projects\\Odin\\Release\\Odin.pdb', security=(0, 0)),
}


def entropy(b):
    if not b:
        return 0.0
    n = len(b)
    counts = [0] * 256
    for x in b:
        counts[x] += 1
    return -sum(c / n * math.log2(c / n) for c in counts if c)


def analyse(path):
    d = open(path, 'rb').read()
    pe = struct.unpack_from('<I', d, 0x3C)[0]
    assert d[pe:pe + 4] == b'PE\0\0', 'not a PE file'
    nsec = struct.unpack_from('<H', d, pe + 6)[0]
    optsz = struct.unpack_from('<H', d, pe + 20)[0]
    magic = struct.unpack_from('<H', d, pe + 24)[0]
    assert magic == 0x10B, 'expected PE32'
    dd = pe + 24 + 96
    dirs = [struct.unpack_from('<II', d, dd + 8 * i) for i in range(16)]
    image_base = struct.unpack_from('<I', d, pe + 24 + 28)[0]
    sec_off = pe + 24 + optsz
    sections = []
    for i in range(nsec):
        o = sec_off + 40 * i
        name = d[o:o + 8].rstrip(b'\0').decode('ascii', 'replace')
        vsize, va, rsize, rptr = struct.unpack_from('<IIII', d, o + 8)
        sections.append(dict(name=name, va=va, vsize=vsize, rsize=rsize, rptr=rptr))
    raw_end = max(s['rptr'] + s['rsize'] for s in sections)
    overlay = d[raw_end:]

    # Debug directory (data directory 6): entries of 28 bytes.
    def rva_to_off(rva):
        for s in sections:
            if s['va'] <= rva < s['va'] + max(s['vsize'], s['rsize']):
                return rva - s['va'] + s['rptr']
        raise ValueError('rva not in a section: %#x' % rva)

    dbg = []
    drva, dsize = dirs[6]
    if drva:
        base = rva_to_off(drva)
        for k in range(dsize // 28):
            ch, ts, mj, mn, typ, sz, arva, ptr = struct.unpack_from('<IIHHIIII', d, base + 28 * k)
            ent = dict(type=typ, size=sz, rva=arva, ptr=ptr, ts=ts)
            if typ == 2 and ptr:  # IMAGE_DEBUG_TYPE_CODEVIEW
                sig = d[ptr:ptr + 4]
                assert sig == b'NB10', 'codeview record is not NB10: %r' % sig
                _off, cv_ts, age = struct.unpack_from('<III', d, ptr + 4)
                end = d.index(b'\0', ptr + 16)
                ent.update(nb10_ts=cv_ts, age=age, pdb=d[ptr + 16:end].decode('latin-1'))
            dbg.append(ent)
    return dict(path=path, size=len(d), pe=pe, optsz=optsz, dirs=dirs, sections=sections, image_base=image_base,
                raw_end=raw_end, overlay=overlay, dbg=dbg, entry=struct.unpack_from('<I', d, pe + 40)[0])


def report(info):
    ov = info['overlay']
    print('%s: %d bytes, entry %#x' % (info['path'], info['size'], info['entry']))
    print('  sections: ' + ', '.join('%s va=%#x raw=%#x+%d' % (s['name'], s['va'], s['rptr'], s['rsize'])
                                     for s in info['sections']))
    print('  last section raw end: %#x' % info['raw_end'])
    print('  overlay: offset %#x, length %d, entropy %.2f' % (info['raw_end'], len(ov), entropy(ov)))
    print('  overlay hex: ' + ov.hex(' '))
    print('  security (certificate) directory: %s' % (info['dirs'][4],))
    for e in info['dbg']:
        if e['type'] == 2:
            print('  debug CODEVIEW -> ptr %#x size %d: NB10 ts %#x age %d pdb %r'
                  % (e['ptr'], e['size'], e['nb10_ts'], e['age'], e['pdb']))
        else:
            print('  debug type %d -> ptr %#x size %d' % (e['type'], e['ptr'], e['size']))


def selfcheck(infos):
    for info in infos:
        name = info['path'].replace('\\', '/').split('/')[-1]
        ex = EXPECT[name]
        ov = info['overlay']
        assert info['size'] == ex['file_size'], (name, info['size'])
        assert info['raw_end'] == ex['raw_end'], (name, hex(info['raw_end']))
        assert len(ov) == ex['overlay_len'] == 50, (name, len(ov))
        assert info['size'] == info['raw_end'] + len(ov)
        # The overlay is exactly the NB10 record: 4 sig + 4 offset + 4 ts + 4 age + pdb path with NUL.
        assert len(ov) == 16 + len(ex['pdb']) + 1
        assert ov[:4] == b'NB10' and ov[4:8] == b'\0\0\0\0'
        dbg = [e for e in info['dbg'] if e['type'] == 2]
        assert len(dbg) == 1, name
        e = dbg[0]
        assert e['ptr'] == ex['dbg_ptr'] == info['raw_end'], (name, hex(e['ptr']))
        assert e['size'] == len(ov), (name, e['size'])
        assert e['nb10_ts'] == ex['ts'] and e['age'] == ex['age'] and e['pdb'] == ex['pdb'], name
        assert info['dirs'][4] == ex['security'], 'no certificate table'
        print('%s: selfcheck OK (overlay %d bytes = NB10 record, ts %#x, age %d)'
              % (name, len(ov), e['nb10_ts'], e['age']))


def main(argv):
    paths = [a for a in argv if not a.startswith('--')] or DEFAULTS
    infos = [analyse(p) for p in paths]
    for info in infos:
        report(info)
    if '--selfcheck' in argv:
        selfcheck(infos)


if __name__ == '__main__':
    main(sys.argv[1:])
