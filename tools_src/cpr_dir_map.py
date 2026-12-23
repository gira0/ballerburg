# P2.2f, P2.2k: Main.cpr header directory: name <-> entry mapping, every record decoded.
#
# Directory record, in the order Archiver.dll reads it (notes/P8.4ab-name-page-walk.md):
#   u32 off | u32 size | u32 kind | name\0      first record at 0x30, the next one right after the NUL
#   * kind 2: LZ entry at off. One block: header (A, B, A, 1, W), size == B+8. Several blocks (S = 0x1A00):
#     decoded with cpr_lz_chain.decode_chain, size == chain extent + 4.
#   * kind 1: raw bytes at off, size bytes (no LZ header).
# Until P2.2k this tool started at the first NAME (0x3C) and gave each name the (off, size, kind) after it,
# so name k had the data of name k+1. That reading needed a special case for the last record. It is kept as
# walk_shifted only for the tools that compare the two orders (cpr_header_names, campaign_short_records).
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/cpr_dir_map.py <Main.cpr> [--csv FILE]
#   python3 -I tools_src/cpr_dir_map.py --selfcheck [Main.cpr]
import csv, os, re, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_decode import decode_lz, walk_header  # noqa: E402
from cpr_lz_chain import decode_chain  # noqa: E402

MAGIC = b'ASCARON_ARCHIVE V0.9'
TOOLTIPS = 636       # offsets in ml_tooltipspointer.dat
SHADING_BYTES = 1161  # unpacked size of every ShadingNN.dat
NAME_RE = re.compile(rb'[A-Za-z][\x21-\x7e]{0,120}\x00')


def walk(data):
    """Header records in the game's order. Returns (list of dicts, end of the walk)."""
    return walk_header(data)


def walk_shifted(data):
    """The wrong order used before P2.2k (each name with the fields after it). For comparisons only."""
    assert data[:20] == MAGIC, 'bad magic'
    count = struct.unpack_from('<I', data, 0x28)[0]
    pos, recs = 0x3C, []
    while len(recs) < count:
        m = NAME_RE.match(data, pos)
        assert m, f'no name at {pos:#x} (record {len(recs)})'
        name = m.group(0)[:-1].decode('latin1')
        e = m.end()                                  # first byte after the NUL
        off, size, kind = struct.unpack_from('<III', data, e)
        if kind in (1, 2):
            rec = {'name': name, 'off': off, 'size': size, 'kind': kind, 'at': pos}
            pos = e + 12
        else:
            # chained entry: first block header sits right after the name's NUL
            A, B, S, F, W = struct.unpack_from('<IIIII', data, e)
            assert F == 1 and S == 0x1A00 and off == A, f'unknown record kind at {pos:#x}'
            out, blocks = decode_chain(data, e)
            last = blocks[-1]
            end = last['off'] + 4 + last['B']
            rec = {'name': name, 'off': e, 'size': end - e, 'kind': 'chain', 'A': A,
                   'blocks': len(blocks), 'end': end, 'at': pos, '_bytes': len(out)}
            pos = end
        recs.append(rec)
    return recs, pos


def classify(data, recs):
    """Add class and decode results. One LZ block: header check + decode to A. Chain: decode. Raw: keep."""
    for r in recs:
        off = r['off']
        if r['kind'] == 1:
            blob = data[off: off + r['size']]
            r['class'] = 'raw-empty' if blob == b'\xff\xff\xff\xff' else 'raw'
            r['_bytes'] = len(blob)
            continue
        assert r['kind'] == 2, f"{r['name']}: unknown kind {r['kind']}"
        A, B, S, F, W = struct.unpack_from('<IIIII', data, off)
        assert F == 1, f"{r['name']}: flag {F:#x}"
        if S == A:
            out, _used, _total = decode_lz(data[off + 20: off + 8 + B], A, W)
            extent, r['class'] = B + 8, 'lz'
        else:
            out, blocks = decode_chain(data, off)
            extent = blocks[-1]['off'] + 4 + blocks[-1]['B'] - off + 4  # chain records count 4 bytes more
            r['class'], r['blocks'] = 'chain', len(blocks)
        assert len(out) == A, f"{r['name']}: decoded {len(out)} != {A}"
        assert extent == r['size'], f"{r['name']}: extent {extent} vs size {r['size']}"
        r['A'] = r['_bytes'] = A
        r['_out'] = out
    return recs


def manifest(recs):
    by = {}
    for r in recs:
        by[r['class']] = by.get(r['class'], 0) + 1
    return by


def selfcheck(path):
    data = open(path, 'rb').read()
    recs, end = walk(data)
    by = manifest(classify(data, recs))
    names = {r['name'].split('\\')[-1]: r for r in recs}
    assert len(recs) == len(names) == 113, (len(recs), len(names))  # header count 0x28 = 113
    assert end == recs[0]['off'] == 0x1020, hex(end)                # directory ends at the first body
    assert by == {'lz': 108, 'chain': 2, 'raw': 2, 'raw-empty': 1}, by
    # the bodies follow each other in record order, each in a slot of its size rounded up to 32 bytes
    for a, b in zip(recs, recs[1:]):
        assert b['off'] == a['off'] + ((a['size'] + 31) & ~31), (a['name'], b['name'])
    # content checks that do not depend on the DLL reading: each pointer table indexes its own text
    for text, pointer, count in (('ml_phrasen.dat', 'ml_phrasenpointer.dat', 684),
                                 ('ml_tooltips.dat', 'ml_tooltipspointer.dat', TOOLTIPS)):
        raw = names[pointer]['_out']
        offs = struct.unpack('<%dI' % (len(raw) // 4), raw)
        assert len(offs) == count and offs[0] == 0, (pointer, len(offs), offs[0])
        assert all(a < b for a, b in zip(offs, offs[1:])) and offs[-1] < names[text]['A'], pointer
        body = names[text]['_out']
        assert all(body[o - 1] == 0 for o in offs[1:]), f'{pointer}: an offset is not a string start'
    shading = [r for n, r in names.items() if n.startswith('Shading')]
    assert len(shading) == 28 and {r['class'] for r in shading} == {'lz'}
    assert {r['A'] for r in shading} == {SHADING_BYTES}, {r['A'] for r in shading}
    sine = names['sinelist.dat']
    assert (sine['off'], sine['size'], sine['class']) == (0xF240, 8192, 'raw')
    plateaus = [n for n in names if n.startswith('plateau.')]
    assert plateaus == ['plateau.-1', 'plateau.0', 'plateau.1', 'plateau.10', 'plateau.100', 'plateau.101']
    assert names['plateau.-1']['class'] == 'raw-empty' and names['plateau.0']['class'] == 'raw'
    for n in plateaus[1:]:   # one placement list each: ends with the only FF FF FF FF
        p = names[n]
        b = p['_out'] if p['kind'] == 2 else data[p['off']: p['off'] + p['size']]
        words = struct.unpack('<%dI' % (len(b) // 4), b)
        assert words.index(0xFFFFFFFF) == len(words) - 1, n
    old, _ = walk_shifted(data)
    moved = sum(1 for a, b in zip(old, recs) if a['off'] != b['off'])
    assert moved == 113, moved
    print(f'manifest: records=113 (count field 0x28) {by}, decoded {sum(r["_bytes"] for r in recs)} bytes')
    print(f'walk ends at {end:#x} = first body; bodies contiguous in record order; {moved} names moved by P2.2k')
    print(f'text tables: 684 and {TOOLTIPS} offsets, all string starts; 28 Shading tables of {SHADING_BYTES} bytes')
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv[1:] if a != '--selfcheck']
        return selfcheck(rest[0] if rest else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'Data', 'Main.cpr'))
    path = argv[1]
    data = open(path, 'rb').read()
    recs, end = walk(data)
    recs = classify(data, recs)
    if '--csv' in argv:
        with open(argv[argv.index('--csv') + 1], 'w', newline='') as f:
            w = csv.writer(f)
            w.writerow(['name', 'off', 'size', 'kind', 'class'])
            for r in recs:
                w.writerow([r['name'], f"{r['off']:#x}", r['size'], r['kind'], r['class']])
    print(manifest(recs))
    for r in recs[:5]:
        print(r['name'], hex(r['off']), r['size'], r['class'])


if __name__ == '__main__':
    sys.exit(main(sys.argv))
