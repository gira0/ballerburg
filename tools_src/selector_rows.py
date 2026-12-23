# Letter-selector rows of campaign records (P8.3ce). Stdlib only, no REA.
#
# The loader reads each Kampagne record (Lv<c>_<n>_<k>.odn, 0x144 bytes) into the
# level-row area (FUN_0040d413, see kampagne_records.py):
#   k = 1 -> DAT_02399880            (selector row 0)
#   k = 2 -> DAT_023999c4 = DAT_02399880 + 0x144   (selector row 1)
# The per-player letter selector is the byte at DAT_0239988a + row*0x144 + p
# (FUN_004a0510 copies it into DAT_0237f488[p*0x160c]). So for every record the
# selector of player p is the record's byte 0x0a + p, and it must be 0..3 (the
# letter-string table index, P8.3cc). This tool checks that on the local media.
# It prints counts only, never payload bytes.
#
# Usage:
#   python3 -I tools_src/selector_rows.py [--root <repo root>]
#   python3 -I tools_src/selector_rows.py --selfcheck
import collections
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kampagne_records as K  # noqa: E402

REC = 0x144
SEL_OFF = 0x0a            # DAT_0239988a - DAT_02399880
ROW0 = 0x2399880         # loader base of the k=1 record
ROW1 = 0x23999c4         # loader base of the k=2 record

assert ROW1 - ROW0 == REC
assert ROW0 + SEL_OFF == 0x239988a


def report(root):
    parsed = K.load(root)
    recs = [p for p in parsed if not p['raw'] and len(p['payload']) == REC]
    by_k = collections.Counter(p['k'] for p in recs)
    all_in_range = collections.Counter()
    values = collections.Counter()
    for p in recs:
        sel = p['payload'][SEL_OFF:SEL_OFF + 4]
        all_in_range[p['k']] += all(b <= 3 for b in sel)
        for b in sel:
            values[b] += 1
    keys = {(p['c'], p['n'], p['k']) for p in parsed if not p['raw']}
    k2_with_k1 = sum(1 for (c, n, k) in keys if k == 2 and (c, n, 1) in keys)
    return {
        'records_144': dict(sorted(by_k.items())),
        'records_all_selectors_0_3': dict(sorted(all_in_range.items())),
        'selector_value_counts': dict(sorted(values.items())),
        'k2_with_k1_partner': k2_with_k1,
    }


def selfcheck(root):
    rep = report(root)
    for key in sorted(rep):
        print('%s: %s' % (key, rep[key]))
    assert rep['records_144'] == {1: 58, 2: 13}, rep['records_144']
    assert rep['records_all_selectors_0_3'] == {1: 58, 2: 13}, rep['records_all_selectors_0_3']
    assert set(rep['selector_value_counts']) == {0, 1, 2, 3}, rep['selector_value_counts']
    assert sum(rep['selector_value_counts'].values()) == 4 * 71
    assert rep['k2_with_k1_partner'] == 16
    print('selfcheck ok')
    return 0


def main(argv):
    root = os.path.normpath(os.path.join(HERE, '..'))
    if '--root' in argv:
        root = argv[argv.index('--root') + 1]
    if '--selfcheck' in argv:
        return selfcheck(root)
    for key, val in sorted(report(root).items()):
        print('%s: %s' % (key, val))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
