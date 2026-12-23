# Kampagne level-record loader contract (P2.5). Stdlib only, no REA.
#
# Loader (Ghidra, FUN_0040d413 pseudo-code, evidence in notes/P2.5-level-record-fields.md):
#   FUN_004b8b92(buf, "Data\Kampagne\Lv%d_%d_%d.odn", chapter, level, k)
#   k = 1 for the primary record: read 0x144 bytes into DAT_02399880
#   k = 2 for the second record, only when a flag table at DAT_005364b7[chapter*8+level] is set:
#         read 0x144 bytes into DAT_023999c4 (= DAT_02399880 + 0x144)
# This script checks the directory side of that contract on the local media:
#   - 74 Kampagne names, all matching Lv<c>_<n>_<k>.odn, k in {1,2}
#   - every k=2 record has a k=1 partner for the same (c, n)
#   - payload sizes: 71 x 324 bytes (0x144), 3 x 292 bytes (k=2 only)
#   - all 74 records are LZ. Names follow the game's record order (cpr_header_names.py, P8.3ch);
#     before P8.3ch every payload carried the name of the record before it.
# It prints counts and hashes, never game text or payload bytes.
#
# Usage:
#   python3 -I tools_src/kampagne_records.py [--root <repo root>]
#   python3 -I tools_src/kampagne_records.py --selfcheck
import collections
import hashlib
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import autodata_levels as A  # noqa: E402
import cpr_lz_decode as L  # noqa: E402

REC = 0x144  # bytes the loader reads per record


def load(root):
    main = os.path.join(root, 'extracted', 'Data', 'Main.cpr')
    d, odn, _ = A.campaign_records(main)
    parsed = []
    for r in odn:
        base = r['name'].split('\\')[-1]
        c, n, k = map(int, A.ODN_RE.match(base).groups())
        if r['kind'] == 2:
            out, info = L.decode_entry(d, r['off'])
            assert info['A'] == len(out), (base, info['A'], len(out))
            payload = out
        else:
            payload = d[r['off']:r['off'] + r['size']]
        parsed.append({'c': c, 'n': n, 'k': k, 'raw': r['kind'] != 2, 'payload': payload})
    return parsed


def report(parsed):
    names = len(parsed)
    ks = collections.Counter(p['k'] for p in parsed)
    lz = [p for p in parsed if not p['raw']]
    sizes = collections.Counter(len(p['payload']) for p in lz)
    by_key = {(p['c'], p['n'], p['k']): p for p in parsed}
    k2_lz = [p for p in lz if p['k'] == 2]
    k2_with_k1 = sum(1 for p in k2_lz if (p['c'], p['n'], 1) in by_key)
    raw = [p for p in parsed if p['raw']]
    k2_diff = []
    for p in k2_lz:
        a = by_key[(p['c'], p['n'], 1)]['payload']
        b = p['payload']
        if len(a) == len(b) == REC:
            k2_diff.append(sum(1 for i in range(0, REC, 4) if a[i:i + 4] != b[i:i + 4]))
    digest = hashlib.sha256(b''.join(p['payload'] for p in sorted(lz, key=lambda p: (p['c'], p['n'], p['k'])))).hexdigest()[:16]
    return {
        'names': names,
        'k_counts': dict(sorted(ks.items())),
        'lz': len(lz),
        'raw': len(raw),
        'raw_names': [('Lv%d_%d_%d' % (p['c'], p['n'], p['k'])) for p in raw],
        'raw_hex': raw[0]['payload'].hex() if raw else None,
        'sizes': dict(sorted(sizes.items())),
        'k2_lz': len(k2_lz),
        'k2_with_k1_partner': k2_with_k1,
        'k2_words_differing_min_max': (min(k2_diff), max(k2_diff)) if k2_diff else None,
        'lz_payload_sha256_16': digest,
    }


# Field offsets inside the 0x144-byte record (from the Ghidra decompile of FUN_0040d413,
# FUN_004a7f30 and FUN_00436330; see notes/P2.5-level-record-fields.md section 3).
OFF_THEME = 0x00      # byte 0: passed to FUN_004a7f30 (ambience/music band) and FUN_00436330 (level asset set)
OFF_PLATEAU = 0xAC    # 8 bytes: plateau indices, one per Plateau.%d read (8 reads in the loader)
N_PLATEAU = 8
OFF_WAPPEN = 0xC8     # 4 bytes: coat-of-arms/colour index into table DAT_0051a488 (stride 0x14)
N_WAPPEN = 4
OFF_FLAG = 0xF5       # 1 byte: compared with 0 and 4 in the loader (counter DAT_02378c58); meaning open
THEME_MAX = 0x1B      # highest theme value handled by the sound band table (0x1b = alien band)
SLOT_BLOCKS = 4       # 4 slots x 0x51 = 0x144, the record size (layout hypothesis, see notes)


def field_summary(parsed):
    # k=1 records of 324 bytes (all 58): the primary record the loader reads at slot 0
    recs = [p['payload'] for p in parsed if not p['raw'] and p['k'] == 1 and len(p['payload']) == REC]
    theme = [r[OFF_THEME] for r in recs]
    plateau = [b for r in recs for b in r[OFF_PLATEAU:OFF_PLATEAU + N_PLATEAU]]
    wappen = [b for r in recs for b in r[OFF_WAPPEN:OFF_WAPPEN + N_WAPPEN]]
    flag = [r[OFF_FLAG] for r in recs]
    return {
        'k1_324_records': len(recs),
        'theme_min_max': (min(theme), max(theme)),
        'theme_distinct': len(set(theme)),
        'plateau_min_max': (min(plateau), max(plateau)),
        'wappen_min_max': (min(wappen), max(wappen)),
        'flag_values': sorted(set(flag)),
    }


def check_layout():
    # The loader's constants must agree with each other.
    assert SLOT_BLOCKS * 0x51 == REC
    assert OFF_PLATEAU + N_PLATEAU <= REC and OFF_WAPPEN + N_WAPPEN <= REC
    assert OFF_WAPPEN == 0xC8 and OFF_PLATEAU == 0xAC and OFF_FLAG == 0xF5
    assert OFF_WAPPEN + N_WAPPEN <= OFF_FLAG  # wappen bytes do not overlap the flag byte


def selfcheck(root):
    check_layout()
    fs = field_summary(load(root))
    for key in sorted(fs):
        print('field %s: %s' % (key, fs[key]))
    assert fs['k1_324_records'] == 58, fs['k1_324_records']
    # theme byte stays inside the sound-band table (0..0x1b) on every primary record
    assert fs['theme_min_max'][0] == 0 and fs['theme_min_max'][1] <= THEME_MAX, fs['theme_min_max']
    assert fs['theme_distinct'] >= 20
    assert fs['plateau_min_max'][1] <= 255 and fs['wappen_min_max'][1] <= 255
    # the flag byte only takes 0..3 locally, so the loader's `== 4` branch never fires here
    assert fs['flag_values'] and max(fs['flag_values']) <= 3, fs['flag_values']
    rep = report(load(root))
    for key in sorted(rep):
        print('%s: %s' % (key, rep[key]))
    assert rep['names'] == 74
    assert rep['k_counts'] == {1: 58, 2: 16}, rep['k_counts']
    assert rep['lz'] == 74 and rep['raw'] == 0
    assert rep['sizes'] == {292: 3, 324: 71}, rep['sizes']
    assert rep['k2_lz'] == 16 and rep['k2_with_k1_partner'] == 16
    lo, hi = rep['k2_words_differing_min_max']
    assert (lo, hi) == (4, 50), (lo, hi)
    # every 292-byte payload is a k=2 record (P8.3ch: none of them is requested by the loader)
    lz = [p for p in load(root) if not p['raw']]
    assert all(p['k'] == 2 for p in lz if len(p['payload']) == 292)
    print('selfcheck ok')
    return 0


def main(argv):
    root = os.path.normpath(os.path.join(HERE, '..'))
    if '--root' in argv:
        root = argv[argv.index('--root') + 1]
    if '--selfcheck' in argv:
        return selfcheck(root)
    for key, val in sorted(report(load(root)).items()):
        print('%s: %s' % (key, val))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
