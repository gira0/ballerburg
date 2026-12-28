#!/usr/bin/env python3
# Castle cell layout per plateau list (P8.5ec): each Data\Plateaus\plateau.N is one player's placement list
# on that player's 32 x 24 cell grid. Word = type (op, bits 16..21) at cell (x = bits 10..14, y = bits 4..8),
# ended by 0xffffffff. The palace is op 0x1d (type 29, P4.5h). This tool decodes every list and writes, per
# plateau, the palace cell, the cell count per type and every cell offset from the palace. No game bytes are
# embedded in the tool; its output is game-derived and goes to extracted_out/ (never committed).
#
# --match writes what the browser match needs (P8.5ef, port/src/castleLayout.ts): the lists the levels use, the
# footprint sizes, and per level one campaign record with its castles and the human's slot.
#
# Usage (run with -I; Main.cpr extracted first with tools_src/cpr_extract.py):
#   python3 -I tools_src/castle_layout.py extracted_out/cpr/Main [--out extracted_out/port/castle_layout.json]
#   python3 -I tools_src/castle_layout.py extracted_out/cpr/Main --match extracted_out/port/cpr/castle_layouts.json
#   python3 -I tools_src/castle_layout.py extracted_out/cpr/Main --selfcheck
import collections
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import castle_grid_frame as frame  # noqa: E402
import plateau_words as pw  # noqa: E402

OP_PALACE = 0x1D
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
DEFAULT_PLATEAU = 0  # the list the game's own records use for all four castles (Lv0_0_1, chapters 7 and 8)
GRID_W, GRID_H = 32, 24  # per-player cell grid (notes/P4.1d-closure.md)


def layout_of(words):
    """Decode one list: return (palace (x, y), cells [(x, y, op)]) or raise if the palace is missing or repeated."""
    cells = [(f['x'], f['y'], f['op']) for f in (pw.fields(w) for w in words)]
    palaces = [c for c in cells if c[2] == OP_PALACE]
    if len(palaces) != 1:
        raise ValueError('palace count %d' % len(palaces))
    px, py, _ = palaces[0]
    return (px, py), cells


def scan(out_dir):
    with open(os.path.join(out_dir, 'manifest.json'), encoding='utf-8') as f:
        man = json.load(f)
    rows = []
    for r in man['records']:
        # A list is packed ('entry') or stored as it is ('raw-table', notes/P2.2k-cpr-header-order.md).
        if not r['name'].startswith(pw.PLATEAU_PREFIX) or r['status'] not in ('entry', 'raw-table'):
            continue
        with open(os.path.join(out_dir, r['file']), 'rb') as f:
            words, term = pw.decode_words(f.read())
        rows.append({'name': r['name'], 'terminated': term, 'words': words})
    return rows


def summarise(row):
    (px, py), cells = layout_of(row['words'])
    types = collections.Counter(op for _, _, op in cells if op != OP_PALACE)
    offsets = sorted((x - px, y - py, op) for x, y, op in cells if op != OP_PALACE)
    return {
        'plateau': int(row['name'].rsplit('.', 1)[1]),
        'palace': [px, py],
        'cells': len(cells),
        'types': {str(k): v for k, v in sorted(types.items())},
        'offsets': offsets,
    }


def human_slot(record):
    """The human's castle: byte 1 of the record. Its level byte (2 + slot) is 0; every computer castle has 1..10."""
    slot = record[1]
    ids, cpu = record[frame.ID_OFF:frame.ID_OFF + 4], record[2:6]
    fits = slot < 4 and ids[slot] != frame.NO_PLATEAU and all(
        (cpu[p] > 0) == (ids[p] != frame.NO_PLATEAU and p != slot) for p in range(4))
    return slot if fits else None


def match_doc(rows):
    """Per level the first requested record of chapters 1..4, or DEFAULT_PLATEAU for all four castles without one."""
    exe, sizes, flags = frame.load_exe(os.path.join(ROOT, frame.start.DEFAULT_EXE))
    _, records = frame.load_archive(os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr'))
    # The low two bits of a word are the quarter turns of its piece (0x480a40, notes/P8.3x-level-start.md).
    lists = {int(r['name'].rsplit('.', 1)[1]): [(f['x'], f['y'], f['op'], f['lo'] & 3) for f in map(pw.fields, r['words'])]
             for r in rows}
    levels = []
    for level in range(frame.anchors.LEVELS):
        key = next((k for k, r in sorted(records.items()) if 1 <= k[0] <= 4 and r[0] == level
                    and frame.requested(k, flags) and human_slot(r) is not None), None)
        ids = records[key][frame.ID_OFF:frame.ID_OFF + 4] if key else [DEFAULT_PLATEAU] * 4
        castles = [{'player': p, 'col': col, 'row': row, 'type': typ, 'plateau': ids[p]}
                   for p, (col, row, typ) in enumerate(frame.start.castle_triples(exe, level))
                   if ids[p] != frame.NO_PLATEAU]
        levels.append({'level': level, 'record': 'Lv%d_%d_%d' % key if key else None,
                       'human': human_slot(records[key]) if key else 0, 'castles': castles})
    used = sorted({c['plateau'] for lv in levels for c in lv['castles']})
    return {'sizes': sizes, 'levels': levels,
            'plateaus': {str(i): [[op, x, y, turn] for x, y, op, turn in lists[i]] for i in used}}


def selfcheck(rows):
    assert len(rows) == 145, len(rows)
    assert all(r['terminated'] for r in rows), 'unterminated list'
    for r in rows:
        assert len(r['words']) > 0
        s = summarise(r)
        assert 0 <= s['palace'][0] < GRID_W and 0 <= s['palace'][1] < GRID_H, s['palace']
        for x, y, _ in ((x + s['palace'][0], y + s['palace'][1], op) for x, y, op in s['offsets']):
            assert 0 <= x < GRID_W and 0 <= y < GRID_H, (r['name'], x, y)
    # The archive read directly, in the game's own order, gives the same lists.
    _, _, flags = frame.load_exe(os.path.join(ROOT, frame.start.DEFAULT_EXE))
    plateaus, records = frame.load_archive(os.path.join(ROOT, 'extracted', 'Data', 'Main.cpr'))
    direct = {i: [(f['x'], f['y'], f['op']) for f in w] for i, w in plateaus.items() if w}
    assert direct == {int(r['name'].rsplit('.', 1)[1]): layout_of(r['words'])[1] for r in rows}
    asked = {k: r for k, r in records.items() if 1 <= k[0] <= 4 and frame.requested(k, flags)}
    odd = [k for k, r in asked.items() if human_slot(r) is None]
    assert (len(asked), odd) == (42, [(4, 1, 2)]), (len(asked), odd)
    doc = match_doc(rows)
    assert [lv['level'] for lv in doc['levels'] if lv['record'] is None] == [6, 7, 11, 13, 20, 27]
    turned = sum(p[3] != 0 for pieces in doc['plateaus'].values() for p in pieces)
    assert turned > 0, 'no turned piece'
    assert all(len(lv['castles']) >= 2 and lv['human'] in [c['player'] for c in lv['castles']] for lv in doc['levels'])
    print('selfcheck ok: %d plateau lists, each terminated, one palace (op 0x1d), all cells on the 32x24 grid; '
          'human slot in %d of %d campaign records; match layouts for %d levels, %d from a record, %d lists, %d pieces turned'
          % (len(rows), len(asked) - len(odd), len(asked), len(doc['levels']),
             sum(lv['record'] is not None for lv in doc['levels']), len(doc['plateaus']), turned))


DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')


def main(argv):
    skip = {argv.index(o) + 1 for o in ('--out', '--match') if o in argv}
    args = [a for i, a in enumerate(argv) if i > 0 and not a.startswith('--') and i not in skip]
    out_dir = args[0] if args else DEFAULT_OUT
    if not os.path.isfile(os.path.join(out_dir, 'manifest.json')):
        if '--selfcheck' in argv:
            print('castle_layout: no extracted_out/cpr/Main here; selfcheck skipped (needs local media)')
            return 0
        print(__doc__)
        return 2
    rows = scan(out_dir)
    if '--selfcheck' in argv:
        selfcheck(rows)
        return 0
    if '--match' in argv:
        path, doc = argv[argv.index('--match') + 1], match_doc(rows)
        with open(path, 'w', encoding='utf-8') as f:
            json.dump(doc, f, separators=(',', ':'))
        print('%s: castles of %d levels, %d layouts' % (path, len(doc['levels']), len(doc['plateaus'])))
        return 0
    out = None
    if '--out' in argv:
        out = argv[argv.index('--out') + 1]
    doc = [summarise(r) for r in rows]
    doc.sort(key=lambda d: d['plateau'])
    text = json.dumps({'grid': [GRID_W, GRID_H], 'plateaus': doc}, indent=1)
    if out:
        os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
        with open(out, 'w', encoding='utf-8') as f:
            f.write(text)
        print('wrote %d plateau layouts to %s' % (len(doc), out))
    else:
        print('%d plateau layouts (use --out to write them)' % len(doc))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
