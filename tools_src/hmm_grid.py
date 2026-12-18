# P2.4c decoder for the Level<nn>.hmm grid entries of Main.cpr (layout only; no game bytes are embedded).
# Input: the directory written by tools_src/cpr_extract.py (extracted_out/cpr/Main/entries/*Level*.hmm.bin).
# Layout (verified on the local media, see notes/P2.4c-hmm-grid.md):
#   bytes 0..3   u32 cell count = 16384 (128 x 128)
#   bytes 4..    16384 cells of 4 bytes, each cell = two little-endian u16 planes: lo (bytes 0-1), hi (bytes 2-3)
# Usage (run with -I):
#   python3 -I tools_src/hmm_grid.py <entries dir> [--plane lo|hi] [--level N] [--pgm out.pgm]
#   python3 -I tools_src/hmm_grid.py --selfcheck <entries dir>
# --selfcheck asserts the counts and layout facts used in the notes (needs the local media, prints nothing else
# on success). It does not check the lo plane against the loader (P4.2b): no 2d.pln on disk has been found yet.
import glob
import os
import re
import struct
import sys

CELLS = 16384
SIDE = 128
HDR = 4
GOOD_LEN = HDR + 4 * CELLS  # 65540


def load_level(entries_dir, n):
    pat = os.path.join(entries_dir, '*_Level%02d.hmm.bin' % n)
    found = glob.glob(pat)
    if len(found) != 1:
        raise ValueError('expected one .hmm entry for level %d, found %d' % (n, len(found)))
    with open(found[0], 'rb') as fh:
        return fh.read()


def decode(data):
    """Return (count, lo, hi) for a 65540-byte payload; lo and hi are lists of 16384 u16 in row-major order."""
    if len(data) != GOOD_LEN:
        raise ValueError('payload is %d bytes, expected %d' % (len(data), GOOD_LEN))
    count = struct.unpack_from('<I', data, 0)[0]
    words = struct.unpack_from('<%dI' % CELLS, data, HDR)
    lo = [w & 0xFFFF for w in words]
    hi = [w >> 16 for w in words]
    return count, lo, hi


def write_pgm(path, plane):
    lo_v, hi_v = min(plane), max(plane)
    span = max(1, hi_v - lo_v)
    rows = []
    for r in range(SIDE):
        rows.append(bytes(((plane[r * SIDE + c] - lo_v) * 255 // span) for c in range(SIDE)))
    with open(path, 'wb') as fh:
        fh.write(b'P5\n%d %d\n255\n' % (SIDE, SIDE))
        for row in rows:
            fh.write(row)


def selfcheck(entries_dir):
    lengths = {}
    bad = []
    for n in range(28):
        data = load_level(entries_dir, n)
        lengths[n] = len(data)
        if len(data) == GOOD_LEN:
            count, lo, hi = decode(data)
            assert count == CELLS, 'level %d count %d' % (n, count)
            assert len(lo) == CELLS and len(hi) == CELLS
        else:
            bad.append(n)
    assert len(lengths) == 28, 'expected 28 .hmm entries'
    assert bad == [7], 'anomalous levels %r, expected [7] (Level07.hmm, 12288 bytes, count word 0)' % (bad,)
    assert sum(1 for n in lengths if lengths[n] == GOOD_LEN) == 27
    # The lo/hi planes are not identical in general; Level00 has 9267 equal cells and 7117 differing ones.
    count, lo, hi = decode(load_level(entries_dir, 0))
    equal = sum(1 for a, b in zip(lo, hi) if a == b)
    assert equal == 9267, 'Level00 lo==hi cells %d' % equal
    assert sum(1 for a, b in zip(lo, hi) if a != b) == 7117
    # The flat floor value 0x0700 (1792) fills rows 64..127 of Level00 lo in the first column block.
    assert all(lo[r * SIDE] == 1792 for r in range(64, 128)), 'Level00 lo floor not at rows 64..127'
    print('hmm_grid selfcheck: 28 entries (27 of 65540 bytes, Level07 anomaly), counts 16384, Level00 checks pass')


def main(argv):
    if not argv:
        print(__doc__)
        return 2
    if argv[0] == '--selfcheck':
        selfcheck(argv[1] if len(argv) > 1 else 'extracted_out/cpr/Main/entries')
        return 0
    entries = argv[0]
    plane_name = 'lo'
    level = 0
    pgm = None
    i = 1
    while i < len(argv):
        if argv[i] == '--plane':
            plane_name = argv[i + 1]; i += 2
        elif argv[i] == '--level':
            level = int(argv[i + 1]); i += 2
        elif argv[i] == '--pgm':
            pgm = argv[i + 1]; i += 2
        else:
            raise SystemExit('unknown argument %r' % argv[i])
    count, lo, hi = decode(load_level(entries, level))
    plane = lo if plane_name == 'lo' else hi
    print('level %d count %d min %d max %d distinct %d' % (level, count, min(plane), max(plane), len(set(plane))))
    if pgm:
        write_pgm(pgm, plane)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
