#!/usr/bin/env python3
# Which campaign records are short (292 bytes) and does the game request them (P8.3ch). Stdlib only, no REA.
#
# Compares two name orders for the 74 Data\Kampagne\Lv<c>_<n>_<k>.odn payloads:
#   game  the record order of Archiver.dll (cpr_header_names.walk)
#   old   the order used before P8.3ch (cpr_dir_map.walk_shifted: each payload under the previous name)
# and checks in both EXEs that the name format string has only the three known references, so that
# no other code builds a campaign record name. Prints level ids and counts, never payload bytes.
#
# Usage:
#   python3 -I tools_src/campaign_short_records.py [--selfcheck]
import os
import re
import struct
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
sys.path.insert(0, HERE)
import cpr_dir_map as M  # noqa: E402
import cpr_header_names as H  # noqa: E402
import cpr_lz_decode as L  # noqa: E402
import k2_flag_gate as G  # noqa: E402
import selector_index_range as S  # noqa: E402

REC, SHORT = 0x144, 0x124
FORMAT_VA = 0x518FA4                 # "Data/Kampagne/Lv%d_%d_%d.odn"
FORMAT_REFS = {'Ballerburg.exe': [0x40DAAA, 0x40DAD5, 0x40DB5C], 'Spawn.exe': [0x40DA9B, 0x40DAC6, 0x40DB4D]}
TEXT_VA, TEXT_LEN = 0x401000, 0xEB000
OFF_HUMAN, OFF_PLATEAU = 0x01, 0xAC  # castle of the human player; four castle layout ids
EXPECT_PAIRS = (8, 1)                 # (game order, old order), of 10 flagged pairs
EXPECT_RISING = ((29, 31), (19, 31))  # steps where all castle ids are above the previous level's
NAME = re.compile(r'Lv(\d+)_(\d+)_(\d+)\.odn$')


def levels(d, recs):
    out = {}
    for r in recs:
        m = NAME.search(r['name'])
        if m and d[r['off']:r['off'] + 4] != b'\xff' * 4:
            out[tuple(map(int, m.groups()))] = L.decode_entry(d, r['off'])[0]
    return out


def ids(p):
    return [b for b in p[OFF_PLATEAU:OFF_PLATEAU + 4] if b != 0xFF]


def measure(lv, flags):
    """Name checks that do not use the record size: k=1/k=2 agreement and the castle id sequence."""
    pairs = [(c, n) for (c, n, k) in sorted(lv) if k == 2 and c <= 5 and flags[c * 8 + n]]
    same = [(c, n) for c, n in pairs
            if lv[c, n, 1][OFF_HUMAN] == lv[c, n, 2][OFF_HUMAN] and lv[c, n, 1][0] == lv[c, n, 2][0]]
    order = [ids(lv[c, n, 1]) for c in (1, 2, 3, 4) for n in range(1, 9) if (c, n, 1) in lv]
    rising = sum(1 for a, b in zip(order, order[1:]) if len(a) and len(b) and max(a) < min(b))
    return {'short': sorted(k for k in lv if len(lv[k]) == SHORT), 'flagged_pairs': len(pairs),
            'pairs_same_map_and_player': len(same), 'castle_ids_rising': (rising, len(order) - 1)}


def format_refs(exe):
    text = S.read_va(exe, TEXT_VA, TEXT_LEN)
    return [TEXT_VA + m.start() - 1 for m in re.finditer(re.escape(struct.pack('<I', FORMAT_VA)), text)]


def report():
    d = open(H.DEFAULT, 'rb').read()
    exes = {n: open(os.path.join(ROOT, 'extracted', 'exe', n), 'rb').read() for n in ('Ballerburg.exe', 'Spawn.exe')}
    flags = S.read_va(exes['Ballerburg.exe'], S.FLAG_VA, 256)
    return {'game': measure(levels(d, H.walk(d)[0]), flags), 'old': measure(levels(d, M.walk_shifted(d)[0]), flags),
            'refs': {n: format_refs(e) for n, e in exes.items()},
            'exe_has_odn_once': {n: e.count(b'.odn') for n, e in exes.items()}}


def main(argv):
    r = report()
    for order in ('game', 'old'):
        for key, val in r[order].items():
            print('%-4s %s: %s' % (order, key, val))
    for n, refs in r['refs'].items():
        print('%s: format references %s, ".odn" strings %d' % (n, [hex(x) for x in refs], r['exe_has_odn_once'][n]))
    if '--selfcheck' in argv:
        g, o = r['game'], r['old']
        assert g['short'] == [(1, 4, 2), (2, 3, 2), (2, 8, 2)], g['short']
        assert o['short'] == [(1, 4, 1), (2, 3, 1), (2, 8, 1)], o['short']
        # no short record is ever requested: each one is in the closed-gate list of k2_flag_gate
        assert {(c, n) for c, n, _ in g['short']} <= set(G.EXPECTED_FLAG0_K2)
        assert g['flagged_pairs'] == 10, g
        assert (g['pairs_same_map_and_player'], o['pairs_same_map_and_player']) == EXPECT_PAIRS
        assert (g['castle_ids_rising'], o['castle_ids_rising']) == EXPECT_RISING
        assert r['refs'] == FORMAT_REFS, r['refs']
        assert set(r['exe_has_odn_once'].values()) == {1}
        print('selfcheck ok')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
