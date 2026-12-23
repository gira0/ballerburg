#!/usr/bin/env python3
# Castle cell layout per plateau list (P8.5ec): each Data\Plateaus\plateau.N is one player's placement list
# on that player's 32 x 24 cell grid. Word = type (op, bits 16..21) at cell (x = bits 10..14, y = bits 4..8),
# ended by 0xffffffff. The palace is op 0x1d (type 29, P4.5h). This tool decodes every list and writes, per
# plateau, the palace cell, the cell count per type and every cell offset from the palace. No game bytes are
# embedded in the tool; its output is game-derived and goes to extracted_out/ (never committed).
#
# Usage (run with -I; Main.cpr extracted first with tools_src/cpr_extract.py):
#   python3 -I tools_src/castle_layout.py extracted_out/cpr/Main [--out extracted_out/port/castle_layout.json] [--selfcheck]
import collections
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plateau_words as pw  # noqa: E402

OP_PALACE = 0x1D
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
    for e in man['entries']:
        for n in e.get('names', []):
            if not n.startswith(pw.PLATEAU_PREFIX):
                continue
            with open(os.path.join(out_dir, e['file']), 'rb') as f:
                data = f.read()
            words, term = pw.decode_words(data)
            rows.append({'name': n, 'terminated': term, 'words': words})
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


def selfcheck(rows):
    assert len(rows) == 128, len(rows)
    assert all(r['terminated'] for r in rows), 'unterminated list'
    for r in rows:
        assert len(r['words']) > 0
        s = summarise(r)
        assert 0 <= s['palace'][0] < GRID_W and 0 <= s['palace'][1] < GRID_H, s['palace']
        for x, y, _ in ((x + s['palace'][0], y + s['palace'][1], op) for x, y, op in s['offsets']):
            assert 0 <= x < GRID_W and 0 <= y < GRID_H, (r['name'], x, y)
    print('selfcheck ok: %d plateau lists, each terminated, one palace (op 0x1d), all cells on the 32x24 grid'
          % len(rows))


DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')


def main(argv):
    skip = {argv.index('--out') + 1} if '--out' in argv and argv.index('--out') + 1 < len(argv) else set()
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
