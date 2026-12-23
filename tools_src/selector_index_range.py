# Campaign sub-level index range (P8.3cf). Stdlib only, no REA.
#
# FUN_004174b0 (0x4174b0) advances DAT_02378c77 (the sub-level index) only while
#   DAT_02378c77 < DAT_005364c0[idx],  idx = c*8 + n - 9,
# and only when the chapter c (DAT_02378c75) is in 1..4 (else branch sets DAT_00534e84 only).
# So index 2 is reached only if some level with c in 1..4 has a count >= 3, because the loop
# needs DAT_02378c77 == 2 < count. This tool reads the count table from the EXE and checks
# the largest count over every campaign level that has a k=1 record. It prints counts only.
#
# Usage:
#   python3 -I tools_src/selector_index_range.py [--root <repo root>] [--exe <Ballerburg.exe>]
#   python3 -I tools_src/selector_index_range.py --selfcheck
import collections
import os
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import kampagne_records as K  # noqa: E402

COUNT_VA = 0x5364C0   # DAT_005364c0, one byte per idx
FLAG_VA = 0x5364B7    # DAT_005364b7, one byte per c*8+n (k=2 flag)
REC = 0x144
CHAPTERS = range(1, 5)  # c in 1..4 take the advancing branch
TABLE_LEN = 64         # idx 0..63 covers c 1..8 for n 1..8


def read_va(exe_bytes, va, n):
    pe = struct.unpack_from('<I', exe_bytes, 0x3C)[0]
    nsec = struct.unpack_from('<H', exe_bytes, pe + 6)[0]
    opt = struct.unpack_from('<H', exe_bytes, pe + 20)[0]
    base = struct.unpack_from('<I', exe_bytes, pe + 24 + 28)[0]
    sec = pe + 24 + opt
    for i in range(nsec):
        _name, vsz, vaddr, rsz, raw = struct.unpack_from('<8sIIII', exe_bytes, sec + 40 * i)
        rva = va - base
        if vaddr <= rva < vaddr + max(vsz, rsz):
            off = raw + (rva - vaddr)
            return exe_bytes[off:off + n]
    raise ValueError('VA not in any section: %#x' % va)


def find_exe(root):
    return os.path.join(root, 'extracted', 'exe', 'Ballerburg.exe')


def report(root, exe):
    with open(exe, 'rb') as fh:
        data = fh.read()
    counts = read_va(data, COUNT_VA, TABLE_LEN)
    flags = read_va(data, FLAG_VA, 256)
    parsed = K.load(root)
    recs = [p for p in parsed if not p['raw'] and len(p['payload']) == REC]
    keys = {(p['c'], p['n'], p['k']) for p in recs}
    levels = sorted({(c, n) for (c, n, k) in keys if k == 1})
    k2_levels = sorted({(c, n) for (c, n, k) in keys if k == 2})
    per_chapter = collections.Counter()
    max_count = 0
    reached = []
    for c, n in levels:
        idx = c * 8 + n - 9
        if not (0 <= idx < TABLE_LEN):
            continue
        cnt = counts[idx]
        if c in CHAPTERS:
            max_count = max(max_count, cnt)
            per_chapter[cnt] += 1
            if cnt >= 3:
                reached.append((c, n))
    k2_flag_levels = sum(1 for (c, n) in levels if flags[c * 8 + n] == 1)
    k2_partner_flag = sum(1 for (c, n) in k2_levels if flags[c * 8 + n] == 1)
    return {
        'levels_with_k1': len(levels),
        'advancing_levels_count_histogram': dict(sorted(per_chapter.items())),
        'max_count_advancing_levels': max_count,
        'levels_reaching_index_2': reached,
        'levels_with_k2_flag': k2_flag_levels,
        'k2_records': len(k2_levels),
        'k2_records_with_flag': k2_partner_flag,
    }


def selfcheck(root, exe):
    rep = report(root, exe)
    for key in sorted(rep):
        print('%s: %s' % (key, rep[key]))
    assert rep['levels_with_k1'] == 58, rep['levels_with_k1']
    assert rep['k2_records'] == 13, rep['k2_records']
    assert rep['max_count_advancing_levels'] <= 1, rep['max_count_advancing_levels']
    assert rep['levels_reaching_index_2'] == [], rep['levels_reaching_index_2']
    # observed: 10 of the 13 full-size k=2 records sit on a level whose DAT_005364b7 flag is set
    assert rep['k2_records_with_flag'] == 10, rep['k2_records_with_flag']
    assert rep['advancing_levels_count_histogram'] == {0: 23, 1: 10}, rep['advancing_levels_count_histogram']
    print('selfcheck ok')
    return 0


def main(argv):
    root = os.path.normpath(os.path.join(HERE, '..'))
    if '--root' in argv:
        root = argv[argv.index('--root') + 1]
    exe = find_exe(root)
    if '--exe' in argv:
        exe = argv[argv.index('--exe') + 1]
    if '--selfcheck' in argv:
        return selfcheck(root, exe)
    for key, val in sorted(report(root, exe).items()):
        print('%s: %s' % (key, val))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
