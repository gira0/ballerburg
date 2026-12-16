# P2.2f: Main.cpr directory walk that does not break, and the name <-> entry mapping.
#
# Directory record (verified on Main.cpr, no REA):
#   name\0 | u32 off | u32 size | u32 kind
# The next record's name starts 12 bytes after the end of this record's kind dword (e + 12),
# except for a chained entry (see below). `kind` is 2 for an LZ entry (header at off, one block),
# 1 for a raw record (no LZ header), and for a chained entry it is S of the first block (0x1A00).
#   * kind 2: header at off = (A, B, A, 1, W), stream data[off+20 : off+8+B], size == B+8.
#   * kind 1: raw bytes at off, size bytes (no LZ header). Three such records in Main.cpr.
#   * chained: the record is name\0 followed directly by the first block header at name_end+1
#     (A, B, S, F, W). The chain is decoded with cpr_lz_chain.decode_chain; its last block ends
#     exactly where the next record's name begins (plateau.101 -> plateau.102 at 0x1415C).
# The old walk (cpr_list.py / read_directory) stopped at plateau.101 because it assumed kind 2
# after every record. Its "shifted names" were this chained record, not a one-record shift.
#
# Usage (run with -I; game media stays out of git):
#   python3 -I tools_src/cpr_dir_map.py <Main.cpr> [--csv FILE]
#   python3 -I tools_src/cpr_dir_map.py --selfcheck [Main.cpr]
import csv, os, re, struct, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cpr_lz_decode import decode_lz  # noqa: E402
from cpr_lz_chain import decode_chain  # noqa: E402

MAGIC = b'ASCARON_ARCHIVE V0.9'
NAME_RE = re.compile(rb'[A-Za-z][\x21-\x7e]{0,120}\x00')


def walk(data):
    """Walk the directory from 0x3C using the header count at 0x28. Returns a list of dicts."""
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
    """Add decode results. LZ single: header check + decode to A. Raw: keep bytes."""
    for r in recs:
        if r['kind'] == 2:
            off = r['off']
            A, B, A2, F, W = struct.unpack_from('<IIIII', data, off)
            ok = A2 == A and F == 1 and B + 8 == r['size']
            r['class'] = 'lz' if ok else 'lz-bad-header'
            if ok:
                out, used, total = decode_lz(data[off + 20: off + 8 + B], A, W)
                assert len(out) == A, f"{r['name']}: decoded {len(out)} != {A}"
                r['A'] = A
        elif r['kind'] == 1:
            blob = data[r['off']: r['off'] + r['size']]
            r['class'] = 'raw-empty' if blob == b'\xff\xff\xff\xff' else 'raw'
        else:
            r['class'] = 'chain-embedded'
    return recs


def classify_chains(data, recs):
    """kind-2 records whose header is a multi-block chain (S = 0x1A00): decode from off.
    The record size is the chain extent rounded up to 16 bytes (checked)."""
    for r in recs:
        if r['kind'] == 2 and r['class'] == 'lz-bad-header':
            out, blocks = decode_chain(data, r['off'])
            end = blocks[-1]['off'] + 4 + blocks[-1]['B']
            assert ((end + 15) & ~15) - r['off'] == r['size'], \
                f"{r['name']}: chain extent {end - r['off']} vs size {r['size']}"
            r['class'] = 'chain-at-off'
            r['A'] = struct.unpack_from('<I', data, r['off'])[0]
            r['blocks'] = len(blocks)
            r['end'] = end
            r['_bytes'] = len(out)
    return recs


def manifest(recs):
    by = {}
    for r in recs:
        by[r['class']] = by.get(r['class'], 0) + 1
    return by


def selfcheck(path):
    data = open(path, 'rb').read()
    recs, end = walk(data)
    recs = classify_chains(data, classify(data, recs))
    by = manifest(recs)
    assert len(recs) == 113, len(recs)                        # header count 0x28 = 113
    assert len({r['name'] for r in recs}) == 113, 'duplicate names'
    assert by == {'lz': 108, 'chain-at-off': 1, 'chain-embedded': 1, 'raw': 2, 'raw-empty': 1}, by
    emb = next(r for r in recs if r['class'] == 'chain-embedded')
    assert emb['name'] == 'Data\\Plateaus\\plateau.101' and emb['A'] == 0x1244F
    assert emb['blocks'] == 12 and emb['end'] == 0x9828 and emb['_bytes'] == 0x1244F
    atoff = next(r for r in recs if r['class'] == 'chain-at-off')
    assert atoff['name'] == 'Data\\ml_phrasenpointer.dat' and atoff['A'] == 0x79EA
    assert atoff['blocks'] == 5 and atoff['_bytes'] == 0x79EA and atoff['size'] == 0x2970
    lz = [r for r in recs if r['class'] == 'lz']
    assert all(r['off'] >= 0x1000 for r in lz)
    ml = next(r for r in recs if r['name'] == 'Data\\ml_phrasen.dat')
    assert ml['off'] == 0x9840 and ml['size'] == 1680 and ml['A'] == 0xAB0
    print(f'manifest: records=113 (count field 0x28) {by}')
    print('chains: plateau.101 embedded (12 blocks, A=0x1244F); ml_phrasenpointer at 0x9EE0 (5 blocks, A=0x79EA)')
    print(f'lz decoded to declared A: {len(lz)}/108; raw-empty Lv7_1_2 at 0x13D00 size 4 = FFFFFFFF')
    print('selfcheck ok')


def main(argv):
    if '--selfcheck' in argv:
        rest = [a for a in argv[1:] if a != '--selfcheck']
        return selfcheck(rest[0] if rest else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted', 'Data', 'Main.cpr'))
    path = argv[1]
    data = open(path, 'rb').read()
    recs, end = walk(data)
    recs = classify_chains(data, classify(data, recs))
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
