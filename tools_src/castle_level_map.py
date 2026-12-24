#!/usr/bin/env python3
# Start-table level to Lv record test (P8.5ed). Stdlib plus the existing decoders; no game bytes are embedded.
# For every k=1 Kampagne record (Data\Kampagne\Lv<c>_<n>_<k>.odn) it reads byte 0 (the level candidate) and the four
# plateau ids at bytes 0xAC..0xAF (255 = none). For every start-table level it then tests two things:
#   1. H1: record byte 0 equals the start-table level (0..27). Counts how many levels have any such record.
#   2. Offset fit: under identity, centre_cell(player p) - palace(plateau id of slot p) should be one constant per
#      player. The per-player mode is printed, and each level is scored against it (tolerance 1 cell).
# Output is game-derived counts only; it goes to stdout (no files are written).
#
# Without --castles the castle cells are computed from extracted/exe/Ballerburg.exe (tools_src/castle_anchors.py).
#
# Usage (after tools_src/cpr_extract.py extracted/Data/Main.cpr --out extracted_out/cpr/Main):
#   python3 -I tools_src/castle_level_map.py [--root <repo>] [--castles <castles.json>] [--selfcheck]
import collections
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import castle_anchors  # noqa: E402
import castle_layout as CL  # noqa: E402
import kampagne_records as K  # noqa: E402

PLATEAU_NONE = 255
ID_OFF = 0xAC


def plateau_palaces(cpr_dir):
    """Map plateau id -> palace grid cell, from the decoded Data\\Plateaus lists."""
    out = {}
    for row in CL.scan(cpr_dir):
        (px, py), _ = CL.layout_of(row['words'])
        out[int(row['name'].rsplit('.', 1)[1])] = (px, py)
    return out


def castle_cells(root, castles_json=None):
    """Level -> {player: centre cell} from tools_src/castle_anchors.py (world units, 0x400 per cell)."""
    if castles_json:
        with open(castles_json, encoding='utf-8') as f:
            levels = json.load(f)['levels']
    else:
        with open(os.path.join(root, 'extracted', 'exe', 'Ballerburg.exe'), 'rb') as f:
            levels = castle_anchors.levels_json(f.read())
    return {L['level']: {c['player']: (c['centre'][0] // 1024, c['centre'][1] // 1024) for c in L['castles']}
            for L in levels}


def k1_records(recs):
    return [r for r in recs if not r['raw'] and r['k'] == 1]


def analyse(recs, pal, cells):
    k1 = k1_records(recs)
    byte0_levels = {r['payload'][0] for r in k1}
    h1_levels = sorted(L for L in cells if any(r['payload'][0] == L for r in k1))
    # per-player identity offsets over H1 pairs
    offs = {p: collections.Counter() for p in range(4)}
    for L in cells:
        for r in k1:
            if r['payload'][0] != L:
                continue
            for p in range(4):
                pid = r['payload'][ID_OFF + p]
                if pid == PLATEAU_NONE or pid not in pal or p not in cells[L]:
                    continue
                px, py = pal[pid]
                offs[p][(cells[L][p][0] - px, cells[L][p][1] - py)] += 1
    modes = {p: offs[p].most_common(1)[0][0] for p in range(4) if offs[p]}
    fit = {}
    for L in cells:
        best = 0
        for r in k1:
            if r['payload'][0] != L:
                continue
            ok = 0
            for p in range(4):
                pid = r['payload'][ID_OFF + p]
                if pid == PLATEAU_NONE or pid not in pal or p not in cells[L] or p not in modes:
                    continue
                px, py = pal[pid]
                d = (cells[L][p][0] - px, cells[L][p][1] - py)
                if abs(d[0] - modes[p][0]) <= 1 and abs(d[1] - modes[p][1]) <= 1:
                    ok += 1
            best = max(best, ok)
        fit[L] = best
    return {'k1': len(k1), 'byte0_values': len(byte0_levels), 'h1_levels': h1_levels,
            'modes': modes, 'fit': fit}


def main(argv):
    root = os.path.join(HERE, '..')
    castles_json = None
    if '--root' in argv:
        root = argv[argv.index('--root') + 1]
    if '--castles' in argv:
        castles_json = argv[argv.index('--castles') + 1]
    recs = K.load(root)
    pal = plateau_palaces(os.path.join(root, 'extracted_out', 'cpr', 'Main'))
    cells = castle_cells(root, castles_json)
    res = analyse(recs, pal, cells)
    if '--selfcheck' in argv:
        assert res['k1'] == 58, res['k1']
        assert len(pal) == 145, len(pal)
        assert len(cells) == 28, len(cells)
        assert len(res['h1_levels']) == 23, res['h1_levels']
        assert all(res['fit'][L] >= 0 for L in cells)
        print('castle_level_map selfcheck ok: 58 k=1 records, 145 palaces, 28 levels, 23 levels with a byte-0 record')
        return 0
    print('k=1 records', res['k1'], 'distinct byte-0 values', res['byte0_values'])
    print('levels with a byte-0 record (H1):', len(res['h1_levels']), 'of', len(cells))
    print('per-player identity modes:', res['modes'])
    print('per-level best fit (players matching their mode):', res['fit'])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
