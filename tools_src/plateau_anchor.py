# P4.1l: locate the castle anchor (x, y) on each plateau from the op-0x1d word of Data\Plateaus\plateau.N.
# Decoder: FUN_00480e50 (Ballerburg.exe) pre-pass at 0x480e50 lines 74-82: for each word with op 0x1d it sets
# local_8 = (w >> 10) & 0x1f (x) and local_20 = (w >> 4) & 0x1f (y); ops 0x0c and 0x2e test their cells against it.
# Counts and coordinates only; no game bytes are embedded.
#
# Usage (run with -I; input is game-derived output, never committed):
#   python3 -I tools_src/plateau_anchor.py extracted_out/cpr/Main [--selfcheck]
import collections
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plateau_words as pw  # noqa: E402

DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')
OP_ANCHOR = 0x1D


def scan(out_dir):
    rows = []
    for name, _, data in pw.lists(out_dir):
        words, term = pw.decode_words(data)
        anchors = [pw.fields(w) for w in words if pw.fields(w)['op'] == OP_ANCHOR]
        rows.append({'name': name, 'terminated': term, 'words': len(words),
                     'anchors': [(a['x'], a['y']) for a in anchors]})
    return rows


def selfcheck(out_dir):
    rows = scan(out_dir)
    assert len(rows) == 145 and all(r['terminated'] for r in rows), len(rows)
    # Every list has exactly one anchor word, plateau.99 included.
    counts = collections.Counter(len(r['anchors']) for r in rows)
    assert counts == {1: 145}, counts
    xs = [r['anchors'][0][0] for r in rows]
    ys = [r['anchors'][0][1] for r in rows]
    assert min(xs) >= 1 and max(xs) <= 27, (min(xs), max(xs))   # inside the 32-cell grid, margin 4 on the right
    assert min(ys) >= 4 and max(ys) <= 19, (min(ys), max(ys))
    assert len(set(zip(xs, ys))) == 92, len(set(zip(xs, ys)))
    print('selfcheck ok: lists 145, anchors 145 (one each),'
          ' x %d..%d, y %d..%d, distinct cells %d' % (min(xs), max(xs), min(ys), max(ys), len(set(zip(xs, ys)))))


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    out_dir = args[0] if args else DEFAULT_OUT
    if '--selfcheck' in argv:
        selfcheck(out_dir)
    else:
        rows = scan(out_dir)
        for r in rows[:10]:
            print(r['name'], r['anchors'])
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
