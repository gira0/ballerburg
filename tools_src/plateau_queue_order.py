# P4.5j: replay the queue order of FUN_00480a40 (Ballerburg.exe) on each Data\Plateaus\plateau.N list.
# Pass 1 (0x480a40..0x480d00 in the Ghidra pseudocode): count entries with 0x21 < op < 0x36 (skip 0xfffffffe),
#   then swap each such entry with the last entry before the 0xffffffff terminator, scanning forward.
# Pass 2: walk the list from the front until the terminator and call FUN_00406730 for every non-skip entry.
# The palace is op 0x1d (type 29). Output is counts and positions only; no game bytes are embedded.
#
# Usage (run with -I; input is game-derived output, never committed):
#   python3 -I tools_src/plateau_queue_order.py extracted_out/cpr/Main [--selfcheck]
import collections
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plateau_words as pw  # noqa: E402

DEFAULT_OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'extracted_out', 'cpr', 'Main')
SKIP = 0xFFFFFFFE
END = 0xFFFFFFFF
OP_PALACE = 0x1D


def op_of(w):
    return (w >> 16) & 0x3F


def is_building(w):
    return w != SKIP and 0x21 < op_of(w) < 0x36


def read_list(data):
    """Return the raw words of one plateau slot up to (not incl.) the terminator, plus the terminator index."""
    data = data[:pw.SLOT]
    n = len(data) // 4
    import struct
    words = list(struct.unpack_from('<%dI' % n, data, 0))
    k = words.index(END) if END in words else None
    return words, k


def partition(words, k):
    """Replay the swap loop of FUN_00480a40 on words[:k] (k = terminator index). Returns a new list."""
    w = list(words)
    count = sum(1 for x in w[:k] if is_building(x))
    if count == 0:
        return w
    back = k                 # puVar16: points at the terminator after the counting pass
    j = 0
    while j < k:
        x = w[j]
        if is_building(x):
            back -= 1
            w[j] = w[back]
            w[back] = x
            count -= 1
            if count == 0:
                break
        j += 1
    return w


def queue(words, k):
    """Entries in the order FUN_00406730 is called (skip markers dropped)."""
    return [x for x in words[:k] if x != SKIP]


def replay(data):
    words, k = read_list(data)
    if k is None:
        return None
    after = partition(words, k)
    return {'k': k, 'before': [op_of(x) for x in words[:k] if x != SKIP],
            'queue': [op_of(x) for x in queue(after, k)], 'raw_after': after, 'term': k}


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
            r = replay(data)
            if r is None:
                rows.append({'name': n, 'terminated': False})
                continue
            q = r['queue']
            rows.append({'name': n, 'terminated': True, 'k': r['k'],
                         'palace_queue_pos': q.index(OP_PALACE) if OP_PALACE in q else None,
                         'queue_len': len(q),
                         'before_palace_buildings': sum(1 for o in q[:q.index(OP_PALACE)]
                                                        if 0x21 < o < 0x36) if OP_PALACE in q else None,
                         'palace_is_first': bool(q) and q[0] == OP_PALACE,
                         'first_building_pos': next((i for i, o in enumerate(q) if 0x21 < o < 0x36), None),
                         'palace_before_all_buildings': (OP_PALACE in q) and all(
                             q.index(OP_PALACE) < i for i, o in enumerate(q) if 0x21 < o < 0x36),
                         'multiset_ok': sorted(r['before']) == sorted(q)})
    return rows


def selfcheck(out_dir):
    rows = scan(out_dir)
    done = [r for r in rows if r['terminated']]
    assert len(rows) == 126 and len(done) == 125, (len(rows), len(done))
    assert all(r['multiset_ok'] for r in done)                     # partition is a permutation
    with_palace = [r for r in done if r['palace_queue_pos'] is not None]
    assert len(with_palace) == 125, len(with_palace)
    buildings_after = [r for r in with_palace if r['palace_before_all_buildings']]
    print('selfcheck ok: lists %d, palace queued in %d, palace before every building op 0x22..0x35 in %d,'
          ' palace is queue entry 0 in %d, median queue position %s'
          % (len(done), len(with_palace), len(buildings_after),
             sum(1 for r in with_palace if r['palace_is_first']),
             sorted(r['palace_queue_pos'] for r in with_palace)[len(with_palace) // 2]))


def main(argv):
    args = [a for a in argv[1:] if not a.startswith('--')]
    out_dir = args[0] if args else DEFAULT_OUT
    if '--selfcheck' in argv:
        selfcheck(out_dir)
    else:
        rows = scan(out_dir)
        print(collections.Counter((r.get('palace_is_first'), r.get('palace_before_all_buildings')) for r in rows))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
