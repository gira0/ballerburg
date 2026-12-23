# Explains the six k=2 campaign records the loader never requests (P8.3cg, names corrected by P8.3ch). Stdlib only, no REA.
#
# Loader FUN_0040d413 requests the second record Lv<c>_<n>_2.odn only through the format call at
# 0x40db5c, and only after this gate (objdump, 0x40db2a..0x40db4a):
#   c = DAT_02378c75; if c < 1 or c > 5 -> skip (cmp al,1 / jl 0x40dbb0 ; cmp al,5 / jg 0x40dbb0)
#   f = DAT_005364b7[c*8 + n]        (movsx ecx, n ; movsx eax, c ; mov dl,[ecx+eax*8+0x5364b7])
#   if f == 0 -> skip                 (test dl,dl ; jbe 0x40dbb0)
# So a k=2 file is never requested when c is 6..8 or when the flag is 0. The only other reader of the
# flag table is 0x43ebb0, which passes it to the format string "Odin_Sub: %d / %d" (display text).
# This script checks the gate bytes and the table on the local media and prints counts and level ids.
#
# Usage:
#   python3 -I tools_src/k2_flag_gate.py [--root <repo root>]
#   python3 -I tools_src/k2_flag_gate.py --selfcheck
import collections
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kampagne_records as K  # noqa: E402
import selector_index_range as S  # noqa: E402

GATE_VA = 0x40DB2A       # mov al, DAT_02378c75 (chapter)
GATE_LEN = 0x40DB4A - GATE_VA + 1
K2_NAME_CALL = 0x40DB5C  # push 0x518fa4 ("Data/Kampagne/Lv%d_%d_%d.odn") for the k=2 read
EXPECTED_FLAG0_K2 = [(1, 4), (2, 3), (2, 8), (3, 3), (6, 1), (7, 1)]
EXPECTED_FLAG1_K2 = [(2, 1), (2, 4), (2, 5), (2, 6), (3, 2), (3, 5), (4, 1), (4, 5), (4, 6), (5, 1)]


def gate_bytes(exe):
    # File offset of a VA in .text: the same mapping as selector_index_range.read_va.
    return S.read_va(exe, GATE_VA, GATE_LEN)


def check_gate(exe):
    g = gate_bytes(exe)
    # cmp al,0x1 ; jl rel8 ; cmp al,0x5 ; jg rel8 ; movsx ecx,[n] ; movsx eax,al ; mov dl,[ecx+eax*8+0x5364b7]
    assert g[0:2] == b'\xa0\x75' or g[0:1] == b'\xa0', 'mov al, chapter not at 0x40db2a'
    assert b'\x3c\x01' in g and b'\x3c\x05' in g, 'chapter range 1..5 not found'
    assert b'\x8a\x94\xc1\xb7\x64\x53\x00' in g, 'flag read mov dl,[ecx+eax*8+0x5364b7] not found'
    return True


def report(root, exe_path):
    with open(exe_path, 'rb') as fh:
        exe = fh.read()
    check_gate(exe)
    flags = S.read_va(exe, S.FLAG_VA, 64)
    parsed = K.load(root)
    k2 = sorted({(p['c'], p['n']) for p in parsed if p['k'] == 2 and not p['raw']})
    short = {k: sorted((p['c'], p['n']) for p in parsed if p['k'] == k and len(p['payload']) != S.REC) for k in (1, 2)}
    reasons = collections.Counter()
    flag0 = []
    for c, n in k2:
        if not (1 <= c <= 5):
            reasons['chapter outside 1..5'] += 1
            flag0.append((c, n))
        elif flags[c * 8 + n] == 0:
            reasons['flag 0 in chapter 1..5'] += 1
            flag0.append((c, n))
        else:
            reasons['requested (flag 1)'] += 1
    return {
        'k2_records': len(k2),
        'k2_reason_counts': dict(sorted(reasons.items())),
        'k2_never_requested': sorted(flag0),
        'k1_short_levels': short[1],
        'k2_short_levels': short[2],
    }


def selfcheck(root, exe_path):
    rep = report(root, exe_path)
    for key in sorted(rep):
        print('%s: %s' % (key, rep[key]))
    assert rep['k2_records'] == 16, rep['k2_records']
    assert rep['k2_never_requested'] == EXPECTED_FLAG0_K2, rep['k2_never_requested']
    assert rep['k2_reason_counts'] == {'chapter outside 1..5': 2, 'flag 0 in chapter 1..5': 4, 'requested (flag 1)': 10}, rep['k2_reason_counts']
    assert rep['k1_short_levels'] == [], rep['k1_short_levels']
    assert rep['k2_short_levels'] == [(1, 4), (2, 3), (2, 8)], rep['k2_short_levels']
    print('selfcheck ok')
    return 0


def main(argv):
    root = os.path.normpath(os.path.join(HERE, '..'))
    if '--root' in argv:
        root = argv[argv.index('--root') + 1]
    exe_path = S.find_exe(root)
    if '--selfcheck' in argv:
        return selfcheck(root, exe_path)
    for key, val in sorted(report(root, exe_path).items()):
        print('%s: %s' % (key, val))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
